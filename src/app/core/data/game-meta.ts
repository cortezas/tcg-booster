import { Game } from '../models';

/** Categorías de la portada ("Todos los juegos"). */
export const GAME_CATEGORIES = ['TCG', 'Deportes', 'Videojuegos', 'Lucha', 'Cómics', 'Anime', 'Música', 'Cine', 'Juguetes'] as const;
export type GameCategory = (typeof GAME_CATEGORIES)[number];

const CATEGORY: Partial<Record<string, GameCategory>> = {
  football: 'Deportes',
  nba: 'Deportes',
  'topps-nba': 'Deportes',
  wwe: 'Lucha',
  comics: 'Cómics',
  anime: 'Anime',
  vinilos: 'Música',
  videojuegos: 'Videojuegos',
  lego: 'Juguetes',
  cine: 'Cine',
  lol: 'Videojuegos',
  riftbound: 'Videojuegos',
  cs2: 'Videojuegos',
  hearthstone: 'Videojuegos',
  fortnite: 'Videojuegos',
  valorant: 'Videojuegos',
  'marvel-snap': 'Videojuegos',
  runeterra: 'Videojuegos',
};

const ABBR: Partial<Record<string, string>> = {
  pokemon: 'PK',
  'one-piece': 'OP',
  magic: 'MTG',
  yugioh: 'YGO',
  riftbound: 'RB',
  'star-wars-unlimited': 'SWU',
  lorcana: 'LOR',
  gundam: 'GD',
  football: 'FUT',
  nba: 'NBA',
  lol: 'LoL',
  digimon: 'DGM',
  'dragon-ball-fw': 'DBF',
  wwe: 'WWE',
  'topps-nba': 'TPS',
  comics: 'CMX',
  anime: 'ANI',
  cs2: 'CS2',
  vinilos: 'VIN',
  videojuegos: 'VG',
  lego: 'LEGO',
  cine: 'CINE',
  hearthstone: 'HS',
  fortnite: 'FN',
  valorant: 'VAL',
  'marvel-snap': 'SNAP',
  runeterra: 'LoR',
};

/** Categoría del juego (por defecto TCG: los automáticos de TCGCSV lo son). */
export function gameCategory(game: Pick<Game, 'id'>): GameCategory {
  return CATEGORY[game.id] ?? 'TCG';
}

/** Abreviatura para las fichas pequeñas (PK, OP, MTG…): la fija o las iniciales del nombre. */
export function gameAbbr(game: Pick<Game, 'id' | 'name'>): string {
  const fixed = ABBR[game.id];
  if (fixed) return fixed;
  const words = game.name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^(the|of|de|la|el|card|game|tcg)$/i.test(w));
  const initials = words.map((w) => w[0]).join('');
  return (initials.length >= 2 ? initials : (words[0] ?? game.name).slice(0, 3)).slice(0, 3).toUpperCase();
}
