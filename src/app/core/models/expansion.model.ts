import { GameId } from './game.model';

export interface Expansion {
  id: string;
  gameId: GameId;
  name: string;
  series: string;
  /**
   * Era usada para resolver el PackConfig (WOTC, EX, DP, BW, XY, SM, SWSH, SV, MEG...).
   * La calcula el ingest a partir de `series`. Si falta se usa el fallback genérico.
   */
  era?: string;
  /** Formato ISO yyyy-mm-dd */
  releaseDate: string;
  logoUrl: string;
  symbolUrl: string;
  /** Número total de cartas (incluye secretas). */
  totalCards: number;
  /** Número impreso en las cartas (p. ej. 165 en "1/165"). */
  printedTotal?: number;
}
