/** Identificadores de juego soportados. Añade aquí nuevos juegos. */
export type GameId = 'pokemon' | 'one-piece' | 'dragon-ball-fw';

export interface Game {
  id: GameId;
  name: string;
  /** false = aún sin datos (se muestra como "Próximamente"). */
  enabled: boolean;
  accentColor: string;
  emoji: string;
}
