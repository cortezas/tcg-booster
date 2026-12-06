import { createRng } from './rng';

/**
 * Desgaste de las armas de CS2 (diseño de `docs/diseno-cajas`): float 0,00-1,00 por tramos. Se calcula de la semilla
 * del sobre y la posición del objeto, así que es reproducible y se guarda con el sobre (`PulledCardRecord.float`).
 */
export interface Wear {
  /** Abreviatura (RF, CN, AD, BD, DP). */
  code: 'RF' | 'CN' | 'AD' | 'BD' | 'DP';
  label: string;
  min: number;
  max: number;
}

export const WEARS: readonly Wear[] = [
  { code: 'RF', label: 'Recién fabricado', min: 0, max: 0.07 },
  { code: 'CN', label: 'Casi nuevo', min: 0.07, max: 0.15 },
  { code: 'AD', label: 'Algo desgastado', min: 0.15, max: 0.38 },
  { code: 'BD', label: 'Bastante desgastado', min: 0.38, max: 0.45 },
  { code: 'DP', label: 'Deplorable', min: 0.45, max: 1 },
];

/**
 * Peso de cada tramo antes de ajustarlo al rango de la skin (parecido a como salen en el juego: pocas RF, muchas AD).
 * Después se reescala al rango de la skin, así una skin 0,00-0,08 siempre sale RF o CN.
 */
const TRAMOS: readonly { w: number; min: number; max: number }[] = [
  { w: 3, min: 0, max: 0.07 },
  { w: 24, min: 0.07, max: 0.15 },
  { w: 33, min: 0.15, max: 0.38 },
  { w: 24, min: 0.38, max: 0.45 },
  { w: 16, min: 0.45, max: 1 },
];

/** Float de un objeto: semilla del sobre + posición; `range` es el de la skin (`card.cs2.float`). */
export function cs2Float(seed: string, index: number, range: readonly [number, number]): number {
  const rng = createRng(`${seed}/float/${index}`);
  const total = TRAMOS.reduce((n, t) => n + t.w, 0);
  let r = rng.next() * total;
  let tramo = TRAMOS[TRAMOS.length - 1];
  for (const t of TRAMOS) {
    if (r < t.w) {
      tramo = t;
      break;
    }
    r -= t.w;
  }
  const global = tramo.min + rng.next() * (tramo.max - tramo.min);
  const [min, max] = range;
  return Math.round((min + global * (max - min)) * 1e6) / 1e6;
}

export function wearOf(float: number): Wear {
  return WEARS.find((w) => float < w.max) ?? WEARS[WEARS.length - 1];
}

/** «0,034512» con coma, como el resto de cifras de la app. */
export function floatText(float: number, digits = 6): string {
  return float.toFixed(digits).replace('.', ',');
}
