// Montajes de LEGO: el estado vive en `LegoBuildsService` (dispositivo + cuenta); aquí, el tipo y el formato del tiempo.
export type { BloquesSave } from '../../core/data/lego-builds';

/** Tiempo «m:ss». */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
