import { CollectionEntry, Expansion, PackOpening, RarityTier } from '../models';

/**
 * Puntos totales para el ranking entre amigos. Se calculan igual para ti y para los demás, con datos que
 * también hay de los amigos (cartas distintas por expansión, rarezas sacadas de sobres, totales de cada
 * expansión), así que el ranking es justo. No se guardan: se recalculan siempre.
 */
export const POINTS = {
  /** Por cada carta distinta. */
  card: 1,
  /** Extra por cada carta distinta sacada de un sobre según su rareza. */
  tier: { rare: 2, holo: 4, ultra: 8, illustration: 15, special: 30, hyper: 50 } as Partial<Record<RarityTier, number>>,
  /** Expansión completa. */
  completed: 250,
  /** Expansión con al menos la mitad de las cartas (no completa). */
  half: 25,
  /** Cada juego en el que tienes alguna carta. */
  game: 50,
} as const;

export interface ExpansionCountLike {
  gameId: string;
  expansionId: string;
  uniqueCards: number;
}

export interface PointsBreakdown {
  total: number;
  cards: number;
  rarity: number;
  completed: number;
  half: number;
  games: number;
  /** Retos semanales reclamados. */
  challenges: number;
  /** Cuántas expansiones completas / a medias y en cuántos juegos. */
  completedCount: number;
  halfCount: number;
  gameCount: number;
  uniqueCards: number;
}

export const expansionKey = (gameId: string, expansionId: string) => `${gameId}/${expansionId}`;

export function totalsOf(expansions: readonly Expansion[]): Map<string, number> {
  return new Map(expansions.map((e) => [expansionKey(e.gameId, e.id), e.totalCards]));
}

export function computePoints(
  counts: readonly ExpansionCountLike[],
  totals: ReadonlyMap<string, number>,
  tierCards: Partial<Record<RarityTier, number>>,
  /** Puntos de retos semanales reclamados. */
  challenges = 0,
): PointsBreakdown {
  let uniqueCards = 0;
  let completedCount = 0;
  let halfCount = 0;
  const games = new Set<string>();
  for (const c of counts) {
    if (c.uniqueCards <= 0) continue;
    uniqueCards += c.uniqueCards;
    games.add(c.gameId);
    const total = totals.get(expansionKey(c.gameId, c.expansionId));
    if (!total) continue;
    if (c.uniqueCards >= total) completedCount++;
    else if (c.uniqueCards * 2 >= total) halfCount++;
  }
  let rarity = 0;
  for (const [tier, n] of Object.entries(tierCards) as [RarityTier, number][]) rarity += (POINTS.tier[tier] ?? 0) * n;
  const b = {
    cards: uniqueCards * POINTS.card,
    rarity,
    completed: completedCount * POINTS.completed,
    half: halfCount * POINTS.half,
    games: games.size * POINTS.game,
    challenges,
  };
  return {
    ...b,
    total: b.cards + b.rarity + b.completed + b.half + b.games + b.challenges,
    completedCount,
    halfCount,
    gameCount: games.size,
    uniqueCards,
  };
}

/** Cartas distintas por expansión a partir de tu colección. */
export function countsFromEntries(entries: readonly CollectionEntry[]): ExpansionCountLike[] {
  const map = new Map<string, ExpansionCountLike>();
  for (const e of entries) {
    if (e.count <= 0) continue;
    const key = expansionKey(e.gameId, e.expansionId);
    const row = map.get(key) ?? { gameId: e.gameId, expansionId: e.expansionId, uniqueCards: 0 };
    row.uniqueCards++;
    map.set(key, row);
  }
  return [...map.values()];
}

/** Cartas distintas sacadas de sobres por rareza (desde rara), igual que social_tier_counts en SQL. */
export function tierCardsFromOpenings(openings: readonly PackOpening[]): Partial<Record<RarityTier, number>> {
  const seen = new Map<RarityTier, Set<string>>();
  for (const o of openings) {
    for (const c of o.cards) {
      if (!(c.tier in POINTS.tier)) continue;
      let set = seen.get(c.tier);
      if (!set) seen.set(c.tier, (set = new Set()));
      set.add(c.cardId);
    }
  }
  return Object.fromEntries([...seen].map(([t, s]) => [t, s.size]));
}
