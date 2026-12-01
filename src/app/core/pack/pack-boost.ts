import { PackOpening, RarityTier, tierScore } from '../models';
import { createRng } from './rng';

/** Desde qué nivel cuenta como "hit" (ultra o mejor). */
export const HIT_SCORE = tierScore('ultra');
/** Sobres seguidos sin hit tras los que el siguiente trae uno seguro (pity). */
export const PITY_LIMIT = 30;
/** Hits mínimos en una caja de 36 sobres. */
export const BOX_SIZE = 36;
export const BOX_MIN_HITS = 4;
/** Probabilidad de que una carta ultra o mejor salga numerada (/10). */
export const SERIAL_CHANCE = 1 / 40;
export const SERIAL_OF = 10;

export function isHit(tier: RarityTier): boolean {
  return tierScore(tier) >= HIT_SCORE;
}

export function hasHit(cards: readonly { tier: RarityTier }[]): boolean {
  return cards.some((c) => isHit(c.tier));
}

/**
 * Sobres seguidos sin hit, contando desde el más reciente (el histórico va del más nuevo al más viejo).
 * Se queda en PITY_LIMIT como mucho.
 */
export function packsSinceHit(openings: readonly Pick<PackOpening, 'cards'>[]): number {
  let n = 0;
  for (const o of openings) {
    if (hasHit(o.cards)) break;
    n++;
    if (n >= PITY_LIMIT) break;
  }
  return n;
}

/**
 * Genera un sobre con modificadores, de forma reproducible a partir de la semilla:
 * - `forceHit`: se prueban semillas derivadas hasta que salga uno con hit (pity, caja).
 * - `boost`: si el primero no trae hit, se da una segunda oportunidad (≈ doble de probabilidad).
 * Devuelve la semilla usada y el sobre.
 */
export function boostedPack<T extends { tier: RarityTier }>(
  seed: string,
  generate: (seed: string) => T[],
  options: { forceHit?: boolean; boost?: boolean; minTier?: RarityTier } = {},
): { seed: string; cards: T[] } {
  // minTier: lo mínimo que tiene que traer (sobre dorado: especial o mejor). Sin él, ultra o mejor.
  const min = options.minTier ? tierScore(options.minTier) : HIT_SCORE;
  const hasHit = (cards: readonly { tier: RarityTier }[]) => cards.some((c) => tierScore(c.tier) >= min);
  const first = generate(seed);
  if (hasHit(first) || (!options.forceHit && !options.boost)) return { seed, cards: first };
  if (!options.forceHit) {
    const second = generate(`${seed}~b`);
    return hasHit(second) ? { seed: `${seed}~b`, cards: second } : { seed, cards: first };
  }
  for (let i = 1; i <= 4000; i++) {
    const s = `${seed}~${i}`;
    const cards = generate(s);
    if (hasHit(cards)) return { seed: s, cards };
  }
  return { seed, cards: first };
}

/** Números de serie (1..10) de las cartas que salen numeradas, por posición. Determinista por semilla. */
export function serialsFor(seed: string, cards: readonly { tier: RarityTier }[]): (number | undefined)[] {
  const rng = createRng(`${seed}#serial`);
  return cards.map((c) => {
    const roll = rng.next();
    const n = 1 + Math.floor(rng.next() * SERIAL_OF);
    return isHit(c.tier) && roll < SERIAL_CHANCE ? n : undefined;
  });
}
