import { RarityTier } from '../../../models';

/** Ediciones de película (scripts/ingest-cine.ts, ya en español) → nivel visual. */
export const CINE_RARITY_TIERS: Record<string, RarityTier> = {
  'Blu-ray': 'common',
  'Edición especial': 'uncommon',
  '4K Ultra HD': 'rare',
  'Arte completo': 'ultra',
  Steelbook: 'special',
  'Edición coleccionista': 'hyper',
};
