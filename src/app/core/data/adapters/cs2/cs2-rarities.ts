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
  // Valorant (cajas como las de CS2): ediciones de la tienda con los colores de las cajas.
  'Pase de batalla': 'milspec',
  Selecta: 'milspec',
  'De lujo': 'restricted',
  'Prémium': 'classified',
  Exclusiva: 'covert',
  Ultra: 'covert',
  '★ Cuerpo a cuerpo': 'rare-special',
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

/** Juegos que se abren como cajas de armas (ruleta de 1 objeto, armas en la rejilla, resumen de cajas). */
export const ROULETTE_GAMES: readonly string[] = ['cs2', 'valorant'];
export const isRouletteGame = (gameId: string | null | undefined): boolean => !!gameId && ROULETTE_GAMES.includes(gameId);

/** Orden de mejor a peor de las rarezas de la caja de cada juego. */
export function caseRarityOrder(gameId: string): readonly string[] {
  return gameId === 'valorant' ? ['★ Cuerpo a cuerpo', 'Ultra', 'Exclusiva', 'Prémium', 'De lujo', 'Selecta', 'Pase de batalla'] : CS2_RARITY_ORDER;
}

/** Rarezas de relleno de la tira de la ruleta y su % (las de la caja). */
export function caseFill(gameId: string): readonly [string, number][] {
  return gameId === 'valorant'
    ? [['★ Cuerpo a cuerpo', 0.26], ['Ultra', 0.14], ['Exclusiva', 0.5], ['Prémium', 3.2], ['De lujo', 15.98], ['Selecta', 79.92]]
    : [['Excepcional', 0.26], ['Encubierto', 0.64], ['Clasificado', 3.2], ['Restringido', 15.98], ['Grado militar', 79.92]];
}

/** La rareza más alta de la caja (★: cuchillos y guantes en CS2, cuerpo a cuerpo en Valorant): se celebra aparte. */
export const isTopCaseRarity = (rarity: string): boolean => rarity === 'Excepcional' || rarity === '★ Cuerpo a cuerpo';
