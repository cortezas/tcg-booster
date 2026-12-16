import { madridDay } from '../economy/limits';

/** Cambios aceptados al día por persona (los que propones y los que aceptas). El mismo tope en el servidor
 * (`*_trade_daily_limit.sql`): esto solo avisa antes. */
export const DAILY_TRADE_LIMIT = 3;

export const TRADE_LIMIT_MESSAGE = `Ya has hecho ${DAILY_TRADE_LIMIT} cambios hoy. Mañana más (a medianoche); mientras, tienes el mercadillo.`;

/** Cuántos cambios aceptados ha hecho hoy (día de Madrid) `uid`, con los cambios que tiene cargados. */
export function tradesDoneToday(
  trades: readonly { status: string; resolvedAt: number | null; from: { id: string }; to: { id: string } }[],
  uid: string | null | undefined,
  now = new Date(),
): number {
  if (!uid) return 0;
  const today = madridDay(now);
  return trades.filter(
    (t) => t.status === 'accepted' && t.resolvedAt !== null && (t.from.id === uid || t.to.id === uid) && madridDay(new Date(t.resolvedAt)) === today,
  ).length;
}

/**
 * Doradas (cartas de rareza híper): 1 cambio con dorada al día por persona (`*_trade_golden_limit_v2.sql`), y en ese
 * cambio como mucho una dorada por cada lado (se puede cambiar híper por híper). Mismo tope en el servidor.
 */
export const DAILY_GOLDEN_LIMIT = 1;

export const GOLDEN_LIMIT_MESSAGE = 'Ya has hecho hoy tu cambio con carta dorada (rareza híper). Mañana más (a medianoche).';
export const GOLDEN_ONE_MESSAGE = 'Solo cabe 1 carta dorada (rareza híper) por cada lado del cambio.';

type Line = { tier: string; qty?: number };

/** Cuántas cartas doradas (híper) hay en unas líneas. */
export function goldenIn(lines: readonly Line[]): number {
  return lines.reduce((n, l) => n + (l.tier === 'hyper' ? Math.max(0, l.qty ?? 1) : 0), 0);
}

/** ¿Respeta el cambio «una dorada como mucho por cada lado»? */
export function goldenSidesOk(give: readonly Line[], get: readonly Line[]): boolean {
  return goldenIn(give) <= 1 && goldenIn(get) <= 1;
}

/** Cambios con alguna dorada que ha hecho hoy `uid` (aceptados, propuestos o aceptados por él). */
export function goldenToday(
  trades: readonly { status: string; resolvedAt: number | null; from: { id: string }; to: { id: string }; offer: readonly Line[]; request: readonly Line[] }[],
  uid: string | null | undefined,
  now = new Date(),
): number {
  if (!uid) return 0;
  const today = madridDay(now);
  return trades.filter(
    (t) =>
      t.status === 'accepted' &&
      t.resolvedAt !== null &&
      (t.from.id === uid || t.to.id === uid) &&
      madridDay(new Date(t.resolvedAt)) === today &&
      goldenIn(t.offer) + goldenIn(t.request) > 0,
  ).length;
}

/** Nombres de las doradas de un cambio, para decir cuáles cuentan («Trafalgar Law es dorada (híper)»). */
export function goldenNames(lines: readonly (Line & { name?: string })[]): string {
  return lines.filter((l) => l.tier === 'hyper').map((l) => l.name ?? '?').join(', ');
}
