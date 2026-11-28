/** Identificadores de juego soportados. Añade aquí nuevos juegos. */
export type GameId = 'pokemon' | 'one-piece' | 'magic' | 'yugioh' | 'riftbound' | 'star-wars-unlimited' | 'lorcana' | 'gundam' | 'digimon' | 'wwe' | 'dragon-ball-fw';

export interface Game {
  id: GameId;
  name: string;
  /** false = aún sin datos (se muestra como "Próximamente"). */
  enabled: boolean;
  /** Solo lo ve el admin (juego en pruebas, p. ej. WWE). */
  adminOnly?: boolean;
  accentColor: string;
  emoji: string;
}
