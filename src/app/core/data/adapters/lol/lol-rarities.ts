import { RarityTier } from '../../../models';

/** Rarezas de las skins de LoL (scripts/ingest-lol.ts, ya en español) → nivel visual. */
export const LOL_RARITY_TIERS: Record<string, RarityTier> = {
  Clásica: 'common',
  Normal: 'uncommon',
  Épica: 'rare',
  Legendaria: 'ultra',
  Mítica: 'special',
  Definitiva: 'hyper',
  Trascendente: 'hyper',
  Exaltada: 'hyper',
};
