import { Expansion, Game, GameId } from '../models';
import { activeEvent, dayNumber, flashbackExpansionId } from './events';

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

/**
 * Expansión del día con doble de hits (04-12-2026): todo el día, en una expansión de las que se suelen olvidar (no
 * está entre las 12 más recientes de su juego), de un juego distinto al del sobre del día. La misma para todos.
 */
export function boostGame(games: readonly Game[], date = new Date()): GameId {
  const list = dailyGames(games);
  const n = dayNumber(date);
  const g = list[(n * 5 + 2) % list.length].id;
  return g === dailyGame(games, date) && list.length > 1 ? list[(n * 5 + 3) % list.length].id : g;
}

export function boostExpansion(expansions: readonly Expansion[], date = new Date()): Expansion | null {
  const sorted = [...expansions].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  const old = sorted.length > 12 ? sorted.slice(12) : sorted;
  if (!old.length) return null;
  return old[(dayNumber(date) * 11 + 5) % old.length];
}

/**
 * Por qué esta expansión tiene ahora doble de hits (o null): hora de hits (todas), miércoles flashback (la de ese
 * juego) o expansión del día. Lo mismo que decide `PackOpeningPage.prepare`, para enseñar las probabilidades con el ×2.
 */
export function boostReason(
  games: readonly Game[],
  gameId: GameId,
  expansionId: string,
  expansions: readonly Expansion[],
  date = new Date(),
): string | null {
  const event = activeEvent(date);
  if (event?.id === 'hits') return event.title;
  if (event?.id === 'flashback' && flashbackExpansionId(gameId, expansions, date) === expansionId) return event.title;
  if (gameId === boostGame(games, date) && boostExpansion(expansions, date)?.id === expansionId) return 'Expansión del día';
  return null;
}
