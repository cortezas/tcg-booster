import { MAX_TRADE_RATIO } from '../../../core/social/trade-balance';
import { TradeItem } from './trade-item';

/** Suma del valor (✦) de una lista. */
export function itemsValue(items: readonly TradeItem[]): number {
  return items.reduce((n, c) => n + c.value, 0);
}

/** Mismo criterio que `tradeBalance`: pedir 0 (regalo) vale; si no, lo pedido ≤ 2× lo dado. */
export function mesaOk(give: number, get: number): boolean {
  return get === 0 || (give > 0 && get <= give * MAX_TRADE_RATIO);
}

/** Posición del marcador en la pista de 0× a 3× (igual que `app-trade-balance`). */
export function balancePos(give: number, get: number): number {
  const ratio = get <= 0 ? 0 : give > 0 ? get / give : Infinity;
  return Math.min(98, Math.max(2, (Math.min(ratio, 3) / 3) * 100));
}
