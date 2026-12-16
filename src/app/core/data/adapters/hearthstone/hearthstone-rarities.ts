import { RarityTier } from '../../../models';

/** Rarezas de Hearthstone (scripts/ingest-hearthstone.ts, ya en español) → nivel visual. */
export const HEARTHSTONE_RARITY_TIERS: Record<string, RarityTier> = {
  Común: 'common',
  Rara: 'uncommon',
  Épica: 'rare',
  Legendaria: 'ultra',
};
