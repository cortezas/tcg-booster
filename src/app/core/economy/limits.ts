/**
 * Límite de sobres por persona y día (hotfix 01-12-2026: 1.000; 02-12-2026: 3.000; 04-12-2026: 5.000). Había quien abría 8.000+ sobres al día (cajas seguidas)
 * y completaba las colecciones en nada. Duplicado en SQL (`daily_pack_limit()`, migración `*_daily_pack_limit.sql`):
 * cambia los dos. El sobre del día no cuenta. Con cuenta, el día es el de Madrid (lo cuenta el servidor).
 */
export const DAILY_PACK_LIMIT = 5000;

/**
 * Límite propio de cajas de armas (CS2) por día (06-12-2026): además de contar para `DAILY_PACK_LIMIT`. Una caja
 * se abre en segundos y con ×10 se llegaba a los 5.000 enseguida. El servidor lo comprueba con la migración
 * `*_cs2_contracts_case_limit.sql` (`daily_case_limit()`): cambia los dos.
 */
export const DAILY_CASE_LIMIT = 300;
/** Juegos cuyo "sobre" es una caja con su propio límite diario. */
export const CASE_GAMES: readonly string[] = ['cs2'];

export const CASE_LIMIT_MESSAGE = `Has llegado al máximo de 300 cajas por hoy. Mañana más (a medianoche). Los sobres de cartas siguen abiertos.`;

/** Día de Madrid "AAAA-MM-DD" (el mismo que usa el servidor para el contador). */
export function madridDay(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** ¿El error es el del límite diario del servidor? */
export function isPackLimitError(err: unknown): boolean {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err);
  return msg.includes('daily_pack_limit') || msg.includes('daily_case_limit');
}

/** ¿Es el límite de cajas (y no el de sobres)? */
export function isCaseLimitError(err: unknown): boolean {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err);
  return msg.includes('daily_case_limit');
}

export const PACK_LIMIT_MESSAGE = `Has llegado al máximo de 5.000 sobres por hoy. Mañana más (a medianoche). El sobre del día no cuenta.`;
