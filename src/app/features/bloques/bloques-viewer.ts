/**
 * Visor 3D de sets de bloques (prototipo, 08-12-2026): carga un modelo LDraw empaquetado (`public/bloques/*.mpd`,
 * piezas de LDraw.org, CC BY 2.0) con el LDrawLoader de three.js y lo monta paso a paso.
 *
 * - Pasos: los del propio modelo (`0 STEP`, como el manual); si no trae, se inventan de abajo arriba por altura.
 * - Al avanzar, las piezas del paso nuevo caen desde arriba; al retroceder, desaparecen.
 * - three.js solo se carga aquí, con `import()` dinámico (no pesa en el resto de la app).
 */
import type * as THREE from 'three';

export interface BloquesPart {
  obj: THREE.Object3D;
  step: number;
  /** Posición final (local a su padre). */
  home: THREE.Vector3;
  /** Desde dónde cae (local a su padre). */
  from: THREE.Vector3;
}

export interface BloquesViewer {
  readonly steps: number;
  readonly pieces: number;
  showStep(step: number, animate?: boolean): void;
  piecesUpTo(step: number): number;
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
  const groups: THREE.Object3D[] = [];
  model.traverse((c) => {
    if (!(c as THREE.Group).isGroup || !/part/i.test(String(c.userData['type'] ?? ''))) return;
    let p = c.parent;
    while (p && p !== model) {
      if (/part/i.test(String(p.userData['type'] ?? ''))) return;
      p = p.parent;
    }
    groups.push(c);
  });
  const box = new T.Box3().setFromObject(model);
  const size = box.getSize(new T.Vector3());
  const center = box.getCenter(new T.Vector3());
  const official = (model.userData['numBuildingSteps'] ?? 1) > 1;
  const heights = groups.map((g) => new T.Box3().setFromObject(g).getCenter(new T.Vector3()).y);
  const synth = official ? [] : syntheticSteps(heights);
  const raw = groups.map((g, i) => (official ? (g.userData['buildingStep'] as number) : synth[i]));
  // Pasos sin huecos (0..n-1).
  const uniq = [...new Set(raw)].sort((a, b) => a - b);
  const idx = new Map(uniq.map((s, i) => [s, i]));
  const drop = size.y * 0.6 + 40;
  const parts: BloquesPart[] = groups.map((obj, i) => {
    const home = obj.position.clone();
    const world = obj.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, drop, 0));
    const from = obj.parent ? obj.parent.worldToLocal(world) : world;
    return { obj, step: idx.get(raw[i])!, home, from };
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

  // Animación de caída.
  let falling: { part: BloquesPart; t0: number }[] = [];
  const DUR = 420;
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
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
    controls.update();
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);

  const steps = uniq.length;
  let shown = steps - 1;
  return {
    steps,
    pieces: parts.length,
    piecesUpTo: (s) => parts.filter((p) => p.step <= s).length,
    showStep(step, animate = true) {
      const now = performance.now();
      falling = [];
      for (const p of parts) {
        const vis = p.step <= step;
        const isNew = animate && vis && p.step > shown;
        p.obj.visible = vis;
        if (isNew) {
          // Escalonadas dentro del paso para que no caigan todas a la vez.
          p.obj.position.copy(p.from);
          falling.push({ part: p, t0: now + Math.random() * 180 });
        } else p.obj.position.copy(p.home);
      }
      shown = step;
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
      renderer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
      });
    },
  };
}
