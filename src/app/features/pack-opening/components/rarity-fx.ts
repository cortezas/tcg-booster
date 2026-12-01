import { RarityTier, tierScore } from '../../../core/models';

/**
 * Firmas de cada rareza (rediseño v2, fase 7; especificación en docs/diseno-v2/RarezaFX.dc.html): qué capas lleva cada
 * rareza en cada momento. Todo en el sistema de coordenadas del diseño: una caja de 300×380 con la carta de 200×280 en
 * (50, 50). `RarityFxComponent` la escala al tamaño real de la carta. Posiciones "al azar" con semilla fija: la misma
 * rareza y fase pinta siempre lo mismo (nada de Math.random en cada render).
 */
export type FxPhase = 'pack' | 'omen' | 'charge' | 'reveal' | 'trail';

export interface FxLayer {
  /** Clase de la capa (halo, leak, rim, mote, scan…), ver rarity-fx.component.scss. */
  c: string;
  /** Variables y posición (`--c`, `--d`, `left`…). */
  s: Record<string, string>;
}

export interface FxSpec {
  /** Detrás de la carta. */
  back: FxLayer[];
  /** Encima de la carta, recortado a su forma (barridos, escáner, pinceladas). */
  inner: FxLayer[];
  /** Encima de todo (motas, rayos, ondas, esquirlas, monedas). */
  front: FxLayer[];
  /** Duración de referencia (ms) de las animaciones de la fase. */
  t: number;
  /** Corona dibujada en el dorso (hiper, boca abajo) y grietas de oro (hiper, cargando). */
  crownBack: boolean;
  fissures: boolean;
  /** Corona que estalla al revelar la hiper. */
  crownFront: boolean;
  /** Trazo verde que recorre el borde (poco común al revelar). */
  trace: boolean;
}

/** Duración de la carga (boca abajo → boca arriba) por rareza. Común y poco común salen boca arriba. */
export const FX_CHARGE_MS: Record<RarityTier, number> = {
  common: 0,
  uncommon: 0,
  rare: 500,
  holo: 800,
  ultra: 1200,
  illustration: 1400,
  special: 1800,
  hyper: 2200,
};

/** Cuánto dura la capa de revelado (luego se quita del DOM). */
export const FX_REVEAL_MS: Record<RarityTier, number> = {
  common: 1300,
  uncommon: 1500,
  rare: 1600,
  holo: 1800,
  ultra: 2000,
  illustration: 2400,
  special: 2600,
  hyper: 3000,
};

/** Cuánto dura la estela al pasar la carta. */
export const FX_TRAIL_MS = 1500;

/** Entrada de la cara al revelarse. */
export const FX_ENTRY: Record<RarityTier, 'pop' | 'flip' | 'slam' | 'wipe' | 'rise' | 'crown'> = {
  common: 'pop',
  uncommon: 'pop',
  rare: 'flip',
  holo: 'flip',
  ultra: 'slam',
  illustration: 'wipe',
  special: 'rise',
  hyper: 'crown',
};

/** Animación de la carta mientras carga. */
export const FX_CHARGE_ANIM: Record<RarityTier, 'none' | 'pulse' | 'beat' | 'shake' | 'shake2'> = {
  common: 'none',
  uncommon: 'none',
  rare: 'pulse',
  holo: 'pulse',
  ultra: 'beat',
  illustration: 'shake',
  special: 'shake2',
  hyper: 'shake2',
};

const T = (tier: RarityTier) => `var(--tier-${tier})`;
const AURORA = ['var(--tier-special-aurora-1)', 'var(--tier-special-aurora-2)', 'var(--tier-special-aurora-3)', 'var(--tier-special-aurora-4)'];
const PEARL = 'var(--accent)';
const WHITE = '#fff';
const px = (n: number) => `${Math.round(n * 10) / 10}px`;
const ms = (n: number) => `${Math.round(n)}ms`;

/** Preaviso de la pila (boca abajo): "Algo brilla debajo…" según lo buena que sea. Nunca dice la rareza. */
export function omenHint(tier: RarityTier): string | null {
  const s = tierScore(tier);
  if (s >= tierScore('special')) return 'Algo brilla mucho debajo…';
  if (s >= tierScore('ultra')) return 'Algo brilla debajo…';
  return null;
}

export function fxSpec(tier: RarityTier, phase: FxPhase): FxSpec {
  const c = T(tier);
  const L = tierScore(tier);
  const back: FxLayer[] = [];
  const inner: FxLayer[] = [];
  const front: FxLayer[] = [];
  const add = (arr: FxLayer[], cls: string, s: Record<string, string | number>) =>
    arr.push({ c: cls, s: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, String(v)])) });
  let seed = L * 97 + phase.length * 13 + 7;
  const r = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  let t = 2600;
  let crownBack = false;
  let fissures = false;
  let crownFront = false;
  let trace = false;

  if (phase === 'pack' && L >= 4) {
    add(back, 'halo', { '--c': c, '--o': L >= 6 ? 0.7 : 0.5, '--t': L >= 6 ? '1800ms' : '2600ms' });
    if (tier === 'ultra') {
      for (let i = 0; i < 2; i++) add(front, 'ring', { '--c': c, '--d': ms(i * 1300), '--t': '2600ms', '--s0': 0.7, '--s1': 1.5, '--it': 'infinite' });
    }
    if (tier === 'illustration') {
      for (let i = 0; i < 14; i++) {
        const left = i % 2 ? 222 + r() * 16 : 62 + r() * 16;
        add(front, 'mote', { left: px(left), top: px(230 + r() * 70), '--c': c, '--s': px(3 + r() * 4), '--g': '8px', '--t': ms(1600 + r() * 1200), '--d': ms(r() * 2000), '--dx': px((r() - 0.5) * 30), '--dy': px(-120 - r() * 80), '--it': 'infinite' });
      }
    }
    if (tier === 'special') {
      ([[AURORA[0], 20, 90, 40, -20], [AURORA[1], 80, 250, -30, 20], [AURORA[2], 10, 170, 50, 10]] as const).forEach(([cc, x, y, dx, dy], i) =>
        add(back, 'aurora', { left: px(x), top: px(y), '--c': cc, '--dx': px(dx), '--dy': px(dy), '--t': ms(2200 + i * 500), '--d': ms(i * 300) }),
      );
      for (let i = 0; i < 8; i++) add(front, 'glint', { left: px(60 + r() * 180), top: px(60 + r() * 260), '--c': WHITE, '--t': ms(1800 + r() * 900), '--d': ms(r() * 1800), '--it': 'infinite' });
    }
    if (tier === 'hyper') {
      add(back, 'rays', { '--c': c, '--o': 0.4 });
      for (let i = 0; i < 12; i++) add(front, 'coin', { left: px(40 + r() * 220), '--c': c, '--w': px(5 + r() * 5), '--dx': px((r() - 0.5) * 40), '--rot': `${Math.round(r() * 540)}deg`, '--t': ms(2200 + r() * 1400), '--d': ms(r() * 2400), '--it': 'infinite' });
    }
  }

  if ((phase === 'omen' || phase === 'charge') && L >= 2) {
    if (phase === 'omen') {
      if (L === 2) add(back, 'rim', { '--c': c });
      if (L === 3) {
        add(back, 'leak', { '--c': c, '--o': 0.45 });
        add(inner, 'sheen', { '--c': c });
      }
      if (L === 4) {
        add(back, 'leak', { '--c': c, '--o': 0.7 });
        add(back, 'halo', { '--c': c, '--o': 0.35, '--t': '1200ms' });
      }
      if (L === 5) {
        add(back, 'leak', { '--c': c, '--o': 0.6 });
        for (let i = 0; i < 8; i++) add(front, 'mote', { left: px(60 + r() * 180), top: px(280 + r() * 50), '--c': c, '--s': px(3 + r() * 3), '--g': '8px', '--t': ms(1800 + r() * 900), '--d': ms(r() * 1800), '--dy': px(-140 - r() * 60), '--dx': px((r() - 0.5) * 20), '--it': 'infinite' });
      }
      if (L === 6) {
        add(back, 'leak', { '--c': AURORA[0], '--o': 0.55 });
        add(inner, 'sheen', { '--c': AURORA[1] });
        add(inner, 'sweep', { '--g': `linear-gradient(90deg, transparent, ${AURORA[2]}, ${AURORA[0]}, ${AURORA[1]}, transparent)`, '--t': '2200ms', '--d': '0ms', '--it': 'infinite' });
      }
      if (L === 7) {
        add(back, 'leak', { '--c': c, '--o': 0.8 });
        add(back, 'halo', { '--c': c, '--o': 0.4, '--t': '1000ms' });
        crownBack = true;
      }
    } else {
      t = FX_CHARGE_MS[tier];
      if (L === 2) {
        add(inner, 'scan', { '--c': c, '--d': '0ms' });
        add(back, 'rim', { '--c': c });
      }
      if (L === 3) {
        add(inner, 'sweep', { '--g': `linear-gradient(90deg, transparent, ${c}, transparent)`, '--d': '0ms' });
        add(inner, 'sweep', { '--g': `linear-gradient(90deg, transparent, ${T('ultra')}, transparent)`, '--d': ms(t / 3) });
        add(back, 'leak', { '--c': c, '--o': 0.6 });
      }
      if (L === 4) {
        add(back, 'leak', { '--c': c, '--o': 0.8 });
        [0, 0.3, 0.5, 0.66, 0.78, 0.88].forEach((f) => add(front, 'ring', { '--c': c, '--d': ms(f * t), '--t': ms(t), '--s0': 0.9, '--s1': 1.5 }));
      }
      if (L === 5) {
        add(back, 'leak', { '--c': c, '--o': 0.7 });
        [70, 140, 210].forEach((y, i) => add(inner, 'stroke', { top: px(y - 23), '--c': c, '--d': ms(i * 260) }));
      }
      if (L === 6) {
        add(back, 'dim', {});
        ([[AURORA[0], -10, 20], [AURORA[1], 140, 330], [AURORA[2], -40, 300], [AURORA[0], 120, -10]] as const).forEach(([cc, x, y], i) =>
          add(back, 'conv', { left: px(x), top: px(y), '--c': cc, '--dx': px(55 - x), '--dy': px(155 - y), '--d': ms(i * 120) }),
        );
        add(back, 'leak', { '--c': AURORA[0], '--o': 0.8 });
      }
      if (L === 7) {
        add(back, 'dim', {});
        add(back, 'leak', { '--c': c, '--o': 0.9 });
        fissures = true;
        crownBack = true;
        [0.5, 0.7, 0.84, 0.94].forEach((f) => add(front, 'ring', { '--c': c, '--d': ms(f * t), '--t': ms(t), '--s0': 0.9, '--s1': 1.4 }));
      }
    }
  }

  if (phase === 'reveal') {
    t = [2000, 2200, 2400, 2600, 2800, 3000, 3200, 3400][L];
    if (L === 0) {
      for (let i = 0; i < 6; i++) add(front, 'mote', { left: px(70 + r() * 160), top: px(300 + r() * 20), '--c': c, '--s': px(3 + r() * 3), '--o': 0.6, '--t': '1200ms', '--d': ms(r() * 150), '--dy': px(-40 - r() * 30), '--dx': px((r() - 0.5) * 30) });
    }
    if (L === 1) {
      trace = true;
      for (let i = 0; i < 5; i++) add(front, 'mote', { left: px(50 + r() * 200), top: px(60 + r() * 260), '--c': c, '--s': px(4 + r() * 3), '--g': '6px', '--t': '1300ms', '--d': ms(200 + r() * 400), '--dy': '-30px', '--dx': px((r() - 0.5) * 40) });
    }
    if (L === 2) {
      add(back, 'halo', { '--c': c, '--o': 0.35 });
      add(front, 'flashline', { '--c': c, '--d': '0ms' });
      add(front, 'glint', { left: '238px', top: '64px', '--c': WHITE, '--d': '220ms' });
      add(front, 'glint', { left: '62px', top: '316px', '--c': c, '--d': '380ms' });
    }
    if (L === 3) {
      add(back, 'halo', { '--c': c, '--o': 0.45 });
      add(inner, 'sweep', { '--g': `linear-gradient(90deg, transparent, ${T('rare')}, ${T('holo')}, ${T('ultra')}, transparent)`, '--d': '150ms' });
      [-28, -8, 12, 32].forEach((a, i) => add(back, 'beam', { '--a': `${180 + a}deg`, '--c': [T('rare'), T('holo'), T('ultra'), T('holo')][i], '--h': '210px', '--w': '4px', '--d': ms(i * 60) }));
      add(front, 'glint', { left: '236px', top: '70px', '--c': WHITE, '--d': '500ms' });
    }
    if (L === 4) {
      add(back, 'halo', { '--c': c, '--o': 0.6 });
      for (let i = 0; i < 16; i++) add(back, 'beam', { '--a': `${i * 22.5}deg`, '--c': c, '--h': px(150 + (i % 2) * 40), '--w': '5px', '--d': '40ms' });
      add(front, 'ring', { '--c': c, '--d': '0ms', '--bw': '3px' });
      add(front, 'ring', { '--c': WHITE, '--d': '160ms' });
    }
    if (L === 5) {
      add(back, 'halo', { '--c': c, '--o': 0.5 });
      add(back, 'spot', { '--c': 'var(--tier-illustration-light)', '--d': '0ms' });
      for (let i = 0; i < 16; i++) add(front, 'mote', { left: px(50 + r() * 200), top: px(200 + r() * 140), '--c': i % 3 ? c : 'var(--tier-illustration-light)', '--s': px(3 + r() * 4), '--g': '8px', '--t': ms(1600 + r() * 900), '--d': ms(600 + r() * 900), '--dx': px((r() - 0.5) * 50), '--dy': px(-120 - r() * 100) });
    }
    if (L === 6) {
      ([[AURORA[0], -20, 30, 40, 30], [AURORA[1], 140, 280, -40, -20], [AURORA[2], -40, 250, 50, -40], [AURORA[3], 150, 20, -30, 40]] as const).forEach(([cc, x, y, dx, dy], i) =>
        add(back, 'aurora', { left: px(x), top: px(y), '--c': cc, '--dx': px(dx), '--dy': px(dy), '--t': ms(1800 + i * 300), '--d': '0ms' }),
      );
      add(front, 'flash', { '--d': '0ms' });
      for (let i = 0; i < 18; i++) add(front, 'shard', { '--a': `${Math.round(i * 20 + r() * 10)}deg`, '--r': px(150 + r() * 60), '--s': px(6 + r() * 6), '--c': AURORA[i % 3], '--d': ms(60 + r() * 120) });
      add(front, 'ring', { '--c': AURORA[0], '--d': '60ms' });
    }
    if (L === 7) {
      add(back, 'rays', { '--c': c, '--o': 0.55 });
      add(back, 'halo', { '--c': c, '--o': 0.7 });
      add(front, 'flash', { '--d': '0ms' });
      crownFront = true;
      add(front, 'ring', { '--c': c, '--d': '0ms', '--bw': '4px', '--s1': 2.3 });
      add(front, 'ring', { '--c': WHITE, '--d': '180ms', '--s1': 2.1 });
      // Lluvia de oro y perla (rectángulos que caen girando), en lugar del confeti de colores.
      for (let i = 0; i < 26; i++) add(front, 'coin', { left: px(r() * 300), '--c': i % 4 ? c : PEARL, '--w': px(6 + r() * 6), '--dx': px((r() - 0.5) * 60), '--rot': `${Math.round(r() * 720)}deg`, '--t': ms(1800 + r() * 1200), '--d': ms(300 + r() * 900) });
    }
  }

  if (phase === 'trail') {
    t = 2200;
    const n = [1, 1, 2, 3, 3, 3, 4, 4][L];
    const len = [80, 100, 140, 160, 180, 180, 200, 220][L];
    for (let i = 0; i < n; i++) {
      const color = L === 3 ? [T('rare'), T('holo'), T('ultra')][i % 3] : L === 6 ? AURORA[i % 3] : c;
      add(back, 'streak', { left: '170px', top: px(90 + ((i + 1) * 200) / (n + 1)), width: px(len), '--h': L >= 4 ? '5px' : '3px', '--c': color, '--o': L < 2 ? 0.35 : 0.9, '--d': ms(i * 40) });
    }
    const pn = [0, 0, 0, 4, 8, 12, 12, 16][L];
    for (let i = 0; i < pn; i++) {
      add(front, 'trailp', { left: px(200 + r() * 60), top: px(70 + r() * 240), '--c': L === 6 ? AURORA[i % 3] : c, '--s': px(2 + r() * 4), '--dx': px(-120 - r() * 120), '--dy': L === 5 ? px(-40 - r() * 50) : px((r() - 0.5) * 60), '--d': ms(150 + r() * 400) });
    }
    if (L === 7) {
      for (let i = 0; i < 6; i++) add(front, 'coin', { left: px(160 + r() * 80), '--c': c, '--w': '7px', '--dx': '-60px', '--rot': '360deg', '--t': '2200ms', '--d': ms(300 + r() * 500) });
    }
  }

  return { back, inner, front, t, crownBack, fissures, crownFront, trace };
}
