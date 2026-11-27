import { Card, PackConfig, PackSlot, RarityTier, tierScore } from '../models';
import { Rng, weightedPick } from './rng';

export interface PulledCard {
  card: Card;
  tier: RarityTier;
  reverse: boolean;
  /** Índice del slot del PackConfig del que salió. */
  slotIndex: number;
}

export interface OpenPackInput {
  cards: readonly Card[];
  config: PackConfig;
  rng: Rng;
  rarityTier: (rarity: string) => RarityTier;
}

type CardsByRarity = ReadonlyMap<string, readonly Card[]>;

export function groupByRarity(cards: readonly Card[]): Map<string, Card[]> {
  const map = new Map<string, Card[]>();
  for (const card of cards) {
    const list = map.get(card.rarity);
    if (list) list.push(card);
    else map.set(card.rarity, [card]);
  }
  return map;
}

/**
 * Pesos efectivos de un slot para una expansión concreta: se descartan las
 * rarezas que no existen en ella. Si no queda ninguna, se usa la primera
 * rareza de `fallback` que exista. Devuelve [] si tampoco (→ cualquier carta).
 */
export function effectiveWeights(slot: PackSlot, byRarity: CardsByRarity): [string, number][] {
  const entries = Object.entries(slot.weights).filter(
    ([rarity, weight]) => weight > 0 && (byRarity.get(rarity)?.length ?? 0) > 0,
  );
  if (entries.length > 0) return entries;
  const fallback = slot.fallback?.find((r) => (byRarity.get(r)?.length ?? 0) > 0);
  return fallback ? [[fallback, 1]] : [];
}

/** Probabilidad (0..1) de cada rareza en un slot, para mostrarla o testearla. */
export function slotProbabilities(slot: PackSlot, cards: readonly Card[]): Record<string, number> {
  const weights = effectiveWeights(slot, groupByRarity(cards));
  const total = weights.reduce((s, [, w]) => s + w, 0);
  return Object.fromEntries(weights.map(([r, w]) => [r, w / total]));
}

/**
 * Abre un sobre: función pura y determinista dado el `rng`.
 * Devuelve las cartas en el orden de los slots (comunes primero, rara al final).
 * Evita repetir la misma carta (con el mismo acabado) dentro de un sobre
 * mientras haya alternativas.
 */
export function openPack({ cards, config, rng, rarityTier }: OpenPackInput): PulledCard[] {
  if (cards.length === 0) return [];
  const byRarity = groupByRarity(cards);
  const used = new Set<string>();
  const pulled: PulledCard[] = [];

  config.slots.forEach((slot, slotIndex) => {
    const weights = effectiveWeights(slot, byRarity);
    for (let i = 0; i < slot.count; i++) {
      const rarity = weights.length > 0 ? weightedPick(weights, rng) : undefined;
      const pool = rarity ? (byRarity.get(rarity) ?? cards) : cards;
      const reverse = rarity !== undefined && (slot.reverseFor?.includes(rarity) ?? false);
      const card = pickUnused(pool, reverse, used, rng);
      used.add(usedKey(card, reverse));
      pulled.push({ card, tier: rarityTier(card.rarity), reverse, slotIndex });
    }
  });

  return pulled;
}

function usedKey(card: Card, reverse: boolean): string {
  return `${card.id}|${reverse ? 'r' : 'n'}`;
}

function pickUnused(pool: readonly Card[], reverse: boolean, used: Set<string>, rng: Rng): Card {
  const available = pool.filter((c) => !used.has(usedKey(c, reverse)));
  const source = available.length > 0 ? available : pool;
  return source[Math.floor(rng.next() * source.length)];
}

/** Puntuación de "lo buena que es" una carta sacada (para ordenar y para los mejores pulls). */
export function pullScore(p: Pick<PulledCard, 'tier' | 'reverse'>): number {
  return tierScore(p.tier) * 2 + (p.reverse ? 1 : 0);
}

/**
 * Orden de revelado: de menos a más valiosa, para que las raras lleguen al final.
 * Ordenación estable: a igual valor se respeta el orden de los slots.
 */
export function revealOrder<T>(
  items: readonly T[],
  pick: (item: T) => Pick<PulledCard, 'tier' | 'reverse'> = (item) =>
    item as Pick<PulledCard, 'tier' | 'reverse'>,
): T[] {
  return items
    .map((item, i) => ({ item, i, score: pullScore(pick(item)) }))
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map(({ item }) => item);
}
