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

export type Cs2RarityKey = 'milspec' | 'restricted' | 'classified' | 'covert' | 'rare-special';

/** Rareza → clave de color (`data-cs` en `styles.scss`). */
export const CS2_RARITY_KEYS: Record<string, Cs2RarityKey> = {
  'Grado militar': 'milspec',
  Restringido: 'restricted',
  Clasificado: 'classified',
  Encubierto: 'covert',
  Excepcional: 'rare-special',
};

export function cs2RarityKey(rarity: string): Cs2RarityKey {
  return CS2_RARITY_KEYS[rarity] ?? 'milspec';
}

/** Nombre visible de la rareza («★ Excepcional»). */
export function cs2RarityLabel(rarity: string): string {
  return rarity === 'Excepcional' ? '★ Excepcional' : rarity;
}

/** Orden de mejor a peor (contenido de la caja, probabilidades). */
export const CS2_RARITY_ORDER: readonly string[] = ['Excepcional', 'Encubierto', 'Clasificado', 'Restringido', 'Grado militar'];
