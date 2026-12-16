import { RarityTier } from '../../../models';

/**
 * Ediciones de Valorant (ya en español) → nivel visual. Se abren como las cajas de CS2: Exclusiva = ultra, Ultra =
 * especial y las armas cuerpo a cuerpo (★, como los cuchillos) = hiper.
 */
export const VALORANT_RARITY_TIERS: Record<string, RarityTier> = {
  'Pase de batalla': 'common',
  Selecta: 'common',
  'De lujo': 'uncommon',
  'Prémium': 'rare',
  Exclusiva: 'ultra',
  Ultra: 'special',
  '★ Cuerpo a cuerpo': 'hyper',
};
