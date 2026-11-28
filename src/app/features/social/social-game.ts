import { GAMES } from '../../core/data/games';
import { GameId } from '../../core/models';

/** Juegos que cuentan para los puntos (todos los activos salvo los de pruebas). */
export const POINT_GAMES = GAMES.filter((g) => g.enabled && !g.adminOnly);
/** Juegos del selector de ranking y perfiles (los principales). El elegido se recuerda en el dispositivo. */
export const SOCIAL_GAMES = POINT_GAMES.filter((g) => !g.auto);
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
