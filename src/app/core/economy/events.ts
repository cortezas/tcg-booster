import { Expansion } from '../models';

/**
 * Eventos por fecha (sin servidor, iguales para todos):
 * - Hora de hits: el sábado de 20:00 a 21:00 y el domingo de 13:00 a 14:00 (hora local), doble de probabilidad
 *   de ultra o mejor en cualquier sobre (`HITS_HOURS`).
 * - Miércoles: "Miércoles flashback": en cada juego, una expansión antigua (la misma para todos ese día)
 *   con doble de probabilidad de hits.
 */
export interface PackEvent {
  id: 'hits' | 'flashback';
  title: string;
  text: string;
}

/** Hora de hits por día de la semana (0 = domingo): [hora de inicio, hora de fin). */
export const HITS_HOURS: Partial<Record<number, [number, number]>> = { 6: [20, 21], 0: [13, 14] };

export function activeEvent(date = new Date()): PackEvent | null {
  const day = date.getDay();
  const hours = HITS_HOURS[day];
  if (hours && date.getHours() >= hours[0] && date.getHours() < hours[1]) {
    return { id: 'hits', title: '¡Hora de hits!', text: `Hasta las ${hours[1]}:00, doble de probabilidad de sacar ultra o mejor en todos los sobres.` };
  }
  if (day === 3) {
    return { id: 'flashback', title: 'Miércoles flashback', text: 'Cada juego tiene hoy una expansión antigua con doble de hits.' };
  }
  return null;
}

/** Aviso de la hora de hits de hoy que aún no ha empezado (para la portada), o null. */
export function upcomingHitsHour(date = new Date()): string | null {
  const hours = HITS_HOURS[date.getDay()];
  if (!hours || date.getHours() >= hours[0]) return null;
  return `Hoy de ${hours[0]}:00 a ${hours[1]}:00: hora de hits, doble de probabilidad de ultra o mejor.`;
}

/** Día local como número (para elegir lo mismo todo el día). */
export function dayNumber(date = new Date()): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

/** Expansión flashback de un juego hoy: una de la mitad más antigua, la misma para todos. */
export function flashbackExpansionId(gameId: string, expansions: readonly Expansion[], date = new Date()): string | null {
  const old = [...expansions].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate)).slice(0, Math.max(1, Math.floor(expansions.length / 2)));
  if (!old.length) return null;
  let h = dayNumber(date);
  for (const ch of gameId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return old[h % old.length].id;
}

/** ¿El evento de hoy da doble de hits en esta expansión? */
export function eventBoosts(event: PackEvent | null, expansionId: string, flashbackId: string | null): boolean {
  if (!event) return false;
  return event.id === 'hits' || (event.id === 'flashback' && expansionId === flashbackId);
}
