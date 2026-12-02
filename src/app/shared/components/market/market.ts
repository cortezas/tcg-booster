import { CRAFT_COST } from '../../../core/economy/dust';
import { RarityTier } from '../../../core/models';

/** Lo que pinta una carta en venta (rediseño fase 13). */
export interface ListingView {
  id: number;
  name: string;
  imageSmall: string;
  tier: RarityTier;
  rarity: string;
  reverse: boolean;
  expansionName: string;
  seller: string;
  createdAt: number;
  price: number;
  /** Mi anuncio. */
  mine: boolean;
  /** Copias que ya tengo (0 = me falta). */
  owned: number;
  deal: boolean;
}

export type ListingFlag = 'need' | 'have' | 'mine';
export type PriceMode = 'buy' | 'short' | 'own';

export function listingFlag(l: Pick<ListingView, 'mine' | 'owned'>): ListingFlag {
  return l.mine ? 'mine' : l.owned > 0 ? 'have' : 'need';
}

export function priceMode(price: number, dust: number, mine: boolean): PriceMode {
  return mine ? 'own' : dust >= price ? 'buy' : 'short';
}

/** Número en español (1.400). */
export function dustText(n: number): string {
  return n.toLocaleString('es-ES');
}

/**
 * Chollo: precio ≤ 60 % de la mediana de su rareza en el mercadillo (con 3 anuncios o más de esa rareza);
 * si hay menos, ≤ 60 % del precio sugerido (la mitad de fabricarla).
 */
export const DEAL_RATIO = 0.6;
export function dealIds(listings: readonly { id: number; tier: RarityTier; price: number }[]): Set<number> {
  const byTier = new Map<RarityTier, number[]>();
  for (const l of listings) byTier.set(l.tier, [...(byTier.get(l.tier) ?? []), l.price]);
  const ref = new Map<RarityTier, number>();
  for (const [tier, prices] of byTier) {
    if (prices.length >= 3) {
      const s = [...prices].sort((a, b) => a - b);
      const m = s.length >> 1;
      ref.set(tier, s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
    } else {
      ref.set(tier, CRAFT_COST[tier] / 2);
    }
  }
  return new Set(listings.filter((l) => l.price <= (ref.get(l.tier) ?? Infinity) * DEAL_RATIO).map((l) => l.id));
}
