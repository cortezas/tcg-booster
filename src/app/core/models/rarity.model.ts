/**
 * Nivel visual/dramático de una rareza, común a todos los juegos.
 * Cada adaptador traduce sus rarezas a uno de estos niveles.
 */
export type RarityTier =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'holo'
  | 'ultra'
  | 'illustration'
  | 'special'
  | 'hyper';

export const RARITY_TIER_ORDER: readonly RarityTier[] = [
  'common',
  'uncommon',
  'rare',
  'holo',
  'ultra',
  'illustration',
  'special',
  'hyper',
];

/** 0 (común) .. 7 (hyper). Útil para ordenar y decidir el dramatismo del revelado. */
export function tierScore(tier: RarityTier): number {
  return RARITY_TIER_ORDER.indexOf(tier);
}
