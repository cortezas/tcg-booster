/**
 * Tasación («Bóveda · Tasación», diseño de Claude Design del 07-12-2026): una copia concreta de una carta sellada en
 * una funda de metacrilato con su nota del 1 al 10. Aquí, lo que no depende de dónde se guarde.
 */

export type Grade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Palabra de cada nota (va en la etiqueta, en mayúsculas). */
export const GRADE_WORDS: Record<Grade, string> = {
  10: 'Gema',
  9: 'Impecable',
  8: 'Casi nueva',
  7: 'Muy buena',
  6: 'Buena+',
  5: 'Buena',
  4: 'Correcta',
  3: 'Usada',
  2: 'Gastada',
  1: 'Dañada',
};

/** Etiqueta de la funda: el 10 es Oro (tinta, filo dorado, banda holográfica), el 9 perla con filo plateado y el resto perla. */
export type GradeLook = 'gold' | 'silver' | 'pearl';

export function gradeLook(grade: number): GradeLook {
  return grade >= 10 ? 'gold' : grade === 9 ? 'silver' : 'pearl';
}

/** Nota válida (entero del 1 al 10). */
export function clampGrade(n: number): Grade {
  return Math.max(1, Math.min(10, Math.round(Number(n) || 1))) as Grade;
}

/** Lo que pinta la etiqueta de la funda. */
export interface SlabLabel {
  /** Nombre de la carta. */
  name: string;
  /** Juego («Pokémon», «One Piece»…). */
  game: string;
  /** Año de la expansión. */
  year?: string | number;
  expansion: string;
  /** Número dentro de la expansión. */
  number: string;
  /** Rareza visible (en español). */
  rarity: string;
  /** Número de certificado (8 cifras; se enseña en dos grupos). */
  cert: string;
}

/** «00481293» → «0048 1293». */
export function formatCert(cert: string): string {
  const d = cert.replace(/\D/g, '').padStart(8, '0').slice(-8);
  return `${d.slice(0, 4)} ${d.slice(4)}`;
}

/** Nombre del juego para la etiqueta: «Pokémon TCG» → «Pokémon», «Magic: The Gathering» → «Magic». */
export function shortGameName(name: string): string {
  return name
    .replace(/:.*$/, '')
    .replace(/\s+(TCG|Card Game|Trading Card Game|Fusion World)$/i, '')
    .trim();
}

/** Nombre para la etiqueta, sin lo que va entre paréntesis («Monkey.D.Luffy (061) (Alternate Art)» → «Monkey.D.Luffy»). */
export function slabName(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, '').trim() || name;
}
