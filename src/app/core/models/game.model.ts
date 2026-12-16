import type { AutoGameId } from '../data/adapters/auto/auto-games.generated';

/** Identificadores de juego soportados. Añade aquí nuevos juegos (los automáticos salen de ingest-auto.ts). */
export type GameId =
  | AutoGameId
  | 'pokemon' | 'one-piece' | 'magic' | 'yugioh' | 'riftbound' | 'star-wars-unlimited' | 'lorcana' | 'gundam' | 'digimon' | 'wwe' | 'football' | 'nba' | 'topps-nba' | 'lol' | 'dragon-ball-fw' | 'comics' | 'anime' | 'cs2' | 'vinilos' | 'videojuegos' | 'lego' | 'cine' | 'hearthstone' | 'fortnite' | 'valorant' | 'marvel-snap' | 'runeterra';

export interface Game {
  id: GameId;
  name: string;
  /** false = aún sin datos (se muestra como "Próximamente"). */
  enabled: boolean;
  /** Solo lo ve el admin (juego en pruebas, p. ej. WWE). */
  adminOnly?: boolean;
  /** Juego de la ingesta automática (va en "Más juegos" en la portada). */
  auto?: boolean;
  accentColor: string;
  emoji: string;
}
