/**
 * Límite de sobres por persona y día (hotfix 01-12-2026: 1.000; 02-12-2026: 3.000; 04-12-2026: 5.000). Había quien abría 8.000+ sobres al día (cajas seguidas)
 * y completaba las colecciones en nada. Duplicado en SQL (`daily_pack_limit()`, migración `*_daily_pack_limit.sql`):
 * cambia los dos. El sobre del día no cuenta. Con cuenta, el día es el de Madrid (lo cuenta el servidor).
 */
export const DAILY_PACK_LIMIT = 5000;

/** Día de Madrid "AAAA-MM-DD" (el mismo que usa el servidor para el contador). */
export function madridDay(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** ¿El error es el del límite diario del servidor? */
export function isPackLimitError(err: unknown): boolean {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err);
  return msg.includes('daily_pack_limit');
}

export const PACK_LIMIT_MESSAGE = `Has llegado al máximo de 5.000 sobres por hoy. Mañana más (a medianoche). El sobre del día no cuenta.`;
