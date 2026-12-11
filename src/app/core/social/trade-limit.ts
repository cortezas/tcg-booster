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

/** Cartas doradas (rareza híper) al día por persona en cambios aceptados, dadas o recibidas (`*_trade_golden_limit.sql`). */
export const DAILY_GOLDEN_LIMIT = 1;

export const GOLDEN_LIMIT_MESSAGE = 'Ya has cambiado una carta dorada hoy. Mañana más (a medianoche).';
export const GOLDEN_ONE_MESSAGE = 'Solo se puede cambiar 1 carta dorada al día: deja una sola en el cambio.';

type Line = { tier: string; qty?: number };

/** Cuántas cartas doradas (híper) hay en unas líneas. */
export function goldenIn(lines: readonly Line[]): number {
  return lines.reduce((n, l) => n + (l.tier === 'hyper' ? Math.max(0, l.qty ?? 1) : 0), 0);
}

/** Doradas que ha cambiado hoy `uid` (dadas o recibidas) en cambios aceptados. */
export function goldenToday(
  trades: readonly { status: string; resolvedAt: number | null; from: { id: string }; to: { id: string }; offer: readonly Line[]; request: readonly Line[] }[],
  uid: string | null | undefined,
  now = new Date(),
): number {
  if (!uid) return 0;
  const today = madridDay(now);
  return trades
    .filter((t) => t.status === 'accepted' && t.resolvedAt !== null && (t.from.id === uid || t.to.id === uid) && madridDay(new Date(t.resolvedAt)) === today)
    .reduce((n, t) => n + goldenIn(t.offer) + goldenIn(t.request), 0);
}
