import { RarityTier } from '../../../models';

/** Rarezas de Riftbound (scripts/ingest-riftbound.ts) → nivel visual. */
const RIFTBOUND_RARITY_TIERS: Record<string, RarityTier> = {
  Rune: 'common',
  Common: 'common',
  Uncommon: 'uncommon',
  Rare: 'rare',
  Epic: 'ultra',
  'Alternate Art': 'illustration',
  Overnumbered: 'special',
  Signature: 'hyper',
};

export function riftboundRarityTier(rarity: string): RarityTier {
  return RIFTBOUND_RARITY_TIERS[rarity] ?? 'common';
}

export const RIFTBOUND_RARITY_LABELS_ES: Record<string, string> = {
  Rune: 'Runa',
  Epic: 'Épica',
  'Alternate Art': 'Arte alternativo',
  Overnumbered: 'Sobrenumerada',
  Signature: 'Firmada',
};
