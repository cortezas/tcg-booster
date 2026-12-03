import { Card, PackConfig, RarityTier } from '../models';
import { slotProbabilities } from '../pack/pack-opener';
import { CRAFT_COST, DUST_VALUE } from './dust';

/**
 * Valor en polvo de cada carta según lo difícil que es sacarla **en su expansión** (economía del polvo, 03-12-2026).
 *
 * - `V` = cada cuántos sobres sale UNA carta concreta de esa rareza (nº de cartas de la rareza / copias por sobre),
 *   con los mismos pesos que la apertura (`slotProbabilities`, con `TIER_RATE_SCALE`). Tope `MAX_PACKS`.
 * - **Todas las expansiones dan el mismo polvo por sobre** (`DUST_PER_PACK`, de media si conviertes todo): así no
 *   compensa abrir siempre las mismas para hacer polvo (con "V / 4" el polvo por sobre crecía con el tamaño de la
 *   expansión: 185 en una de 738 cartas, 23 en una de 87). Dentro de cada expansión ese polvo se reparte según la
 *   dificultad: convertir una copia = `DUST_PER_PACK` × V / cartas de la expansión (mín. 1). Una repetida difícil es un
 *   premio.
 * - Fabricar = 60 % del polvo que ganarías en los V sobres que tardarías de media en sacarla
 *   (`CRAFT_SHARE` × V × `DUST_PER_PACK`). Comprar sale algo más barato que perseguirla.
 *
 * Lo genera `scripts/card-values.ts` para todas las expansiones (JSON del cliente + migración SQL `card_values`):
 * cliente y servidor cobran y pagan lo mismo. Sin dato (expansión nueva sin regenerar) se usa el precio por tier.
 */
export const MAX_PACKS = 50_000;
/** Polvo medio por sobre si conviertes todo lo que sale (igual en todas las expansiones; antes del cambio, ~54). */
export const DUST_PER_PACK = 55;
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
    const v = pp > 0 ? count / pp : Infinity;
    return { rarity, tier: tierOf(rarity), cards: count, perPack: pp, packsPerCard: v, dust: 0, craft: 0 };
  });
  // Σ copias por sobre × V = nº de cartas que salen en sobres: con dust = DUST_PER_PACK × V / esas cartas, un sobre
  // da DUST_PER_PACK de media en cualquier expansión (salvo redondeos, el mínimo de 1 y el tope de V).
  const reachable = rows.reduce((s, r) => s + (Number.isFinite(r.packsPerCard) ? r.cards : 0), 0);
  for (const r of rows) {
    if (!Number.isFinite(r.packsPerCard)) {
      r.dust = DUST_VALUE[r.tier];
      r.craft = CRAFT_COST[r.tier];
      continue;
    }
    const v = Math.min(r.packsPerCard, MAX_PACKS);
    r.dust = Math.max(1, Math.round((DUST_PER_PACK * v) / reachable));
    r.craft = niceRound(Math.max(MIN_CRAFT, CRAFT_SHARE * v * DUST_PER_PACK));
  }
  return rows;
}
