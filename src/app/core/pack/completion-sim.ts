import { Card, PackConfig, RARITY_TIER_ORDER, RarityTier } from '../models';
import { createPackOpener, effectiveWeights, groupByRarity } from './pack-opener';
import { createRng } from './rng';

/** Sobres que se miran tras llegar a la mitad para medir cuánto se repite. */
export const HALF_WINDOW = 10;

/** Percentiles de "sobres necesarios" sobre todas las simulaciones. */
export interface PacksStats {
  mean: number;
  p50: number;
  p90: number;
  /** Simulaciones que llegaron al tope sin completar (cuentan como `cap` en las cifras). */
  capped: number;
}

export interface CompletionReport {
  cards: number;
  trials: number;
  cap: number;
  /** Sobres hasta tener todas las cartas de la expansión. */
  total: PacksStats;
  /** Sobres hasta tener todas las cartas de cada nivel de rareza presente. */
  byTier: Partial<Record<RarityTier, PacksStats & { cards: number }>>;
  /** Sobres hasta tener la mitad de la colección. */
  half: PacksStats;
  /** % de cartas repetidas en los HALF_WINDOW (10) sobres siguientes a tener la mitad de la colección. */
  dupeRateAfterHalf: number;
  /** Cartas cuya rareza ningún slot puede sacar (la expansión no se puede completar). */
  unreachable: number;
}

export interface CompletionSimInput {
  cards: readonly Card[];
  config: PackConfig;
  rarityTier: (rarity: string) => RarityTier;
  trials?: number;
  /** Tope de sobres por simulación. */
  cap?: number;
  seed?: string;
}

/**
 * Simula abrir sobres de una expansión hasta completarla, `trials` veces con RNG
 * con semilla (determinista), y mide cuántos sobres hacen falta en total y por rareza.
 * Una carta cuenta como conseguida en cualquier acabado (normal o reverse), como en la colección.
 */
export function simulateCompletion({
  cards,
  config,
  rarityTier,
  trials = 100,
  cap = 20_000,
  seed = 'completion',
}: CompletionSimInput): CompletionReport {
  const open = createPackOpener(cards, config, rarityTier);
  const index = new Map(cards.map((c, i) => [c.id, i]));
  const tierOfCard = cards.map((c) => rarityTier(c.rarity));
  const tiers = RARITY_TIER_ORDER.filter((t) => tierOfCard.includes(t));
  const tierSize = new Map(tiers.map((t) => [t, tierOfCard.filter((x) => x === t).length]));
  const unreachable = countUnreachable(cards, config);

  const totals: number[] = [];
  const halves: number[] = [];
  const perTier = new Map<RarityTier, number[]>(tiers.map((t) => [t, []]));
  let pulledAfterHalf = 0;
  let dupesAfterHalf = 0;

  for (let trial = 0; trial < trials; trial++) {
    const rng = createRng(`${seed}:${trial}`);
    const owned = new Uint8Array(cards.length);
    const ownedByTier = new Map(tiers.map((t) => [t, 0]));
    const tierDone = new Map<RarityTier, number>();
    let unique = 0;
    let half = 0;
    let packs = 0;

    while (unique < cards.length && packs < cap) {
      packs++;
      for (const p of open(rng)) {
        const i = index.get(p.card.id)!;
        const inWindow = half > 0 && packs <= half + HALF_WINDOW;
        if (inWindow) pulledAfterHalf++;
        if (owned[i]) {
          if (inWindow) dupesAfterHalf++;
          continue;
        }
        owned[i] = 1;
        unique++;
        const t = tierOfCard[i];
        const n = ownedByTier.get(t)! + 1;
        ownedByTier.set(t, n);
        if (n === tierSize.get(t)) tierDone.set(t, packs);
      }
      if (!half && unique * 2 >= cards.length) half = packs;
    }

    totals.push(unique === cards.length ? packs : cap);
    halves.push(half || cap);
    for (const t of tiers) perTier.get(t)!.push(tierDone.get(t) ?? cap);
  }

  const byTier: CompletionReport['byTier'] = {};
  for (const t of tiers) byTier[t] = { ...stats(perTier.get(t)!, cap), cards: tierSize.get(t)! };

  return {
    cards: cards.length,
    trials,
    cap,
    total: stats(totals, cap),
    byTier,
    half: stats(halves, cap),
    dupeRateAfterHalf: pulledAfterHalf ? dupesAfterHalf / pulledAfterHalf : 0,
    unreachable,
  };
}

function stats(values: number[], cap: number): PacksStats {
  const sorted = [...values].sort((a, b) => a - b);
  const pct = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  return {
    mean: sorted.reduce((s, v) => s + v, 0) / sorted.length,
    p50: pct(0.5),
    p90: pct(0.9),
    capped: sorted.filter((v) => v >= cap).length,
  };
}

/** Cartas que ningún slot puede sacar con esta config. */
export function countUnreachable(cards: readonly Card[], config: PackConfig): number {
  const byRarity = groupByRarity(cards);
  const reachable = new Set<string>();
  for (const slot of config.slots) {
    const weights = effectiveWeights(slot, byRarity);
    if (weights.length === 0) return 0; // ese slot saca cualquier carta
    for (const [rarity] of weights) reachable.add(rarity);
  }
  return cards.filter((c) => !reachable.has(c.rarity)).length;
}
