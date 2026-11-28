import { RarityTier } from '../../../models';

/** Rarezas de Magic (las genera scripts/ingest-magic.ts) → nivel visual. "Variant" = sin borde, showcase… */
const MAGIC_RARITY_TIERS: Record<string, RarityTier> = {
  'Basic Land': 'common',
  Common: 'common',
  Uncommon: 'uncommon',
  Rare: 'rare',
  Mythic: 'ultra',
  'Common Variant': 'holo',
  'Uncommon Variant': 'holo',
  'Rare Variant': 'illustration',
  'Mythic Variant': 'special',
  Special: 'hyper',
};

export function magicRarityTier(rarity: string): RarityTier {
  return MAGIC_RARITY_TIERS[rarity] ?? 'common';
}

export const MAGIC_RARITY_LABELS_ES: Record<string, string> = {
  'Basic Land': 'Tierra básica',
  Mythic: 'Mítica',
  'Common Variant': 'Común (variante)',
  'Uncommon Variant': 'Infrecuente (variante)',
  'Rare Variant': 'Rara (variante)',
  'Mythic Variant': 'Mítica (variante)',
  Special: 'Especial',
};
