import { RarityTier } from '../../../models';

/** Ediciones de videojuego (scripts/ingest-videojuegos.ts, ya en español) → nivel visual. */
export const VIDEOJUEGOS_RARITY_TIERS: Record<string, RarityTier> = {
  'Edición estándar': 'common',
  'Edición reserva': 'uncommon',
  'Edición Deluxe': 'rare',
  'Arte completo': 'ultra',
  Steelbook: 'special',
  'Edición coleccionista': 'hyper',
};
