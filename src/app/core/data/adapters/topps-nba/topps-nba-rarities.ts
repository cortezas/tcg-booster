import { RarityTier } from '../../../models';

/** Rarezas de Topps Chrome NBA (las genera scripts/build-topps-nba.ts) → nivel visual. "Refractor" es el holo inverso. */
const TOPPS_NBA_RARITY_TIERS: Record<string, RarityTier> = {
  Base: 'common',
  Rookie: 'uncommon',
  Insert: 'rare',
  Variation: 'ultra',
  'Case Hit': 'special',
  Autograph: 'hyper',
};

export function toppsNbaRarityTier(rarity: string): RarityTier {
  return TOPPS_NBA_RARITY_TIERS[rarity] ?? 'common';
}

export const TOPPS_NBA_RARITY_LABELS_ES: Record<string, string> = {
  Base: 'Base',
  Rookie: 'Rookie',
  Insert: 'Insert',
  Variation: 'Variación',
  'Case Hit': 'Case Hit',
  Autograph: 'Autógrafo',
};
