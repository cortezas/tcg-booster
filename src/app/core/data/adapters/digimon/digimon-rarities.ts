import { RarityTier } from '../../../models';

/** Rarezas de Digimon (scripts/ingest-digimon.ts) → nivel visual. */
const DIGIMON_RARITY_TIERS: Record<string, RarityTier> = {
  Common: 'common',
  Uncommon: 'uncommon',
  Rare: 'rare',
  'Super Rare': 'ultra',
  'Secret Rare': 'special',
  'Common Alternate Art': 'holo',
  'Uncommon Alternate Art': 'holo',
  'Rare Alternate Art': 'illustration',
  'Super Rare Alternate Art': 'illustration',
  'Secret Rare Alternate Art': 'hyper',
};

export function digimonRarityTier(rarity: string): RarityTier {
  return DIGIMON_RARITY_TIERS[rarity] ?? 'common';
}

export const DIGIMON_RARITY_LABELS_ES: Record<string, string> = {
  'Super Rare': 'Súper rara',
  'Secret Rare': 'Secreta',
  'Common Alternate Art': 'Común arte alternativo',
  'Uncommon Alternate Art': 'Infrecuente arte alternativo',
  'Rare Alternate Art': 'Rara arte alternativo',
  'Super Rare Alternate Art': 'Súper rara arte alternativo',
  'Secret Rare Alternate Art': 'Secreta arte alternativo',
};
