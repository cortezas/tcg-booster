/** Días que una expansión sale con la etiqueta «Nueva» desde su fecha de salida. */
export const NEW_EXPANSION_DAYS = 30;

/** ¿Salió hace como mucho {@link NEW_EXPANSION_DAYS} días? (las futuras no cuentan). Fechas `YYYY-MM-DD`. */
export function isNewExpansion(releaseDate: string | undefined, today = new Date()): boolean {
  if (!releaseDate) return false;
  const released = Date.parse(`${releaseDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(released)) return false;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const days = Math.round((start - released) / 86_400_000);
  return days >= 0 && days <= NEW_EXPANSION_DAYS;
}
