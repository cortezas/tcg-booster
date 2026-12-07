import { CRAFT_COST } from '../../../core/economy/dust';
import { RarityTier } from '../../../core/models';

/** Lo que pinta una carta en venta (rediseño fase 13). */
export interface ListingView {
  id: number;
  /** Id de la carta (el vinilo saca de aquí su color). */
  cardId?: string;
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
  /** Funda tasada (nota 1-10) o nada. */
  grade?: number | null;
  /** Certificado de la funda. */
  cert?: string | null;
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
 * Chollo: precio ≤ 60 % del sugerido de ESA carta (la mitad de fabricarla, con el valor de su expansión). Antes se
 * comparaba con la mediana de su color, pero desde que el valor depende de la expansión (03-12-2026) dos cartas del
 * mismo color pueden valer 30 veces más una que otra.
 */
export const DEAL_RATIO = 0.6;
/** Tope del precio de un anuncio (igual que `list_card` / `update_listing_price` en SQL). */
export const MARKET_MAX_PRICE = 5_000_000;
export function dealIds(listings: readonly { id: number; tier: RarityTier; price: number; suggested?: number }[]): Set<number> {
  return new Set(listings.filter((l) => l.price <= (l.suggested ?? CRAFT_COST[l.tier] / 2) * DEAL_RATIO).map((l) => l.id));
}
