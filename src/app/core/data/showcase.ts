import { GameId } from '../models';
import { wweCardArt } from './adapters/wwe/wwe-card-art';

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
  'one-piece': [
    [
      optcg('OP01-120_p1', 'Shanks (Parallel)', 'Secret Alternate Art'),
      optcg('OP01-120_p2', 'Shanks (Manga)', 'Manga Rare'),
      optcg('OP05-060_p4', 'Monkey.D.Luffy (SPR)', 'Super Parallel'),
    ],
    [
      optcg('OP05-069_p2', 'Trafalgar Law (Manga)', 'Manga Rare'),
      optcg('OP11-058_p1', 'Monkey.D.Luffy (TR)', 'Treasure Rare'),
      optcg('OP06-022_p2', 'Yamato (SPR)', 'Super Parallel'),
    ],
    [
      optcg('OP03-001_p1', 'Portgas.D.Ace (Alternate Art)', 'Leader Alternate Art'),
      optcg('OP08-052_p2', 'Portgas.D.Ace (TR)', 'Treasure Rare'),
      optcg('OP07-051_p2', 'Boa Hancock (Manga)', 'Manga Rare'),
    ],
  ],
  // WWE sin imágenes con permiso: diseño propio (las fotos subidas por el admin no se usan aquí).
  wwe: [
    [
      wwe('wwe-chrome-2026-218', 'Roman Leakee', 'Alternate Persona', '218', 'SmackDown'),
      wwe('wwe-chrome-2026-1', 'The Rock', 'Legend', '1', 'Legend'),
      wwe('wwe-chrome-2026-249', 'CM Punk', 'Iconic Imprints', '249', 'Raw'),
    ],
    [
      wwe('wwe-chrome-2026-203', '"Mean" Mark Callous', 'Alternate Persona', '203', 'Legend'),
      wwe('wwe-chrome-2026-7', '"Stone Cold" Steve Austin', 'Legend', '7', 'Legend'),
      wwe('wwe-chrome-2026-289', 'Charlotte Flair', 'Iconic Imprints', '289', 'SmackDown'),
    ],
  ],
};

function wwe(id: string, name: string, rarity: string, number: string, supertype: string): ShowcaseCard {
  const url = wweCardArt({ name, rarity, number, supertype });
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function optcg(id: string, name: string, rarity: string): ShowcaseCard {
  const url = `https://optcgapi.com/media/static/Card_Images/${id}.jpg`;
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function tcgdex(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const base = `https://assets.tcgdex.net/en/${path}`;
  return { id, name, rarity, imageSmall: `${base}/low.webp`, imageLarge: `${base}/high.webp` };
}
