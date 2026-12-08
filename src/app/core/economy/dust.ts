import { CollectionEntry, RarityTier, tierScore } from '../models';

/**
 * Polvo que da cada repetida al convertirla (por nivel de rareza).
 * OJO: duplicado en SQL (`public.dust_value`, supabase/migrations/*_economy.sql): cambia los dos.
 */
export const DUST_VALUE: Record<RarityTier, number> = {
  // Bajados ~a la mitad (28-11-2026): daban demasiado. Igual en SQL: *_dust_rebalance.sql.
  common: 2,
  uncommon: 5,
  rare: 10,
  holo: 20,
  ultra: 50,
  illustration: 75,
  special: 200,
  hyper: 300,
};

/**
 * Polvo que cuesta comprar una carta concreta que te falta.
 * OJO: duplicado en SQL (`public.craft_cost`, último cambio en *_craft_rebalance.sql).
 * Subido (29-11-2026): con ~50-70 de polvo por sobre, la mejor carta (6.000) salía por un día de sobres y no tenía
 * gracia sacarla. Ahora las rarezas altas cuestan bastante más de lo que cuesta abrir hasta que salgan: lo normal es
 * conseguirlas abriendo (o con un comodín del pase); comprarlas es el último recurso.
 */
export const CRAFT_COST: Record<RarityTier, number> = {
  common: 40,
  uncommon: 80,
  rare: 250,
  holo: 600,
  ultra: 4000,
  illustration: 8000,
  special: 60000,
  hyper: 100000,
};

/**
 * Premio por completar una expansión (08-12-2026): sus cartas se compran a mitad de precio (copias de más para fundir
 * o para las misiones x2/x4). OJO: duplicado en SQL (`public.craft_card`, *_complete_discount.sql), que comprueba en
 * `expansion_sizes` que de verdad la tienes completa.
 */
export const COMPLETE_DISCOUNT = 0.5;
export function completeCost(cost: number): number {
  return Math.ceil(cost * COMPLETE_DISCOUNT);
}

/** ¿Tienes todas las cartas de la expansión? (`ids`: las cartas del catálogo; `owned`: copias de cada una). */
export function isExpansionComplete(ids: Iterable<string>, owned: (id: string) => number): boolean {
  let n = 0;
  for (const id of new Set(ids)) {
    if (owned(id) <= 0) return false;
    n++;
  }
  return n > 0;
}

export interface Wallet {
  dust: number;
  /** Cartas compradas con polvo. */
  crafted: number;
  /** Repetidas convertidas en polvo. */
  dusted: number;
}

export const EMPTY_WALLET: Wallet = { dust: 0, crafted: 0, dusted: 0 };

/** Repetida a convertir: se quita `qty` copias (siempre queda al menos 1). */
export interface DustItem {
  cardId: string;
  qty: number;
  tier: RarityTier;
  /** Rareza (el servidor busca el valor de su expansión en `card_values`). */
  rarity?: string;
  /** Polvo por copia normal según su expansión (`CardValuesService.dust`); sin él, el del tier. */
  value?: number;
}

/** Una copia en holo inverso convertida da ×1,5 de polvo. OJO: duplicado en SQL (`dust_duplicates`). */
export const REVERSE_DUST_FACTOR = 1.5;

/**
 * Qué copias se gastan al convertir `qty` repetidas de una carta con `count` copias, de las que
 * `reverse` son holo inverso: se queda siempre 1 (una inversa si la hay) y se gastan primero las
 * normales. Mismas reglas que `dust_duplicates` y `trade_move` en SQL.
 */
export function dustPlan(count: number, reverse: number, qty: number): { normal: number; reverse: number } {
  const normalFree = Math.max(0, count - reverse - (reverse > 0 ? 0 : 1));
  const reverseFree = Math.max(0, reverse - 1);
  const remove = Math.max(0, Math.min(qty, normalFree + reverseFree));
  const fromNormal = Math.min(remove, normalFree);
  return { normal: fromNormal, reverse: remove - fromNormal };
}

export function dustFor(tier: RarityTier, plan: { normal: number; reverse: number }, value = DUST_VALUE[tier]): number {
  return plan.normal * value + plan.reverse * Math.ceil(value * REVERSE_DUST_FACTOR);
}

/** Qué repetidas convertir: cuántas copias te quedas y si se respetan las buenas. */
export interface DustOptions {
  /** Copias que se conservan de cada carta (1 o 2: la segunda sirve para cambiarla con un amigo). */
  keep?: number;
  /** Solo se convierten las de este nivel o peor (p. ej. 'holo' guarda ultra o mejor). Sin él, todas. */
  maxTier?: RarityTier;
}

/** Repetidas de una lista de entradas (las copias de más) con su polvo. */
export function duplicatesOf(
  entries: readonly CollectionEntry[],
  tierOf: (cardId: string) => RarityTier | undefined,
  options: DustOptions = {},
  valueOf?: (cardId: string, tier: RarityTier) => { rarity?: string; value: number },
): { items: DustItem[]; dust: number; cards: number } {
  const keep = Math.max(1, options.keep ?? 1);
  const max = options.maxTier ? tierScore(options.maxTier) : Infinity;
  const items: DustItem[] = [];
  let dust = 0;
  for (const e of entries) {
    const tier = tierOf(e.cardId);
    if (e.count > keep && tier && tierScore(tier) <= max) {
      const plan = dustPlan(e.count, e.reverseCount ?? 0, e.count - keep);
      const qty = plan.normal + plan.reverse;
      if (!qty) continue;
      const v = valueOf?.(e.cardId, tier);
      items.push({ cardId: e.cardId, qty, tier, rarity: v?.rarity, value: v?.value });
      dust += dustFor(tier, plan, v?.value);
    }
  }
  return { items, dust, cards: items.reduce((n, i) => n + i.qty, 0) };
}
