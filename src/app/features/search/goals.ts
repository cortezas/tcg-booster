import { GameId, RarityTier } from '../../core/models';

/** Objetivo de colección: "todas las cartas de <juego> cuyo nombre contiene <query>". Se guarda por dispositivo. */
export interface Goal {
  gameId: GameId;
  query: string;
  /** Último progreso calculado (al buscar). */
  owned?: number;
  total?: number;
  /** Las 3 mejores que faltan (imagen y rareza), para la tarjeta del objetivo. */
  miss?: { img: string; tier: RarityTier }[];
}

const KEY = 'tb-goals';

/** Sin mayúsculas ni tildes (para que "pokemon" encuentre "Pokémon" y "jokic" a "Jokić"). */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function loadGoals(): Goal[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Goal[];
  } catch {
    return [];
  }
}

export function saveGoals(goals: readonly Goal[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(goals));
  } catch {
    /* sin almacenamiento: no se recuerda */
  }
}
