import { RarityTier } from '../../../models';

/** Rarezas de WWE (las genera scripts/build-wwe.ts) → nivel visual. "Refractor" es el holo inverso. */
const WWE_RARITY_TIERS: Record<string, RarityTier> = {
  Base: 'common',
  Uncommon: 'uncommon',
  Legend: 'rare',
  Rare: 'rare',
  Insert: 'ultra',
  Variation: 'special',
  'Iconic Imprints': 'ultra',
  'Alternate Persona': 'special',
  // Stadium Club 2026: Concentration (más escasa que Main Stage y The Aftermath) y Beam Team (~1 por caja).
  'Rare Insert': 'special',
  'Case Hit': 'hyper',
};

export function wweRarityTier(rarity: string): RarityTier {
  return WWE_RARITY_TIERS[rarity] ?? 'common';
}

export const WWE_RARITY_LABELS_ES: Record<string, string> = {
  Base: 'Base',
  Legend: 'Leyenda',
  Uncommon: 'Poco común',
  Rare: 'Rara',
  Insert: 'Inserto',
  Variation: 'Variante',
  'Iconic Imprints': 'Iconic Imprints',
  'Alternate Persona': 'Alternate Persona',
  'Rare Insert': 'Inserto raro',
  'Case Hit': 'Case hit',
};
