/**
 * Cuentas de la animación de firmar un contrato (diseño `docs/diseno-contratos` → «Firma»). Puro: el componente
 * `ContratoFirmaComponent` solo programa lo que sale de aquí. Quién gana NO se decide aquí (eso es `contract.ts` al
 * firmar); aquí solo se calcula cómo girar el anillo para que el puntero acabe en la porción ganadora.
 */

/** Tiempos fijos (ms). */
export const SPIN_TIMES = {
  /** Se dibuja la firma. */
  sign: 900,
  /** Entre hueco y hueco al entregarlos. */
  perSlot: 120,
  /** Lo que tarda el último hueco en llegar al centro. */
  slotTravel: 450,
  /** El tic de cada hueco, después de que salga. */
  slotTick: 300,
  /** El sorteo (5 vueltas). */
  spin: 4200,
  /** Pausa antes del empujón y lo que dura. */
  nudgeWait: 300,
  nudge: 650,
  /** El anillo se tiñe del color de salida antes de parar. */
  flood: 1000,
  /** El sello cae después de parar. */
  stamp: 350,
  /** El resultado sube después de parar. */
  result: 1650,
} as const;

export const SPIN_TURNS = 5;
export const SPIN_EASE = 'cubic-bezier(.12,.62,.1,1)';
export const NUDGE_EASE = 'cubic-bezier(.45,0,.2,1)';
const SPIN_BEZIER: readonly [number, number, number, number] = [0.12, 0.62, 0.1, 1];

/**
 * Inversa de una curva bezier CSS: dado el avance (0-1, eje Y), en qué fracción del tiempo (eje X) se llega. Sirve
 * para saber cuándo pasa cada borde de porción por el puntero.
 */
export function bezierSampler(a: number, b: number, c: number, d: number, steps = 900): (progress: number) => number {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const m = 1 - s;
    xs.push(3 * m * m * s * a + 3 * m * s * s * c + s * s * s);
    ys.push(3 * m * m * s * b + 3 * m * s * s * d + s * s * s);
  }
  return (p) => {
    if (p <= 0) return 0;
    for (let i = 0; i <= steps; i++) if (ys[i] >= p) return xs[i];
    return 1;
  };
}

/** Porciones del anillo (grados, empezando arriba y en el sentido del reloj), del tamaño de cada probabilidad. */
export function spinSegments(probs: readonly number[]): { start: number; len: number }[] {
  const sum = probs.reduce((s, p) => s + p, 0) || 1;
  let acc = 0;
  return probs.map((p) => {
    const start = acc;
    const len = (p / sum) * 360;
    acc += len;
    return { start, len };
  });
}

/**
 * Ángulo del anillo (0-360) que queda bajo el puntero con el anillo girado `rot` grados en el sentido del reloj.
 */
export function angleUnderPointer(rot: number): number {
  return (((-rot % 360) + 360) % 360);
}

export interface SpinPlan {
  /** Giro final y, si hay empujón, el de la primera parada (pasado el borde). */
  rot1: number;
  rot2: number | null;
  /** Desde que se pulsa Firmar (si el guardado ya ha acabado). */
  spinAt: number;
  stopAt: number;
  floodAt: number;
  stampAt: number;
  resultAt: number;
  /** Cuándo sale cada hueco hacia el centro (el contador baja con cada uno). */
  slotTicks: number[];
  /** Tics del sorteo, uno por borde que pasa por el puntero (relativos a `spinAt`). */
  spinTicks: number[];
}

/**
 * Plan del sorteo: `need` huecos que entregar, probabilidades del anillo y la porción que gana. `rand` da 0-1 (en los
 * tests, fijo). En el 45 % de los casos, si la porción mide más de 8°, se para un pelo pasada y la empuja hacia dentro.
 */
export function planSpin(need: number, probs: readonly number[], winner: number, rand: () => number): SpinPlan {
  const T = SPIN_TIMES;
  const segs = spinSegments(probs);
  const w = segs[Math.max(0, Math.min(winner, segs.length - 1))] ?? { start: 0, len: 360 };
  const nudge = rand() < 0.45 && w.len > 8 && segs.length > 1;
  const aFinal = nudge ? w.start + w.len * (0.62 + rand() * 0.25) : w.start + w.len * (0.2 + rand() * 0.6);
  const aStop1 = w.start + w.len + 1.2;
  const rot2 = 360 * SPIN_TURNS - aFinal;
  const rot1 = nudge ? 360 * SPIN_TURNS - aStop1 : rot2;

  const slotTicks = Array.from({ length: need }, (_, i) => T.sign + i * T.perSlot + T.slotTick);
  const spinAt = T.sign + need * T.perSlot + T.slotTravel;
  const ease = bezierSampler(...SPIN_BEZIER);
  const spinTicks: number[] = [];
  if (segs.length > 1) {
    for (let m = 1; m <= SPIN_TURNS + 1; m++) {
      for (const s of segs) {
        const v = 360 * m - s.start;
        if (v > 0 && v <= rot1) spinTicks.push(Math.round(ease(v / rot1) * T.spin));
        if (nudge && v > rot1 && v <= rot2) spinTicks.push(Math.round(T.spin + T.nudgeWait + T.nudge * 0.45));
      }
    }
  }
  spinTicks.sort((a, b) => a - b);
  const stopAt = spinAt + T.spin + (nudge ? T.nudgeWait + T.nudge : 0);
  return {
    rot1,
    rot2: nudge ? rot2 : null,
    spinAt,
    stopAt,
    floodAt: stopAt - T.flood,
    stampAt: stopAt + T.stamp,
    resultAt: stopAt + T.result,
    slotTicks,
    spinTicks,
  };
}
