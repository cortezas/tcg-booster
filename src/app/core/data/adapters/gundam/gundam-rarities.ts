import { RarityTier } from '../../../models';

/** Rarezas de Gundam Card Game (scripts/ingest-tcgcsv.ts) → nivel visual. */
export const GUNDAM_RARITY_TIERS: Record<string, RarityTier> = {
  "Common": 'common',
  "Uncommon": 'uncommon',
  "Rare": 'rare',
  "Legend Rare": 'ultra',
  "C+": 'holo',
  "U+": 'holo',
  "R+": 'illustration',
  "LR+": 'special',
  "C++": 'hyper',
  "LR++": 'hyper',
};

export const GUNDAM_RARITY_LABELS_ES: Record<string, string> = {
  "Legend Rare": "Rara legendaria",
  "C+": "Común paralela",
  "U+": "Poco común paralela",
  "R+": "Rara paralela",
  "LR+": "Rara legendaria paralela",
  "C++": "Común especial",
  "LR++": "Rara legendaria especial",
};
