import { GAMES } from '../../core/data/games';
import { GameId } from '../../core/models';

/** Juegos que cuentan para los puntos (todos los activos salvo los de pruebas). */
export const POINT_GAMES = GAMES.filter((g) => g.enabled && !g.adminOnly);
/** Juegos del selector de ranking, perfiles y duelos: todos los que cuentan (también «Más juegos»). El elegido se recuerda. */
export const SOCIAL_GAMES = POINT_GAMES;
/** Juegos que se pueden cambiar con un amigo: los de arriba salvo LEGO (las bolsas son para montar tus sets). */
export const NOT_TRADEABLE: ReadonlySet<string> = new Set(['lego']);
export const TRADE_GAMES = SOCIAL_GAMES.filter((g) => !NOT_TRADEABLE.has(g.id));
const KEY = 'tb-social-game';

export function storedSocialGame(): GameId {
  try {
    const v = localStorage.getItem(KEY);
    if (SOCIAL_GAMES.some((g) => g.id === v)) return v as GameId;
  } catch {
    /* sin almacenamiento */
  }
  return 'pokemon';
}

export function storeSocialGame(id: GameId): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* sin almacenamiento */
  }
}
