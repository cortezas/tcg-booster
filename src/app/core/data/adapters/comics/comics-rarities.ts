import { RarityTier } from '../../../models';

/** Rarezas de los cómics (scripts/ingest-comics.ts, ya en español) → nivel visual. */
export const COMICS_RARITY_TIERS: Record<string, RarityTier> = {
  Número: 'common',
  'Primeros números': 'uncommon',
  Aniversario: 'rare',
  Centenario: 'holo',
  'Primer número': 'holo',
  'Primera aparición': 'ultra',
  Debut: 'illustration',
  'Debut estelar': 'special',
  'Número 1': 'hyper',
  'Debut legendario': 'hyper',
};
