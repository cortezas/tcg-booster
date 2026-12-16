import { Card, PackConfig, PackOpening, RarityTier, tierScore } from '../models';
import { slotProbabilities } from './pack-opener';
import { createRng } from './rng';

/** Desde qué nivel cuenta como "hit" (ultra o mejor). */
export const HIT_SCORE = tierScore('ultra');
/**
 * Regla del ×2 de cada juego: se tira otra vez si no sale `minTier` o mejor (por defecto, ultra). Cajas de CS2 (un solo
 * objeto, diseño de `docs/diseno-cajas`): si sale Grado militar (rara) se tira otra vez → Restringido o mejor. Las de
 * Valorant, igual: si sale Selecta o de pase (común), otra vez.
 * `exclusive`: un objeto por sobre (las rarezas se excluyen), para calcular bien las probabilidades del ×2.
 */
export function boostRule(gameId: string): { minTier: RarityTier; exclusive: boolean } {
  if (gameId === 'cs2') return { minTier: 'holo', exclusive: true };
  if (gameId === 'valorant') return { minTier: 'uncommon', exclusive: true };
  return { minTier: 'ultra', exclusive: false };
}

/** Sobres seguidos sin hit tras los que el siguiente trae uno seguro (pity). */
export const PITY_LIMIT = 30;
/** Hits mínimos en una caja de 36 sobres. */
export const BOX_SIZE = 36;
export const BOX_MIN_HITS = 4;
/** Probabilidad de que una carta ultra o mejor salga numerada (/10). */
export const SERIAL_CHANCE = 1 / 40;
export const SERIAL_OF = 10;

/**
 * Probabilidad de que un sobre normal (sin sobre dios) de esta expansión traiga al menos un hit, con `TIER_RATE_SCALE`.
 * Pokémon ~0,3; Anime y Cómics ~0,005 (sus hits son rarísimos a propósito).
 */
export function packHitChance(config: PackConfig, cards: readonly Card[], tierOf: (rarity: string) => RarityTier): number {
  let miss = 1;
  for (const slot of config.slots) {
    const probs = slotProbabilities(slot, cards, tierOf);
    const p = Object.entries(probs).reduce((s, [r, x]) => (isHit(tierOf(r)) ? s + x : s), 0);
    miss *= Math.pow(1 - p, slot.count);
  }
  return 1 - miss;
}

/**
 * El hit garantizado (pity) solo vale donde los hits salen solos (≥2 de media cada PITY_LIMIT sobres). En Anime/Cómics
 * (≈1 hit cada 200+ sobres) el pity daba un hit cada 30: especiales, híper y sobres dios a montones (05-12-2026).
 */
export function pityApplies(hitChance: number): boolean {
  return hitChance * PITY_LIMIT >= 2;
}

/** Hits asegurados en una caja: BOX_MIN_HITS, pero nunca más de la mitad de los que salen de media en 36 sobres. */
export function boxMinHits(hitChance: number): number {
  return Math.min(BOX_MIN_HITS, Math.floor((BOX_SIZE * hitChance) / 2));
}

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
  // 100.000 intentos: en Studio Ghibli un hit sale 1 vez cada ~7.700 sobres y con 4.000 el Sobre con Hit (870.000 de
  // polvo) se quedaba sin hit 2 de cada 3 veces (05-12-2026). Cada intento es un sobre de 6-15 cartas: milisegundos.
  for (let i = 1; i <= 100_000; i++) {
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
