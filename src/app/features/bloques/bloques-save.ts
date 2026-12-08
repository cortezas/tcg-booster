// Progreso de montar sets de LEGO en este dispositivo (localStorage): set a medias y mejor tiempo.

/** Set a medias (localStorage, por set): piezas colocadas y tiempo. */
export interface BloquesSave {
  placed: number[];
  ms: number;
}
export const saveKey = (id: string) => `tb-bloques-${id}`;
export const bestKey = (id: string) => `tb-bloques-best-${id}`;
/** Mejor tiempo del set (ms) o null si no lo has montado nunca. */
export function readBest(id: string): number | null {
  return Number(localStorage.getItem(bestKey(id))) || null;
}
export function readSave(id: string): BloquesSave | null {
  try {
    const v = JSON.parse(localStorage.getItem(saveKey(id)) ?? 'null') as BloquesSave | null;
    return v && Array.isArray(v.placed) && v.placed.length ? v : null;
  } catch {
    return null;
  }
}

/** Tiempo «m:ss». */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

