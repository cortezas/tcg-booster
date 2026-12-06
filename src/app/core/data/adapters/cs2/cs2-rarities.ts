import { RarityTier } from '../../../models';

/**
 * Rarezas de las cajas de armas (scripts/ingest-cs2.ts, ya en español) → nivel visual. Mismos colores que propone el
 * diseño (`docs/diseno-cajas`): Grado militar = Rara, Restringido = Holo, Clasificado = Ultra, Encubierto = Especial y
 * ★ Excepcional (cuchillos y guantes) = Hiper.
 */
export const CS2_RARITY_TIERS: Record<string, RarityTier> = {
  'Grado militar': 'rare',
  Restringido: 'holo',
  Clasificado: 'ultra',
  Encubierto: 'special',
  Excepcional: 'hyper',
};
