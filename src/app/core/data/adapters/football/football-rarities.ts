import { RarityTier } from '../../../models';

/** Rarezas del fútbol (scripts/ingest-football.ts, por fama del jugador) → nivel visual. */
export const FOOTBALL_RARITY_TIERS: Record<string, RarityTier> = {
  Base: 'common',
  Titular: 'uncommon',
  Destacado: 'rare',
  Crack: 'ultra',
  Estrella: 'special',
  Icono: 'hyper',
};
