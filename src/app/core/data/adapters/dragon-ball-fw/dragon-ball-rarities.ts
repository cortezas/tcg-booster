import { RarityTier } from '../../../models';

/** Rarezas de Fusion World (scripts/ingest-dragon-ball.ts) → nivel visual. */
const DB_RARITY_TIERS: Record<string, RarityTier> = {
  C: 'common',
  UC: 'uncommon',
  R: 'rare',
  L: 'holo',
  SR: 'ultra',
  'C Alternate Art': 'holo',
  'UC Alternate Art': 'holo',
  'R Alternate Art': 'illustration',
  'L Alternate Art': 'illustration',
  'SR Alternate Art': 'illustration',
  SCR: 'special',
  'SCR Alternate Art': 'hyper',
  'Super Alternate Art': 'hyper',
};

export function dragonBallRarityTier(rarity: string): RarityTier {
  return DB_RARITY_TIERS[rarity] ?? 'common';
}

export const DRAGON_BALL_RARITY_LABELS_ES: Record<string, string> = {
  C: 'Común',
  UC: 'Infrecuente',
  R: 'Rara',
  L: 'Líder',
  SR: 'Súper rara',
  SCR: 'Secreta',
  'C Alternate Art': 'Común arte alternativo',
  'UC Alternate Art': 'Infrecuente arte alternativo',
  'R Alternate Art': 'Rara arte alternativo',
  'L Alternate Art': 'Líder arte alternativo',
  'SR Alternate Art': 'Súper rara arte alternativo',
  'SCR Alternate Art': 'Secreta arte alternativo',
  'Super Alternate Art': 'Súper arte alternativo',
};
