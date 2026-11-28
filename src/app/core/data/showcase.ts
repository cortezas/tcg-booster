import { GameId } from '../models';

/** Carta de escaparate (portada de un juego). Datos mínimos para no cargar expansiones enteras. */
export interface ShowcaseCard {
  id: string;
  name: string;
  rarity: string;
  imageSmall: string;
  imageLarge: string;
}

/**
 * Cartas espectaculares por juego para la portada cuando el usuario aún no tiene cartas.
 * Tríos en orden [izquierda, centro, derecha]: la del centro es la protagonista.
 * Un juego sin entrada aquí (p. ej. aún sin datos) muestra el candado de "Próximamente".
 */
export const SHOWCASE: Partial<Record<GameId, readonly (readonly ShowcaseCard[])[]>> = {
  pokemon: [
    [
      tcgdex('base1-4', 'Charizard', 'Rare Holo', 'base/base1/4'),
      tcgdex('sv03.5-199', 'Charizard ex', 'Special Illustration Rare', 'sv/sv03.5/199'),
      tcgdex('sv03.5-205', 'Mew ex', 'Hyper Rare', 'sv/sv03.5/205'),
    ],
    [
      tcgdex('neo1-9', 'Lugia', 'Rare Holo', 'neo/neo1/9'),
      tcgdex('sv08.5-161', 'Umbreon ex', 'Special Illustration Rare', 'sv/sv08.5/161'),
      tcgdex('me01-187', 'Mega Gardevoir ex', 'Mega Hyper Rare', 'me/me01/187'),
    ],
    [
      tcgdex('base1-15', 'Venusaur', 'Rare Holo', 'base/base1/15'),
      tcgdex('swsh7-215', 'Umbreon VMAX', 'Rare Secret', 'swsh/swsh7/215'),
      tcgdex('me01-188', 'Mega Lucario ex', 'Mega Hyper Rare', 'me/me01/188'),
    ],
  ],
};

function tcgdex(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const base = `https://assets.tcgdex.net/en/${path}`;
  return { id, name, rarity, imageSmall: `${base}/low.webp`, imageLarge: `${base}/high.webp` };
}
