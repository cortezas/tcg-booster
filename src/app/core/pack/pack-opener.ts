import { Card, PackConfig, PackSlot, RarityTier, tierScore } from '../models';
import { Rng, weightedPick } from './rng';

export interface PulledCard {
  card: Card;
  tier: RarityTier;
  reverse: boolean;
  /** Índice del slot del PackConfig del que salió. */
  slotIndex: number;
  /** Carta numerada: su número de serie (1..10, "07/10"). Muy rara, solo en hits. */
  serial?: number;
  /** Armas de CS2: desgaste (float), ver `cs2-wear.ts`. */
  float?: number;
}

export interface OpenPackInput {
  cards: readonly Card[];
  config: PackConfig;
  rng: Rng;
  rarityTier: (rarity: string) => RarityTier;
}

type CardsByRarity = ReadonlyMap<string, readonly Card[]>;

/**
 * Ajuste global de economía (01-12-2026): multiplica el peso de las rarezas más altas en TODOS los sobres
 * (se renormaliza dentro del slot, así que lo que se quita va a las rarezas de abajo de ese slot). Con miles de sobres
 * al día las colecciones se completaban en nada. 1 = tasa del JSON de configs.
 */
export const TIER_RATE_SCALE: Partial<Record<RarityTier, number>> = { special: 0.6, hyper: 0.5 };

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
export function effectiveWeights(
  slot: PackSlot,
  byRarity: CardsByRarity,
  tierOf?: (rarity: string) => RarityTier,
): [string, number][] {
  const entries = Object.entries(slot.weights)
    .filter(([rarity, weight]) => weight > 0 && (byRarity.get(rarity)?.length ?? 0) > 0)
    .map(([rarity, weight]): [string, number] => [rarity, tierOf ? weight * (TIER_RATE_SCALE[tierOf(rarity)] ?? 1) : weight]);
  if (entries.length > 0) return entries;
  const fallback = slot.fallback?.find((r) => (byRarity.get(r)?.length ?? 0) > 0);
  if (fallback) return [[fallback, 1]];
  // Ni sus rarezas ni las de respaldo: el color más bajo de la expansión (por carta). Antes era "cualquier carta": en
  // expansiones sin comunes (Yu-Gi-Oh! RA, Shadowverse SP01, Union Arena UP01BT...) los 7 huecos de comunes sacaban
  // híper a puñados (~1 de cada 3 cartas) y la tienda daba hasta 10 veces su precio en polvo (05-12-2026).
  if (!tierOf || byRarity.size === 0) return [];
  const score = (r: string) => tierScore(tierOf(r));
  const low = Math.min(...[...byRarity.keys()].map(score));
  return [...byRarity].filter(([r]) => score(r) === low).map(([r, list]): [string, number] => [r, list.length]);
}

/** Probabilidad (0..1) de cada rareza en un slot, para mostrarla o testearla (con `tierOf`, ya con `TIER_RATE_SCALE`). */
export function slotProbabilities(
  slot: PackSlot,
  cards: readonly Card[],
  tierOf?: (rarity: string) => RarityTier,
): Record<string, number> {
  const weights = effectiveWeights(slot, groupByRarity(cards), tierOf);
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
  return createPackOpener(cards, config, rarityTier)(rng);
}

/**
 * Prepara una expansión + config una sola vez (agrupa por rareza y calcula los pesos
 * efectivos de cada slot) y devuelve una función que abre sobres. Mismo resultado que
 * `openPack`, pero sin repetir ese trabajo en cada sobre (simulaciones de miles de sobres).
 */
export function createPackOpener(
  cards: readonly Card[],
  config: PackConfig,
  rarityTier: (rarity: string) => RarityTier,
): (rng: Rng) => PulledCard[] {
  if (cards.length === 0) return () => [];
  const byRarity = groupByRarity(cards);
  const tiers = new Map<string, RarityTier>();
  const tierOf = (rarity: string): RarityTier => {
    let t = tiers.get(rarity);
    if (!t) tiers.set(rarity, (t = rarityTier(rarity)));
    return t;
  };
  const slots = config.slots.map((slot) => ({
    slot,
    weights: effectiveWeights(slot, byRarity, tierOf),
    reverseFor: new Set(slot.reverseFor ?? []),
  }));

  return (rng) => {
    const used = new Set<string>();
    const pulled: PulledCard[] = [];
    slots.forEach(({ slot, weights, reverseFor }, slotIndex) => {
      for (let i = 0; i < slot.count; i++) {
        const rarity = weights.length > 0 ? weightedPick(weights, rng) : undefined;
        const pool = rarity ? (byRarity.get(rarity) ?? cards) : cards;
        let reverse = rarity !== undefined && reverseFor.has(rarity);
        const card = pickUnused(pool, reverse, used, rng);
        if (!reverse && slot.reverseChance && rng.next() < slot.reverseChance && card.cs2?.stattrak !== false) reverse = true;
        used.add(usedKey(card, reverse));
        pulled.push({ card, tier: tierOf(card.rarity), reverse, slotIndex });
      }
    });
    return pulled;
  };
}

function usedKey(card: Card, reverse: boolean): string {
  return `${card.id}|${reverse ? 'r' : 'n'}`;
}

/**
 * Carta al azar del pool que no haya salido ya en este sobre (con el mismo acabado).
 * Primero prueba unas cuantas tiradas directas (lo normal con pools grandes) y solo si
 * fallan filtra el pool: misma distribución uniforme entre las no usadas.
 */
function pickUnused(pool: readonly Card[], reverse: boolean, used: Set<string>, rng: Rng): Card {
  for (let tries = 0; tries < 4; tries++) {
    const card = pool[Math.floor(rng.next() * pool.length)];
    if (!used.has(usedKey(card, reverse))) return card;
  }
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
