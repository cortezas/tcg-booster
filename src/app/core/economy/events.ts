import { Expansion } from '../models';

/**
 * Eventos por fecha (sin servidor, iguales para todos):
 * - Sábado y domingo: "Fin de semana de hits": doble de probabilidad de ultra o mejor en cualquier sobre.
 * - Miércoles: "Miércoles flashback": en cada juego, una expansión antigua (la misma para todos ese día)
 *   con doble de probabilidad de hits.
 */
export interface PackEvent {
  id: 'hits' | 'flashback';
  title: string;
  text: string;
}

export function activeEvent(date = new Date()): PackEvent | null {
  const day = date.getDay();
  if (day === 0 || day === 6) {
    return { id: 'hits', title: 'Fin de semana de hits', text: 'Doble de probabilidad de sacar ultra o mejor en todos los sobres.' };
  }
  if (day === 3) {
    return { id: 'flashback', title: 'Miércoles flashback', text: 'Cada juego tiene hoy una expansión antigua con doble de hits.' };
  }
  return null;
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
