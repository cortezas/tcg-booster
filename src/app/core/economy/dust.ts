import { CollectionEntry, RarityTier } from '../models';

/**
 * Polvo que da cada repetida al convertirla (por nivel de rareza).
 * OJO: duplicado en SQL (`public.dust_value`, supabase/migrations/*_economy.sql): cambia los dos.
 */
export const DUST_VALUE: Record<RarityTier, number> = {
  common: 5,
  uncommon: 10,
  rare: 20,
  holo: 40,
  ultra: 100,
  illustration: 150,
  special: 400,
  hyper: 600,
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

/** Repetidas de una lista de entradas (todas las copias menos 1) con su polvo. */
export function duplicatesOf(
  entries: readonly CollectionEntry[],
  tierOf: (cardId: string) => RarityTier | undefined,
): { items: DustItem[]; dust: number; cards: number } {
  const items: DustItem[] = [];
  for (const e of entries) {
    const tier = tierOf(e.cardId);
    if (e.count > 1 && tier) items.push({ cardId: e.cardId, qty: e.count - 1, tier });
  }
  return {
    items,
    dust: items.reduce((n, i) => n + i.qty * DUST_VALUE[i.tier], 0),
    cards: items.reduce((n, i) => n + i.qty, 0),
  };
}
