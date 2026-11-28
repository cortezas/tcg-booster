import { RarityTier } from '../../../models';

/** Rarezas de Disney Lorcana (scripts/ingest-tcgcsv.ts) → nivel visual. */
export const LORCANA_RARITY_TIERS: Record<string, RarityTier> = {
  "Common": 'common',
  "Uncommon": 'uncommon',
  "Rare": 'rare',
  "Super Rare": 'holo',
  "Legendary": 'ultra',
  "Epic": 'illustration',
  "Enchanted": 'special',
  "Iconic": 'hyper',
};

export const LORCANA_RARITY_LABELS_ES: Record<string, string> = {
  "Super Rare": "Súper rara",
  "Legendary": "Legendaria",
  "Epic": "Épica",
  "Enchanted": "Encantada",
  "Iconic": "Icónica",
};
