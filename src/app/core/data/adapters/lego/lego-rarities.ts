import { RarityTier } from '../../../models';

/** Bolsas de LEGO (`scripts/generate-bloques.ts`): la rareza va por tamaño del set. */
export const LEGO_RARITY_TIERS: Record<string, RarityTier> = {
  Común: 'common',
  'Poco común': 'uncommon',
  Rara: 'rare',
  Holo: 'holo',
  'Ultra rara': 'ultra',
  /** Sets de más de 1.000 piezas. */
  Mítica: 'hyper',
};
