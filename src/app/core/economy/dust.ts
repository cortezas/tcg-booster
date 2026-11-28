import { CollectionEntry, RarityTier } from '../models';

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
 * OJO: duplicado en SQL (`public.craft_cost`).
 */
export const CRAFT_COST: Record<RarityTier, number> = {
  common: 40,
  uncommon: 80,
  rare: 150,
  holo: 300,
  ultra: 800,
  illustration: 1200,
  special: 4000,
  hyper: 6000,
};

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

export function dustFor(tier: RarityTier, plan: { normal: number; reverse: number }): number {
  return plan.normal * DUST_VALUE[tier] + plan.reverse * Math.ceil(DUST_VALUE[tier] * REVERSE_DUST_FACTOR);
}

/** Repetidas de una lista de entradas (todas las copias menos 1) con su polvo. */
export function duplicatesOf(
  entries: readonly CollectionEntry[],
  tierOf: (cardId: string) => RarityTier | undefined,
): { items: DustItem[]; dust: number; cards: number } {
  const items: DustItem[] = [];
  let dust = 0;
  for (const e of entries) {
    const tier = tierOf(e.cardId);
    if (e.count > 1 && tier) {
      items.push({ cardId: e.cardId, qty: e.count - 1, tier });
      dust += dustFor(tier, dustPlan(e.count, e.reverseCount ?? 0, e.count - 1));
    }
  }
  return { items, dust, cards: items.reduce((n, i) => n + i.qty, 0) };
}
