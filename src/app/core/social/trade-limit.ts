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
