import { RarityTier } from '../../../models';

/** Rarezas de Runeterra (ya en español) → nivel visual. */
export const RUNETERRA_RARITY_TIERS: Record<string, RarityTier> = {
  Común: 'common',
  Rara: 'uncommon',
  Épica: 'rare',
  Campeón: 'ultra',
  'Campeón de nivel 2': 'special',
};
