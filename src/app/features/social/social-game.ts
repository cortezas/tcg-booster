import { GAMES } from '../../core/data/games';
import { GameId } from '../../core/models';

/** Juegos con social (los activos). El elegido se recuerda en el dispositivo (ranking y perfiles). */
export const SOCIAL_GAMES = GAMES.filter((g) => g.enabled && !g.adminOnly);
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
