/**
 * Ediciones (rarezas) de cada juego de «Videojuegos», según su puesto de fama en la expansión (0 = el más famoso).
 * Antes todos salían en estándar, reserva, Deluxe y arte completo con la misma carátula: 160 cartas con solo 40
 * imágenes distintas. Ahora cada juego sale una vez, y solo los más famosos tienen además ediciones especiales:
 *
 *   puestos 1-12:  Edición estándar + Edición Deluxe (1-8 también Arte completo; 1-3 Steelbook; 1 coleccionista)
 *   puestos 13-30: Edición reserva
 *   puestos 31-60: Edición estándar
 *
 * 60 juegos → 84 cartas (42 estándar, 18 reserva, 12 Deluxe, 8 arte completo, 3 Steelbook, 1 coleccionista).
 */
import type { VideoGameInfo } from '../src/app/core/models';

/** Juegos por expansión. */
export const GAMES_PER_EXPANSION = 60;

export type Edition = [rarity: string, finish: VideoGameInfo['finish']];

export function editionsFor(rank: number): Edition[] {
  if (rank >= 30) return [['Edición estándar', 'standard']];
  if (rank >= 12) return [['Edición reserva', 'preorder']];
  const out: Edition[] = [
    ['Edición estándar', 'standard'],
    ['Edición Deluxe', 'deluxe'],
  ];
  if (rank < 8) out.push(['Arte completo', 'fullart']);
  if (rank < 3) out.push(['Steelbook', 'steelbook']);
  if (rank === 0) out.push(['Edición coleccionista', 'collector']);
  return out;
}
