import { Grade } from './grading';

/**
 * Valores PROVISIONALES de la tasación (07-12-2026; el usuario los ajustará). El servidor tiene su copia en la
 * migración `*_grading.sql` (`grading_roll`, `grading_price`): si cambias algo aquí, cámbialo también allí.
 */
export const GRADING_CONFIG = {
  /** Probabilidad (%) de cada nota. Suman 100. */
  odds: { 1: 1.5, 2: 3, 3: 5, 4: 10, 5: 15, 6: 22, 7: 24, 8: 15, 9: 4, 10: 0.5 } as Record<Grade, number>,
  /** Precio: este tanto por uno de lo que cuesta fabricar la carta (su valor), con un mínimo. */
  priceShare: 0.1,
  minPrice: 20,
  /** Exprés: al momento, por este múltiplo del precio. «Acabar ya» cobra la diferencia. */
  expressFactor: 2,
  /** Tasación normal: minutos de espera. */
  minutes: 60,
  /** Multiplicador del precio sugerido en el mercadillo según la nota (fase 3); el resto, `marketBase`. */
  marketFactor: { 10: 8, 9: 3, 8: 1.5, 7: 1.5 } as Partial<Record<Grade, number>>,
  marketBase: 1.1,
  /** Desde esta nota sale sola en el muro (fase 3). */
  wallFrom: 9 as Grade,
  /** Juegos que no se tasan (no son cartas). */
  excludedGames: ['vinilos', 'videojuegos', 'cs2', 'lego', 'cine'] as readonly string[],
  /** Hace falta al menos esta cantidad de copias: la del álbum no se toca, se tasa una repetida. */
  minCopies: 2,
} as const;
