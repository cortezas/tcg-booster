import { RarityTier } from '../models';
import { EXPANSION_PRICED } from './card-value';

/** Tipos de sobre de la tienda. */
export type ShopKind = 'premium' | 'jumbo' | 'boost' | 'hit' | 'mega' | 'gold' | 'legend';

export interface ShopPack {
  kind: ShopKind;
  name: string;
  /** Una línea: qué tiene de especial. */
  tagline: string;
  /** Detalle para la ficha. */
  perks: string[];
  /**
   * Precio en polvo. OJO: duplicado en SQL (`public.shop_price`, migración *_shop_golden.sql): cambia los dos.
   * Hit, Mega, Dorado y Leyenda: es el de respaldo; el de verdad depende de la expansión (`CardValuesService.shopPrice`).
   */
  price: number;
  /** Sobres normales que lleva dentro (jumbo = 2: el doble de cartas). */
  packs: number;
  /** Doble de probabilidad de hit (como en la hora de hits). */
  boost?: boolean;
  /** Mínimo asegurado. 'top' = la rareza más alta que tenga la expansión. */
  min?: RarityTier | 'top';
  /** Nivel visual (color del envoltorio en la tienda). */
  tier: RarityTier;
}

/**
 * Catálogo de la tienda. Los precios van en relación con lo que da el polvo (≈50-70 por sobre en repetidas) y con lo
 * que cuesta comprar una carta concreta (CRAFT_COST): un sobre con la rareza máxima segura (60.000) sigue siendo más
 * barato que comprar UNA hiper concreta (100.000), pero no sabes cuál te sale.
 */
export const SHOP_PACKS: readonly ShopPack[] = [
  {
    // Rediseño v2 (fase 9): el sobre premium es el de la expansión con una holo o mejor asegurada (sellado al abrirlo).
    kind: 'premium',
    name: 'Sobre premium',
    tagline: 'Holo o mejor asegurada',
    perks: ['Las cartas de un sobre normal', 'Al menos una holo o mejor'],
    price: 1500,
    packs: 1,
    min: 'holo',
    tier: 'holo',
  },
  {
    kind: 'jumbo',
    name: 'Sobre Jumbo',
    tagline: 'El doble de cartas',
    perks: ['Dos sobres en uno', 'Probabilidades normales'],
    price: 2500,
    packs: 2,
    tier: 'holo',
  },
  {
    kind: 'boost',
    name: 'Sobre Potenciado',
    tagline: 'Doble de probabilidad de hit',
    perks: ['Como en la Hora de hits', 'Las cartas de un sobre normal'],
    price: 4000,
    packs: 1,
    boost: true,
    tier: 'rare',
  },
  {
    kind: 'hit',
    name: 'Sobre con Hit',
    tagline: 'Ultra o mejor asegurada',
    perks: ['Al menos una ultra', 'Puede salir algo mejor'],
    price: 10000,
    packs: 1,
    min: 'ultra',
    tier: 'ultra',
  },
  {
    kind: 'mega',
    name: 'Mega Sobre',
    tagline: 'Triple de cartas y hit seguro',
    perks: ['Tres sobres en uno', 'Ultra o mejor asegurada', 'Doble de probabilidad'],
    price: 15000,
    packs: 3,
    boost: true,
    min: 'ultra',
    tier: 'illustration',
  },
  {
    kind: 'gold',
    name: 'Sobre Dorado',
    tagline: 'Especial o mejor asegurada',
    perks: ['Al menos una especial', 'Puede salir la hiper'],
    price: 30000,
    packs: 1,
    min: 'special',
    tier: 'special',
  },
  {
    kind: 'legend',
    name: 'Sobre Leyenda',
    tagline: 'La rareza máxima de la expansión',
    perks: ['Una carta de la rareza más alta', 'No sabes cuál de ellas'],
    price: 60000,
    packs: 1,
    min: 'top',
    tier: 'hyper',
  },
];

export function shopPack(kind: string | null | undefined): ShopPack | undefined {
  return SHOP_PACKS.find((p) => p.kind === kind);
}

/** Dónde se abrirá un sobre de la tienda. */
export interface ShopTarget {
  gameId: string;
  expansionId: string;
}

/** ¿Su precio depende de la expansión? Entonces se compra para una expansión y solo se abre en ella. */
export function isExpansionPriced(kind: string): boolean {
  return (EXPANSION_PRICED as readonly string[]).includes(kind);
}

/**
 * Clave del inventario: `kind` o, si su precio depende de la expansión, `kind@juego/expansión` (si se pudiera abrir en
 * cualquiera, se compraría donde es barato y se abriría donde es caro).
 */
export function shopKey(kind: string, target?: ShopTarget | null): string {
  return target && isExpansionPriced(kind) ? `${kind}@${target.gameId}/${target.expansionId}` : kind;
}

export function parseShopKey(key: string): { kind: string; target: ShopTarget | null } {
  const m = /^([^@]+)@([^/]+)\/(.+)$/.exec(key);
  return m ? { kind: m[1], target: { gameId: m[2], expansionId: m[3] } } : { kind: key, target: null };
}

/** Máximo de sobres en una compra. OJO: duplicado en SQL (`shop_buy_many`). */
export const SHOP_MAX_QTY = 20;

/** Descuento por cantidad (−6 % desde 5, −10 % desde 10). OJO: duplicado en SQL (`shop_total`). */
export function shopDiscount(qty: number): number {
  return qty >= 10 ? 0.1 : qty >= 5 ? 0.06 : 0;
}

/** Total de una compra con el descuento, redondeado a decenas. Igual que `public.shop_total` en SQL. */
export function shopTotal(price: number, qty: number): number {
  return Math.round((price * qty * (1 - shopDiscount(qty))) / 10) * 10;
}
