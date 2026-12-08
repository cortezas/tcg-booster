/**
 * Visor 3D de sets de bloques (prototipo, 08-12-2026): carga un modelo LDraw empaquetado (`public/bloques/*.mpd`,
 * piezas de LDraw.org, CC BY 2.0) con el LDrawLoader de three.js.
 *
 * Dos modos:
 * - **Ver montaje** (`showStep`): el set se monta solo paso a paso; las piezas del paso nuevo caen desde arriba.
 * - **Montarlo tú** (`startBuild`, `tryPlace`): en cada paso salen las piezas que tocan (`tray`) y su silueta en el
 *   modelo; arrastras una pieza y, si la sueltas cerca de su sitio, encaja.
 *
 * Pasos: los del propio modelo (`0 STEP`, como el manual); si no trae, se inventan de abajo arriba por altura.
 * three.js solo se carga aquí, con `import()` dinámico (no pesa en el resto de la app).
 */
import type * as THREE from 'three';

import { colorEs, colorFor, partLabel } from './bloques-labels';

export interface BloquesPart {
  obj: THREE.Object3D;
  step: number;
  /** Tipo de pieza: archivo + color (dos piezas iguales del mismo color valen para cualquiera de sus huecos). */
  kind: string;
  /** Posición final (local a su padre). */
  home: THREE.Vector3;
  /** Desde dónde cae (local a su padre). */
  from: THREE.Vector3;
  /** Centro en el mundo con la pieza en su sitio (para saber si la sueltas cerca). */
  center: THREE.Vector3;
  /** Silueta en el modelo (modo montarlo tú). */
  ghost: THREE.Object3D;
}

/** Piezas que tocan en el paso (agrupadas por tipo) con su miniatura. */
export interface TrayItem {
  kind: string;
  /** Las que quedan por poner en el paso (0: «puesta»). */
  left: number;
  /** Cuántas hay de este tipo en el paso. */
  total: number;
  thumb: string;
  /** «Placa», «Ladrillo»… */
  name: string;
  /** «2×4» (o el tipo si no tiene medida). */
  size: string;
  /** «azul», «gris oscuro». */
  color: string;
  /** Para lectores de pantalla: «Placa 2×4 azul». */
  label: string;
}

export interface BloquesViewer {
  readonly steps: number;
  readonly pieces: number;
  showStep(step: number, animate?: boolean): void;
  piecesUpTo(step: number): number;
  /** Modo montarlo tú: todo vacío y paso 0. */
  startBuild(): void;
  /** Sale del modo montarlo tú y enseña el set entero. */
  stopBuild(): void;
  /** Paso actual del montaje y piezas colocadas. */
  buildState(): { step: number; placed: number; done: boolean; stepPlaced: number; stepTotal: number };
  tray(): TrayItem[];
  /** Coge una pieza de la bandeja: aparece en 3D, girada, y sigue al dedo (`moveHand`). */
  grab(kind: string): void;
  /** Mueve la pieza en la mano a (x, y) de la pantalla; false si está fuera del escenario. */
  moveHand(clientX: number, clientY: number): boolean;
  /** La suelta: encaja, se queda encima de su hueco para girarla (`orient`) o vuelve a la bandeja. */
  release(clientX: number, clientY: number): 'placed' | 'orient' | 'miss';
  /** Giro de la pieza en la mano respecto a su sentido bueno más cercano (−180..180; null sin pieza). */
  handOffset(): number | null;
  /** Dónde está en pantalla (px, relativo al lienzo) el hueco libre de ese tipo (o el primero del paso). */
  spot(kind: string | null): { x: number; y: number } | null;
  /** Piezas de un paso (Ver montaje: «En este paso»). */
  stepItems(step: number): TrayItem[];
  /** Gira la pieza en la mano; true si con eso ha encajado. */
  rotateHand(deg: number): boolean;
  /** Devuelve la pieza en la mano a la bandeja. */
  dropHand(): void;
  /** Índices de las piezas colocadas (para guardar el set a medias) y restaurarlas. */
  placedIndices(): number[];
  restore(indices: readonly number[]): void;
  /** La coloca sola (teclado / ayuda). */
  placeOne(kind: string): boolean;
  /** Resalta dónde va un tipo de pieza (null: todas las del paso, suave). */
  highlight(kind: string | null): void;
  setAutoRotate(on: boolean): void;
  resize(): void;
  resetView(): void;
  dispose(): void;
}

/** Pasos inventados cuando el modelo no trae: ~1 por cada 6 piezas, entre 6 y 30. */
export function syntheticSteps(heights: number[]): number[] {
  const n = heights.length;
  if (!n) return [];
  const steps = Math.max(6, Math.min(30, Math.round(n / 6)));
  const order = heights.map((h, i) => [h, i] as const).sort((a, b) => a[0] - b[0]);
  const out = new Array<number>(n);
  order.forEach(([, i], k) => (out[i] = Math.min(steps - 1, Math.floor((k / n) * steps))));
  return out;
}

/** Margen de error al girar una pieza (grados). */
export const YAW_TOLERANCE = 14;

/** Distancia entre dos ángulos en grados (0..180). */
export function angDist(a: number, b: number): number {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180);
}

/** ¿Está bien girada? `allowed`: giros que dejan la pieza igual (simetrías, siempre con el 0). */
export function yawOk(yaw: number, allowed: readonly number[], tol = YAW_TOLERANCE): boolean {
  return allowed.some((s) => angDist(yaw, s) <= tol);
}

/** Giro con el que sale la pieza de la bandeja: de 15 en 15 y lejos (≥40°) de cualquier giro bueno. */
export function startYaw(allowed: readonly number[], rnd = Math.random): number {
  const options: number[] = [];
  for (let a = 15; a < 360; a += 15) if (allowed.every((s) => angDist(a, s) >= 40)) options.push(a);
  return options.length ? options[Math.floor(rnd() * options.length)] : 0;
}

/** Distancia máxima (px) para que una pieza encaje: generosa en pantallas pequeñas. */
export function snapRadius(width: number, height: number): number {
  return Math.max(48, Math.min(width, height) * 0.1);
}

export async function createBloquesViewer(canvas: HTMLCanvasElement, url: string, onProgress?: (msg: string) => void): Promise<BloquesViewer> {
  const T = await import('three');
  const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
  const { LDrawLoader } = await import('three/examples/jsm/loaders/LDrawLoader.js');
  const { LDrawConditionalLineMaterial } = await import('three/examples/jsm/materials/LDrawConditionalLineMaterial.js');
  const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new T.DirectionalLight(0xffffff, 1.6);
  sun.position.set(1, 2, 1.5);
  scene.add(sun, new T.HemisphereLight(0xdfe6ff, 0x1a1a22, 0.6));

  const camera = new T.PerspectiveCamera(40, 1, 1, 20000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.2;

  onProgress?.('Cargando piezas…');
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  const model = await loader.loadAsync(url);
  model.rotation.x = Math.PI; // LDraw: el eje Y va hacia abajo.
  // Sin las aristas negras: con bloques pequeños en el móvil ensucian.
  model.traverse((c) => {
    if ((c as THREE.LineSegments).isLineSegments) c.visible = false;
  });
  scene.add(model);
  model.updateMatrixWorld(true);

  // Piezas (grupos de tipo Part sin otra pieza por encima) y su paso.
  const isPart = (o: THREE.Object3D) => /part/i.test(String(o.userData['type'] ?? ''));
  const groups: THREE.Object3D[] = [];
  model.traverse((c) => {
    if (!(c as THREE.Group).isGroup || !isPart(c)) return;
    for (let p = c.parent; p && p !== model; p = p.parent) if (isPart(p)) return;
    groups.push(c);
  });
  const box = new T.Box3().setFromObject(model);
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const official = (model.userData['numBuildingSteps'] ?? 1) > 1;
  const centers = groups.map((g) => new T.Box3().setFromObject(g).getCenter(new T.Vector3()));
  const synth = official ? [] : syntheticSteps(centers.map((c) => c.y));
  const raw = groups.map((g, i) => (official ? (g.userData['buildingStep'] as number) : synth[i]));
  const uniq = [...new Set(raw)].sort((a, b) => a - b);
  const idx = new Map(uniq.map((s, i) => [s, i]));
  const drop = size.y * 0.6 + 40;

  // Siluetas (diseño «Bloques»): perla tenue; las del tipo que llevas en la mano, en amarillo (--fit).
  // Relleno tenue + contorno discontinuo (perla al 62 % / amarillo), como en el diseño.
  const ghostMat = new T.MeshBasicMaterial({ color: 0xece8e1, transparent: true, opacity: 0.07, depthWrite: false });
  const ghostHot = new T.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.3, depthWrite: false });
  const lineMat = new T.LineDashedMaterial({ color: 0xece8e1, transparent: true, opacity: 0.62, dashSize: 3, gapSize: 2.5, depthTest: false });
  const lineHot = new T.LineDashedMaterial({ color: 0xffd84a, transparent: true, opacity: 1, dashSize: 3, gapSize: 2, depthTest: false });
  // Descripción de cada pieza (cabecera «0 Plate  2 x  4» tras «0 FILE parts/3022.dat»): el loader no la guarda.
  const descs = new Map<string, string>();
  try {
    const txt = await (await fetch(url)).text();
    const re = /^0 FILE (?:parts\/)?(?:s\/)?([^\r\n]+)\r?\n0 ([^\r\n]+)/gm;
    for (let m = re.exec(txt); m; m = re.exec(txt)) descs.set(m[1].trim().toLowerCase(), m[2].trim());
  } catch {
    /* sin nombres: «Pieza» */
  }
  const info = new Map<string, { name: string; size: string; color: string; label: string }>();
  const kindOf = (g: THREE.Object3D) => {
    let mat: THREE.Material | null = null;
    g.traverse((c) => {
      const m = (c as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!mat && (c as THREE.Mesh).isMesh && m) mat = Array.isArray(m) ? m[0] : m;
    });
    const file = String(g.userData['fileName'] ?? '');
    const kind = `${file}|${(mat as THREE.Material | null)?.uuid ?? ''}`;
    if (!info.has(kind)) {
      const base = file.split('/').pop()!.toLowerCase();
      const l = partLabel(descs.get(base) ?? '');
      const color = colorEs((mat as THREE.Material | null)?.name || '');
      info.set(kind, { name: l.name, size: l.size || l.name, color, label: `${l.name}${l.size ? ' ' + l.size : ''} ${colorFor(l.name, color)}`.trim() });
    }
    return kind;
  };
  const parts: BloquesPart[] = groups.map((obj, i) => {
    const home = obj.position.clone();
    const world = obj.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, drop, 0));
    const from = obj.parent ? obj.parent.worldToLocal(world) : world;
    const ghost = obj.clone(true);
    const meshes: THREE.Mesh[] = [];
    ghost.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh);
    });
    for (const m of meshes) {
      m.material = ghostMat;
      const edges = new T.LineSegments(new T.EdgesGeometry(m.geometry, 35), lineMat);
      edges.computeLineDistances();
      edges.userData['ghostLine'] = true;
      edges.renderOrder = 3;
      m.add(edges);
    }
    ghost.visible = false;
    ghost.renderOrder = 2;
    obj.parent?.add(ghost);
    return { obj, step: idx.get(raw[i])!, kind: kindOf(obj), home, from, center: centers[i], ghost };
  });

  // Suelo con sombra suave.
  const floor = new T.Mesh(
    new T.CircleGeometry(Math.max(size.x, size.z) * 0.9, 48),
    new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(center.x, box.min.y - 0.5, center.z);
  scene.add(floor);

  const fit = () => {
    const r = size.length() / 2;
    // El ángulo más estrecho (en el móvil, el horizontal) manda.
    const vHalf = T.MathUtils.degToRad(camera.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    const d = (r / Math.sin(Math.min(vHalf, hHalf))) * 0.78;
    camera.position.set(center.x + d * 0.55, center.y + d * 0.45, center.z + d * 0.7);
    camera.near = d / 100;
    camera.far = d * 10;
    camera.updateProjectionMatrix();
    controls.target.copy(center);
    controls.update();
  };
  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  fit();

  // Miniaturas de las piezas (otro renderer pequeño; se guardan por tipo).
  const thumbs = new Map<string, string>();
  let thumbR: THREE.WebGLRenderer | null = null;
  const thumbOf = (p: BloquesPart): string => {
    const hit = thumbs.get(p.kind);
    if (hit) return hit;
    thumbR ??= new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbR.setSize(128, 128, false);
    thumbR.toneMapping = T.ACESFilmicToneMapping;
    const s = new T.Scene();
    s.environment = scene.environment;
    s.add(new T.DirectionalLight(0xffffff, 1.6).translateX(1).translateY(2).translateZ(1.5), new T.HemisphereLight(0xdfe6ff, 0x1a1a22, 0.7));
    const holder = new T.Group();
    holder.rotation.x = Math.PI;
    const piece = p.obj.clone(true);
    piece.position.set(0, 0, 0);
    piece.visible = true;
    holder.add(piece);
    s.add(holder);
    holder.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(holder);
    const c = b.getCenter(new T.Vector3());
    const r = Math.max(b.getSize(new T.Vector3()).length() / 2, 1);
    const cam = new T.PerspectiveCamera(35, 1, r / 50, r * 20);
    const d = r / Math.sin(T.MathUtils.degToRad(17.5));
    cam.position.set(c.x + d * 0.55, c.y + d * 0.5, c.z + d * 0.67);
    cam.lookAt(c);
    thumbR.render(s, cam);
    const url = thumbR.domElement.toDataURL('image/png');
    thumbs.set(p.kind, url);
    return url;
  };

  // Animación de caída.
  let falling: { part: BloquesPart; t0: number }[] = [];
  const DUR = 420;
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  const fall = (p: BloquesPart, delay = 0) => {
    p.obj.position.copy(p.from);
    falling.push({ part: p, t0: performance.now() + delay });
  };
  let raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (falling.length) {
      falling = falling.filter(({ part, t0 }) => {
        const t = Math.max(0, Math.min(1, (now - t0) / DUR));
        part.obj.position.lerpVectors(part.from, part.home, ease(t));
        return t < 1;
      });
    }
    if (flash.size) {
      for (const [p, until] of flash) if (until <= now) flash.delete(p);
      paintGhosts();
    }
    controls.update();
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);

  const steps = uniq.length;
  let shown = steps - 1;

  // ── Montarlo tú ──
  let building = false;
  let bStep = 0;
  const placed = new Set<BloquesPart>();
  let hot: string | null = null;
  const pendingNow = () => parts.filter((p) => p.step === bStep && !placed.has(p));
  /** Pieza recién puesta: su contorno amarillo un instante. */
  const flash = new Map<BloquesPart, number>();
  const paintGhosts = () => {
    for (const p of parts) {
      const flashing = (flash.get(p) ?? 0) > performance.now();
      const show = flashing || (building && p.step === bStep && !placed.has(p));
      p.ghost.visible = show;
      if (!show) continue;
      const on = flashing || hot === p.kind;
      p.ghost.traverse((c) => {
        if (c.userData['ghostLine']) (c as THREE.LineSegments).material = on ? lineHot : lineMat;
        else if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = on ? ghostHot : ghostMat;
      });
    }
  };
  const advanceIfDone = () => {
    while (building && bStep < steps - 1 && pendingNow().length === 0) bStep++;
    paintGhosts();
  };
  const place = (p: BloquesPart, fromHand = false) => {
    placed.add(p);
    p.obj.visible = true;
    if (fromHand && p.obj.parent) {
      // Encaja desde donde la tenías (un poco por encima), no desde lo alto.
      const above = p.obj.parent.localToWorld(p.home.clone()).add(new T.Vector3(0, LIFT, 0));
      p.obj.position.copy(p.obj.parent.worldToLocal(above));
      falling.push({ part: { ...p, from: p.obj.position.clone() }, t0: performance.now() });
    } else fall(p);
    hot = null;
    if (fromHand) flash.set(p, performance.now() + 650);
    advanceIfDone();
  };
  // ── Pieza en la mano ──
  const UP = new T.Vector3(0, 1, 0);
  const raycaster = new T.Raycaster();
  const plane = new T.Plane();
  const hit = new T.Vector3();
  const LIFT = 10;
  let hand: { kind: string; pivot: THREE.Group; yaw: number; allowed: number[]; parked: BloquesPart | null } | null = null;

  /** Giros (0/90/180/270) que dejan la pieza igual: se comprueba girando sus vértices alrededor de su centro. */
  const symCache = new Map<string, number[]>();
  const symmetriesOf = (p: BloquesPart): number[] => {
    const cached = symCache.get(p.kind);
    if (cached) return cached;
    p.obj.updateWorldMatrix(true, true);
    const verts: THREE.Vector3[] = [];
    p.obj.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const pos = m.geometry.getAttribute('position');
      const stride = Math.max(1, Math.floor(pos.count / 300));
      for (let i = 0; i < pos.count; i += stride) verts.push(new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
    });
    const cell = (v: THREE.Vector3) => [Math.round(v.x / 2), Math.round(v.y / 2), Math.round(v.z / 2)];
    const grid = new Map<string, THREE.Vector3[]>();
    for (const v of verts) {
      const k = cell(v).join(',');
      grid.set(k, [...(grid.get(k) ?? []), v]);
    }
    const near = (v: THREE.Vector3) => {
      const [x, y, z] = cell(v);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) for (const w of grid.get(`${x + dx},${y + dy},${z + dz}`) ?? []) if (w.distanceTo(v) < 1.5) return true;
      return false;
    };
    const c = p.center;
    const out = [0];
    for (const a of [90, 180, 270]) {
      const q = new T.Quaternion().setFromAxisAngle(UP, T.MathUtils.degToRad(a));
      let ok = 0;
      for (const v of verts) if (near(v.clone().sub(c).applyQuaternion(q).add(c))) ok++;
      if (verts.length && ok / verts.length >= 0.95) out.push(a);
    }
    symCache.set(p.kind, out);
    return out;
  };

  const removeHand = () => {
    if (hand) scene.remove(hand.pivot);
    hand = null;
    hot = null;
    paintGhosts();
  };
  const nearestFree = (kind: string, x: number, y: number) => {
    let best: BloquesPart | null = null;
    let bestD = Infinity;
    let radius = 48;
    for (const p of pendingNow()) {
      if (p.kind !== kind) continue;
      const s = toScreen(p.center);
      radius = snapRadius(s.rect.width, s.rect.height);
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) (bestD = d), (best = p);
    }
    return { best, near: !!best && bestD <= radius };
  };

  const itemsOf = (list: BloquesPart[]): TrayItem[] => {
    const byKind = new Map<string, BloquesPart[]>();
    for (const p of list) byKind.set(p.kind, [...(byKind.get(p.kind) ?? []), p]);
    return [...byKind.entries()].map(([kind, ps]) => ({
      kind,
      left: ps.filter((p) => !placed.has(p)).length,
      total: ps.length,
      thumb: thumbOf(ps[0]),
      ...info.get(kind)!,
    }));
  };

  const toScreen = (v: THREE.Vector3) => {
    const rect = canvas.getBoundingClientRect();
    const ndc = v.clone().project(camera);
    return { x: rect.left + ((ndc.x + 1) / 2) * rect.width, y: rect.top + ((1 - ndc.y) / 2) * rect.height, rect };
  };

  return {
    steps,
    pieces: parts.length,
    piecesUpTo: (s) => parts.filter((p) => p.step <= s).length,
    showStep(step, animate = true) {
      falling = [];
      for (const p of parts) {
        const vis = p.step <= step;
        p.obj.visible = vis;
        if (animate && vis && p.step > shown) fall(p, Math.random() * 180);
        else p.obj.position.copy(p.home);
      }
      shown = step;
    },
    startBuild() {
      removeHand();
      building = true;
      bStep = 0;
      placed.clear();
      falling = [];
      hot = null;
      for (const p of parts) {
        p.obj.visible = false;
        p.obj.position.copy(p.home);
      }
      paintGhosts();
    },
    stopBuild() {
      removeHand();
      building = false;
      hot = null;
      paintGhosts();
      for (const p of parts) {
        p.obj.visible = true;
        p.obj.position.copy(p.home);
      }
      shown = steps - 1;
    },
    buildState: () => {
      const inStep = parts.filter((p) => p.step === bStep);
      return {
        step: bStep,
        placed: placed.size,
        done: placed.size === parts.length,
        stepPlaced: inStep.filter((p) => placed.has(p)).length,
        stepTotal: inStep.length,
      };
    },
    tray: () => itemsOf(parts.filter((p) => p.step === bStep)),
    stepItems: (step) => itemsOf(parts.filter((p) => p.step === step)),
    handOffset() {
      if (!hand) return null;
      const h = hand;
      // Diferencia con signo al giro bueno más cercano.
      const signed = (a: number) => ((((a % 360) + 540) % 360) - 180);
      return h.allowed.map((s) => signed(h.yaw - s)).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
    },
    spot(kind) {
      const list = pendingNow();
      const p = (kind && hand?.parked?.kind === kind ? hand.parked : null) ?? list.find((q) => !kind || q.kind === kind) ?? null;
      if (!p) return null;
      const s = toScreen(p.center);
      return { x: s.x - s.rect.left, y: s.y - s.rect.top };
    },
    grab(kind) {
      removeHand();
      const p = pendingNow().find((q) => q.kind === kind);
      if (!p) return;
      const allowed = symmetriesOf(p);
      // Copia de la pieza con su orientación final, centrada en un pivote que se mueve y gira.
      const m = new T.Matrix4().compose(p.home, p.obj.quaternion, p.obj.scale);
      if (p.obj.parent) m.premultiply(p.obj.parent.matrixWorld);
      const inner = p.obj.clone(true);
      inner.visible = true;
      inner.matrixAutoUpdate = false;
      inner.matrix.copy(new T.Matrix4().makeTranslation(-p.center.x, -p.center.y, -p.center.z).multiply(m));
      const pivot = new T.Group();
      pivot.add(inner);
      pivot.visible = false;
      const yaw = startYaw(allowed);
      pivot.rotation.y = T.MathUtils.degToRad(yaw);
      scene.add(pivot);
      hand = { kind, pivot, yaw, allowed, parked: null };
      hot = kind;
      paintGhosts();
    },
    moveHand(x, y) {
      if (!hand) return false;
      const rect = canvas.getBoundingClientRect();
      const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      const { best } = nearestFree(hand.kind, x, y);
      if (!inside || !best) return (hand.pivot.visible = false);
      raycaster.setFromCamera(new T.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1), camera);
      plane.set(UP, -(best.center.y + LIFT));
      if (!raycaster.ray.intersectPlane(plane, hit)) return (hand.pivot.visible = false);
      hand.pivot.position.copy(hit);
      hand.pivot.visible = true;
      return true;
    },
    release(x, y) {
      if (!hand) return 'miss';
      const { best, near } = nearestFree(hand.kind, x, y);
      if (!best || !near) {
        removeHand();
        return 'miss';
      }
      if (yawOk(hand.yaw, hand.allowed)) {
        removeHand();
        place(best, true);
        return 'placed';
      }
      // Bien puesta pero mal girada: se queda encima de su hueco hasta que la gires.
      hand.parked = best;
      hand.pivot.position.copy(best.center).add(new T.Vector3(0, LIFT, 0));
      hand.pivot.visible = true;
      return 'orient';
    },
    rotateHand(deg) {
      if (!hand) return false;
      hand.yaw = (((hand.yaw + deg) % 360) + 360) % 360;
      hand.pivot.rotation.y = T.MathUtils.degToRad(hand.yaw);
      if (hand.parked && yawOk(hand.yaw, hand.allowed)) {
        const p = hand.parked;
        removeHand();
        place(p, true);
        return true;
      }
      return false;
    },
    dropHand: removeHand,
    placedIndices: () => parts.flatMap((p, i) => (placed.has(p) ? [i] : [])),
    restore(indices) {
      for (const i of indices) {
        const p = parts[i];
        if (!p) continue;
        placed.add(p);
        p.obj.visible = true;
        p.obj.position.copy(p.home);
      }
      bStep = 0;
      advanceIfDone();
    },
    placeOne(kind) {
      const p = pendingNow().find((q) => q.kind === kind);
      if (!p) return false;
      place(p);
      return true;
    },
    highlight(kind) {
      hot = kind;
      paintGhosts();
    },
    setAutoRotate(on) {
      controls.autoRotate = on;
    },
    resize,
    resetView: fit,
    dispose() {
      cancelAnimationFrame(raf);
      controls.dispose();
      pmrem.dispose();
      thumbR?.dispose();
      renderer.dispose();
      ghostMat.dispose();
      ghostHot.dispose();
      lineMat.dispose();
      lineHot.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
      });
    },
  };
}

/** Fotos de los sets montados (vitrina): se renderizan una vez y se guardan en el dispositivo. */
const thumbMem = new Map<string, Promise<string>>();
export function renderSetThumb(url: string, size = 480): Promise<string> {
  const key = `tb-lego-foto-v1-${url}`;
  const hit = thumbMem.get(key);
  if (hit) return hit;
  const job = (async () => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return saved;
    } catch {
      /* sin localStorage */
    }
    const T = await import('three');
    const { LDrawLoader } = await import('three/examples/jsm/loaders/LDrawLoader.js');
    const { LDrawConditionalLineMaterial } = await import('three/examples/jsm/materials/LDrawConditionalLineMaterial.js');
    const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size, false);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.add(new T.DirectionalLight(0xffffff, 1.6).translateX(1).translateY(2).translateZ(1.5), new T.HemisphereLight(0xdfe6ff, 0x1a1a22, 0.6));
    const loader = new LDrawLoader();
    loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
    const model = await loader.loadAsync(url);
    model.rotation.x = Math.PI;
    model.traverse((c) => {
      if ((c as THREE.LineSegments).isLineSegments) c.visible = false;
    });
    scene.add(model);
    model.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(model);
    const c = box.getCenter(new T.Vector3());
    const r = box.getSize(new T.Vector3()).length() / 2;
    const cam = new T.PerspectiveCamera(32, 1, r / 50, r * 20);
    const d = r / Math.sin(T.MathUtils.degToRad(16)) * 0.92;
    cam.position.set(c.x + d * 0.62, c.y + d * 0.36, c.z + d * 0.7);
    cam.lookAt(c);
    renderer.render(scene, cam);
    const png = renderer.domElement.toDataURL('image/png');
    pmrem.dispose();
    renderer.dispose();
    scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    try {
      localStorage.setItem(key, png);
    } catch {
      /* lleno: se vuelve a renderizar la próxima vez */
    }
    return png;
  })();
  thumbMem.set(key, job);
  job.catch(() => thumbMem.delete(key));
  return job;
}
