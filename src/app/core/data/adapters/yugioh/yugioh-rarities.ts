import { RarityTier } from '../../../models';

/** Rarezas de Yu-Gi-Oh! (scripts/ingest-yugioh.ts) → nivel visual. */
const YUGIOH_RARITY_TIERS: Record<string, RarityTier> = {
  Common: 'common',
  Rare: 'uncommon',
  'Super Rare': 'rare',
  'Ultra Rare': 'ultra',
  'Secret Rare': 'illustration',
  "Collector's Rare": 'illustration',
  'Ultimate Rare': 'illustration',
  'Quarter Century Secret Rare': 'special',
  'Prismatic Ultimate Rare': 'special',
  'Starlight Rare': 'hyper',
  'Platinum Secret Rare': 'hyper',
  'Ghost Rare': 'hyper',
};

export function yugiohRarityTier(rarity: string): RarityTier {
  return YUGIOH_RARITY_TIERS[rarity] ?? 'common';
}

export const YUGIOH_RARITY_LABELS_ES: Record<string, string> = {
  'Ultra Rare': 'Ultra rara',
  'Secret Rare': 'Secreta',
  "Collector's Rare": 'Rara de coleccionista',
  'Ultimate Rare': 'Ultimate',
  'Quarter Century Secret Rare': 'Secreta 25.º aniversario',
  'Prismatic Ultimate Rare': 'Ultimate prismática',
  'Starlight Rare': 'Starlight',
  'Platinum Secret Rare': 'Secreta platino',
  'Ghost Rare': 'Fantasma',
};
