import { RarityTier } from '../../../models';

/** Rarezas canónicas de One Piece (las genera scripts/ingest/sources/one-piece.source.ts) → nivel visual. */
const ONE_PIECE_RARITY_TIERS: Record<string, RarityTier> = {
  Common: 'common',
  Uncommon: 'uncommon',
  Rare: 'rare',
  Promo: 'rare',
  Leader: 'holo',
  'Foil Variant': 'holo',
  'Super Rare': 'ultra',
  'Alternate Art': 'illustration',
  'Leader Alternate Art': 'illustration',
  'Secret Rare': 'special',
  'Special Card': 'special',
  'Secret Alternate Art': 'hyper',
  'Super Parallel': 'hyper',
  'Manga Rare': 'hyper',
  'Treasure Rare': 'hyper',
};

export function onePieceRarityTier(rarity: string): RarityTier {
  return ONE_PIECE_RARITY_TIERS[rarity] ?? 'common';
}

export const ONE_PIECE_RARITY_LABELS_ES: Record<string, string> = {
  Leader: 'Líder',
  'Foil Variant': 'Variante foil',
  'Super Rare': 'Súper rara',
  'Alternate Art': 'Arte alternativo',
  'Leader Alternate Art': 'Líder arte alternativo',
  'Secret Rare': 'Secreta',
  'Special Card': 'Especial (SP)',
  'Secret Alternate Art': 'Secreta arte alternativo',
  'Super Parallel': 'Súper paralela',
  'Manga Rare': 'Rara manga',
  'Treasure Rare': 'Tesoro',
};
