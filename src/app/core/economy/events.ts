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

/**
 * Horas de hits de las fiestas de Navidad (07-12-2026), por fecha «MM-DD»: [inicio, fin, nombre]. Mandan sobre las del
 * fin de semana ese día. Fin 24 = hasta medianoche.
 */
export const HOLIDAY_HITS: Record<string, [number, number, string]> = {
  '12-24': [20, 24, 'Nochebuena'],
  '12-25': [12, 14, 'Navidad'],
  '12-31': [22, 24, 'Nochevieja'],
  '01-01': [0, 2, 'Año Nuevo'],
  '01-06': [10, 13, 'Reyes'],
};

/** Hora de hits de ese día: la de la fiesta si la hay, si no la del fin de semana. */
export function hitsHoursOf(date: Date): { from: number; to: number; holiday?: string } | null {
  const key = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const h = HOLIDAY_HITS[key];
  if (h) return { from: h[0], to: h[1], holiday: h[2] };
  const w = HITS_HOURS[date.getDay()];
  return w ? { from: w[0], to: w[1] } : null;
}

const hourText = (h: number) => (h >= 24 ? 'medianoche' : `las ${h}:00`);

export function activeEvent(date = new Date()): PackEvent | null {
  const day = date.getDay();
  const hours = hitsHoursOf(date);
  if (hours && date.getHours() >= hours.from && date.getHours() < hours.to) {
    return {
      id: 'hits',
      title: hours.holiday ? `¡Hora de hits de ${hours.holiday}!` : '¡Hora de hits!',
      text: `Hasta ${hourText(hours.to)}, doble de probabilidad de sacar ultra o mejor en todos los sobres.`,
    };
  }
  if (day === 3) {
    return { id: 'flashback', title: 'Miércoles flashback', text: 'Cada juego tiene hoy una expansión antigua con doble de hits.' };
  }
  return null;
}

/** Aviso de la hora de hits de hoy que aún no ha empezado (para la portada), o null. */
export function upcomingHitsHour(date = new Date()): string | null {
  const hours = hitsHoursOf(date);
  if (!hours || date.getHours() >= hours.from) return null;
  const what = hours.holiday ? `hora de hits de ${hours.holiday}` : 'hora de hits';
  return `Hoy de ${hours.from}:00 a ${hours.to >= 24 ? '00:00' : `${hours.to}:00`}: ${what}, doble de probabilidad de ultra o mejor.`;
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
