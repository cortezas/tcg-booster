import { CRAFT_COST } from '../economy/dust';
import { RarityTier } from '../models';

/**
 * Que no se pueda cambiar una normal por una "tocha": el valor de una carta es lo que cuesta con polvo
 * (`CRAFT_COST`) y lo que pides no puede valer más del doble de lo que das. Regalar (dar más) sí se puede.
 */
export const MAX_TRADE_RATIO = 2;

export function tradeValue(tiers: readonly RarityTier[]): number {
  return tiers.reduce((n, t) => n + CRAFT_COST[t], 0);
}

export interface TradeBalance {
  give: number;
  get: number;
  ok: boolean;
}

export function tradeBalance(give: readonly RarityTier[], get: readonly RarityTier[]): TradeBalance {
  const g = tradeValue(give);
  const r = tradeValue(get);
  return { give: g, get: r, ok: r === 0 || (g > 0 && r <= g * MAX_TRADE_RATIO) };
}
