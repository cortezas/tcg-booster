import { RarityTier } from '../../../models';

/** Ediciones de vinilo (scripts/ingest-vinyl.ts, ya en español) → nivel visual. */
export const VINILOS_RARITY_TIERS: Record<string, RarityTier> = {
  'Vinilo negro': 'common',
  'Vinilo de color': 'uncommon',
  'Vinilo transparente': 'rare',
  'Con dibujo': 'ultra',
  'Disco de oro': 'special',
  Firmado: 'hyper',
};
