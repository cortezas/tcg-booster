import { Expansion, Game, GameId } from '../models';
import { dayNumber } from './events';

/**
 * Sobre del día: un sobre extra al día, de un juego y expansión que rotan (los mismos para todos ese día).
 * Cada uno saca cartas distintas (semilla por usuario y día, así no se puede "recargar" para cambiarlo) y hay
 * ranking del día entre amigos con la mejor carta.
 */
export function todayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Juegos que entran en el sorteo del sobre del día (los principales, no los "Más juegos" ni los de pruebas). */
export function dailyGames(games: readonly Game[]): Game[] {
  return games.filter((g) => g.enabled && !g.auto && !g.adminOnly);
}

export function dailyGame(games: readonly Game[], date = new Date()): GameId {
  const list = dailyGames(games);
  return list[dayNumber(date) % list.length].id;
}

/** Expansión del día: una de las 12 más recientes del juego. */
export function dailyExpansion(expansions: readonly Expansion[], date = new Date()): Expansion | null {
  const recent = [...expansions].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)).slice(0, 12);
  if (!recent.length) return null;
  return recent[(dayNumber(date) * 7 + 3) % recent.length];
}

export function dailySeed(userId: string | null, date = new Date()): string {
  return `daily-${todayKey(date)}-${userId ?? 'local'}`;
}
