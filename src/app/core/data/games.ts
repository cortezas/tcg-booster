import { Game } from '../models';
import { AUTO_GAMES } from './adapters/auto/auto-games.generated';

export const GAMES: readonly Game[] = [
  { id: 'pokemon', name: 'Pokémon TCG', enabled: true, accentColor: '#ff8a5b', emoji: '⚡' },
  { id: 'one-piece', name: 'One Piece Card Game', enabled: true, accentColor: '#e8423f', emoji: '🏴‍☠️' },
  { id: 'magic', name: 'Magic: The Gathering', enabled: true, accentColor: '#c8a24a', emoji: '🪄' },
  { id: 'yugioh', name: 'Yu-Gi-Oh!', enabled: true, accentColor: '#a0742a', emoji: '🃏' },
  { id: 'riftbound', name: 'Riftbound: League of Legends', enabled: true, accentColor: '#c89b3c', emoji: '⚔️' },
  { id: 'star-wars-unlimited', name: "Star Wars: Unlimited", enabled: true, accentColor: '#e8c547', emoji: '⭐' },
  { id: 'lorcana', name: "Disney Lorcana", enabled: true, accentColor: '#7c6cf2', emoji: '✨' },
  { id: 'gundam', name: "Gundam Card Game", enabled: true, accentColor: '#e04848', emoji: '🤖' },
  { id: 'lol', name: 'League of Legends · Skins', enabled: true, accentColor: '#c89b3c', emoji: '⚔️' },
  { id: 'digimon', name: 'Digimon Card Game', enabled: true, accentColor: '#3b82f6', emoji: '🦖' },
  { id: 'dragon-ball-fw', name: 'Dragon Ball Fusion World', enabled: true, accentColor: '#ff8a1f', emoji: '🐉' },
  // WWE es pública desde la v2, pero solo con Stadium Club 2026 y sus cartas con foto (`WWE_PUBLIC_EXPANSIONS`).
  // Cómics y Anime también son públicos desde la v2 (04-12-2026).
  // En pruebas: solo el admin (adminOnly + gameGuard). Fútbol y NBA eran de pruebas y se ocultan en la v2 (04-12-2026):
  // las cartas que ya tenga cada uno siguen en su colección, pero no se ven hasta que vuelvan a abrirse para todos.
  { id: 'football', name: 'Fútbol · Ligas de Europa', enabled: true, adminOnly: true, accentColor: '#1f9d55', emoji: '⚽' },
  { id: 'nba', name: 'NBA', enabled: true, adminOnly: true, accentColor: '#c9082a', emoji: '🏀' },
  { id: 'wwe', name: 'WWE', enabled: true, accentColor: '#d4202a', emoji: '🤼' },
  { id: 'topps-nba', name: 'NBA · Topps Chrome', enabled: true, adminOnly: true, accentColor: '#1d428a', emoji: '🏀' },
  { id: 'comics', name: 'Cómics · Marvel y DC', enabled: true, accentColor: '#e23636', emoji: '💥' },
  { id: 'anime', name: 'Anime', enabled: true, accentColor: '#ff4f8b', emoji: '🌸' },
  // Versión 3 (presentación del 10-12-2026): CS2, Vinilos, Videojuegos, LEGO y Cine, abiertos a todos.
  // Cajas de armas (CS2), 06-12-2026.
  { id: 'cs2', name: 'Counter-Strike 2', enabled: true, accentColor: '#ff9f43', emoji: '🔫' },
  // Vinilos (06-12-2026).
  { id: 'vinilos', name: 'Vinilos', enabled: true, accentColor: '#e0b354', emoji: '💿' },
  // Videojuegos (06-12-2026). Arte oficial de Steam.
  { id: 'videojuegos', name: 'Videojuegos', enabled: true, accentColor: '#7c5cff', emoji: '🎮' },
  // LEGO: sets en 3D que se montan al juntar sus bolsas (08-12-2026). Modelos de LDraw.org.
  { id: 'lego', name: 'LEGO', enabled: true, accentColor: '#e8c15a', emoji: '🧱' },
  // Cine: películas en caja de Blu-ray 3D (09-12-2026). Datos de Wikidata y pósters de Wikipedia.
  { id: 'cine', name: 'Cine', enabled: true, accentColor: '#3d8bff', emoji: '🎬' },
  // Hearthstone y Fortnite (16-12-2026): datos abiertos de HearthstoneJSON y Fortnite-API.
  { id: 'hearthstone', name: 'Hearthstone', enabled: true, accentColor: '#f2b33d', emoji: '🍺' },
  { id: 'fortnite', name: 'Fortnite · Trajes', enabled: true, accentColor: '#8d5cff', emoji: '🦙' },
  { id: 'valorant', name: 'Valorant · Skins', enabled: true, accentColor: '#ff4655', emoji: '🎯' },
  { id: 'marvel-snap', name: 'Marvel Snap', enabled: true, accentColor: '#f0a830', emoji: '🦸' },
  { id: 'runeterra', name: 'Legends of Runeterra', enabled: true, accentColor: '#c8aa6e', emoji: '🃏' },
  // Juegos de la ingesta automática (scripts/ingest-auto.ts): van en "Más juegos".
  ...AUTO_GAMES.map((g): Game => ({ id: g.id, name: g.name, enabled: true, auto: true, accentColor: g.accent, emoji: '' })),
];

const HIDDEN = new Set<string>(GAMES.filter((g) => g.adminOnly).map((g) => g.id));
/** Juego en pruebas (`adminOnly`) que este usuario no debe ver: ni en "Seguir", ni en la tienda, inventario o mercadillo. */
export function isHiddenGame(gameId: string, isAdmin: boolean): boolean {
  return !isAdmin && HIDDEN.has(gameId);
}
