import { Card, PackConfig, RarityTier } from '../models';
import { slotProbabilities } from '../pack/pack-opener';
import { CRAFT_COST, DUST_VALUE } from './dust';

/**
 * Valor en polvo de cada carta según lo difícil que es sacarla **en su expansión** (economía del polvo, 03-12-2026).
 *
 * - `V` = cada cuántos sobres sale UNA carta concreta de esa rareza (nº de cartas de la rareza / copias por sobre),
 *   con los mismos pesos que la apertura (`slotProbabilities`, con `TIER_RATE_SCALE`). Tope `MAX_PACKS`.
 * - Convertir una repetida = V / 4 (mín. 1): sacar repetida una carta difícil es un premio.
 * - Fabricar = 60 % del polvo que darías convirtiendo lo que sale en los V sobres que tardarías de media en sacarla
 *   (`CRAFT_SHARE` × V × polvo por sobre de esa expansión). Comprar sale algo más barato que perseguirla.
 *
 * Lo genera `scripts/card-values.ts` para todas las expansiones (JSON del cliente + migración SQL `card_values`):
 * cliente y servidor cobran y pagan lo mismo. Sin dato (expansión nueva sin regenerar) se usa el precio por tier.
 */
export const MAX_PACKS = 50_000;
export const DUST_DIVISOR = 4;
export const CRAFT_SHARE = 0.6;
export const MIN_CRAFT = 20;

export interface RarityValue {
  rarity: string;
  tier: RarityTier;
  cards: number;
  /** Copias de esa rareza por sobre (esperadas). */
  perPack: number;
  /** Cada cuántos sobres sale una carta concreta (sin tope; Infinity si no sale en los sobres). */
  packsPerCard: number;
  craft: number;
  dust: number;
}

/** Redondeo "de tienda": de 5 en 5 por debajo de 100; dos cifras significativas por encima (11.000, 650.000). */
export function niceRound(x: number): number {
  if (x < 100) return Math.max(5, Math.round(x / 5) * 5);
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}

export function expansionValues(cards: readonly Card[], config: PackConfig, tierOf: (rarity: string) => RarityTier): RarityValue[] {
  const n = new Map<string, number>();
  for (const c of cards) n.set(c.rarity, (n.get(c.rarity) ?? 0) + 1);
  const perPack = new Map<string, number>();
  for (const slot of config.slots) {
    for (const [r, q] of Object.entries(slotProbabilities(slot, cards, tierOf))) perPack.set(r, (perPack.get(r) ?? 0) + q * slot.count);
  }
  const rows = [...n].map(([rarity, count]) => {
    const pp = perPack.get(rarity) ?? 0;
    const tier = tierOf(rarity);
    const v = pp > 0 ? count / pp : Infinity;
    const dust = Number.isFinite(v) ? Math.max(1, Math.round(Math.min(v, MAX_PACKS) / DUST_DIVISOR)) : DUST_VALUE[tier];
    return { rarity, tier, cards: count, perPack: pp, packsPerCard: v, dust, craft: 0 };
  });
  // Polvo por sobre de esta expansión si conviertes todo lo que sale.
  const dustPerPack = rows.reduce((s, r) => s + r.perPack * r.dust, 0);
  for (const r of rows) {
    r.craft = Number.isFinite(r.packsPerCard)
      ? niceRound(Math.max(MIN_CRAFT, CRAFT_SHARE * Math.min(r.packsPerCard, MAX_PACKS) * dustPerPack))
      : CRAFT_COST[r.tier];
  }
  return rows;
}
