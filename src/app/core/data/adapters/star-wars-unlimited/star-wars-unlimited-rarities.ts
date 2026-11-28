import { RarityTier } from '../../../models';

/** Rarezas de Star Wars: Unlimited (scripts/ingest-tcgcsv.ts) → nivel visual. */
export const SWU_RARITY_TIERS: Record<string, RarityTier> = {
  "Common": 'common',
  "Uncommon": 'uncommon',
  "Rare": 'rare',
  "Special": 'rare',
  "Legendary": 'ultra',
  "Common Hyperspace": 'holo',
  "Uncommon Hyperspace": 'holo',
  "Rare Hyperspace": 'illustration',
  "Special Hyperspace": 'illustration',
  "Legendary Hyperspace": 'special',
  "Prestige": 'special',
  "Showcase": 'hyper',
  "Serialized": 'hyper',
};

export const SWU_RARITY_LABELS_ES: Record<string, string> = {
  "Legendary": "Legendaria",
  "Special": "Especial",
  "Common Hyperspace": "Común hiperespacio",
  "Uncommon Hyperspace": "Poco común hiperespacio",
  "Rare Hyperspace": "Rara hiperespacio",
  "Special Hyperspace": "Especial hiperespacio",
  "Legendary Hyperspace": "Legendaria hiperespacio",
  "Showcase": "Showcase",
  "Prestige": "Prestigio",
  "Serialized": "Numerada",
};
