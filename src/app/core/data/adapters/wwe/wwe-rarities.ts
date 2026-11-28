import { RarityTier } from '../../../models';

/** Rarezas de WWE (las genera scripts/build-wwe.ts) → nivel visual. "Refractor" es el holo inverso. */
const WWE_RARITY_TIERS: Record<string, RarityTier> = {
  Base: 'common',
  Legend: 'rare',
  'Iconic Imprints': 'ultra',
  'Alternate Persona': 'special',
};

export function wweRarityTier(rarity: string): RarityTier {
  return WWE_RARITY_TIERS[rarity] ?? 'common';
}

export const WWE_RARITY_LABELS_ES: Record<string, string> = {
  Base: 'Base',
  Legend: 'Leyenda',
  'Iconic Imprints': 'Iconic Imprints',
  'Alternate Persona': 'Alternate Persona',
};
