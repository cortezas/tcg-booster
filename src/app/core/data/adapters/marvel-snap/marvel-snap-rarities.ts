import { RarityTier } from '../../../models';

/** Rarezas de Marvel Snap (ya en español) → nivel visual. */
export const MARVEL_SNAP_RARITY_TIERS: Record<string, RarityTier> = {
  Básica: 'common',
  'Variante rara': 'uncommon',
  'Súper rara': 'rare',
  'Variante de pase': 'ultra',
  'Variante de lote': 'ultra',
  'Variante de foco': 'special',
  'Variante definitiva': 'special',
  'Variante de evento': 'hyper',
};
