import type { LegoSet } from './lego';

/** Set a medias: índices de las piezas colocadas y tiempo que llevas (ms). */
export interface BloquesSave {
  placed: number[];
  ms: number;
}

/** Lo que llevas de un set de LEGO (en el dispositivo y, con cuenta, en `lego_builds`). */
export interface LegoBuild {
  /** Mejor tiempo (ms) o null si no lo has terminado nunca. */
  best: number | null;
  /** Veces que lo has terminado. */
  builds: number;
  /** A medias (null si no). */
  save: BloquesSave | null;
  /** Último cambio (ms): decide qué «a medias» vale al juntar dispositivo y cuenta. */
  at: number;
}

export const EMPTY_BUILD: LegoBuild = { best: null, builds: 0, save: null, at: 0 };

/** ¿Es un «a medias» válido? */
export function validSave(v: unknown): v is BloquesSave {
  const s = v as BloquesSave | null;
  return !!s && Array.isArray(s.placed) && s.placed.length > 0 && s.placed.every((n) => Number.isInteger(n) && n >= 0) && Number.isFinite(s.ms) && s.ms >= 0;
}

/**
 * Junta lo del dispositivo y lo de la cuenta: el mejor tiempo más bajo, el mayor número de montajes y el «a medias»
 * del cambio más reciente (si lo último fue terminarlo, ya no hay «a medias»).
 */
export function mergeBuild(a: LegoBuild | undefined, b: LegoBuild | undefined): LegoBuild {
  if (!a) return b ?? EMPTY_BUILD;
  if (!b) return a;
  const bests = [a.best, b.best].filter((x): x is number => !!x && x > 0);
  const newer = a.at >= b.at ? a : b;
  return {
    best: bests.length ? Math.min(...bests) : null,
    builds: Math.max(a.builds, b.builds),
    save: newer.save,
    at: Math.max(a.at, b.at),
  };
}

/** ¿Son iguales (para no subir lo que ya está en la cuenta)? */
export function sameBuild(a: LegoBuild, b: LegoBuild): boolean {
  return a.best === b.best && a.builds === b.builds && JSON.stringify(a.save) === JSON.stringify(b.save);
}

/** Lo que cuentan los logros de montaje. */
export interface LegoBuildStats {
  /** Sets distintos terminados. */
  built: number;
  /** Piezas de los sets terminados (cada set una vez). */
  pieces: number;
  /** Sets de 1.000 piezas o más terminados. */
  big: number;
  /** Sets de 200 piezas o más terminados en menos de 10 minutos. */
  fast: number;
  /** Montajes terminados en total (repitiendo sets). */
  total: number;
}

export const BIG_SET = 1000;
export const FAST_SET = { pieces: 200, ms: 10 * 60_000 };

export function buildStats(builds: ReadonlyMap<string, LegoBuild>, sets: readonly LegoSet[]): LegoBuildStats {
  const out: LegoBuildStats = { built: 0, pieces: 0, big: 0, fast: 0, total: 0 };
  const byId = new Map(sets.map((s) => [s.id, s]));
  for (const [id, b] of builds) {
    if (!b.best) continue;
    const set = byId.get(id);
    out.built++;
    out.total += Math.max(1, b.builds);
    if (!set) continue;
    out.pieces += set.pieces;
    if (set.pieces >= BIG_SET) out.big++;
    if (set.pieces >= FAST_SET.pieces && b.best < FAST_SET.ms) out.fast++;
  }
  return out;
}
