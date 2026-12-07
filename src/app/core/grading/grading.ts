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

// ── Tasaciones (fase 2) ──

/** Subnotas (de 0,5 en 0,5; la más baja es la nota). */
export interface Subgrades {
  centering: number;
  corners: number;
  edges: number;
  surface: number;
}

export const SUBGRADE_LABELS: Record<keyof Subgrades, string> = {
  centering: 'Centrado',
  corners: 'Esquinas',
  edges: 'Bordes',
  surface: 'Superficie',
};

/**
 * Una copia concreta tasada. Sale de la colección normal al mandarla (por eso no se puede convertir ni fundir).
 * `grade` y `subgrades` no llegan del servidor hasta que está lista (`readyAt`).
 */
export interface Grading {
  id: string;
  cardId: string;
  gameId: string;
  expansionId: string;
  cert: string;
  express: boolean;
  /** Polvo pagado (la tasación normal; «Acabar ya» cobra otra vez lo mismo). */
  price: number;
  createdAt: number;
  readyAt: number;
  revealedAt?: number;
  /** En el mercadillo (id del anuncio). */
  listingId?: string;
  grade?: Grade;
  subgrades?: Subgrades;
}

/** En tasación, lista para revelar o ya revelada. */
export type GradingStatus = 'grading' | 'ready' | 'revealed';

export function gradingStatus(g: Grading, now = Date.now()): GradingStatus {
  if (g.revealedAt) return 'revealed';
  return now >= g.readyAt && g.grade ? 'ready' : 'grading';
}

/** Nota al azar con las probabilidades de `odds` (`rand` en [0, 1)). */
export function rollGrade(odds: Record<Grade, number>, rand: () => number = Math.random): Grade {
  const total = Object.values(odds).reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let n = 1 as Grade; n <= 10; n = (n + 1) as Grade) {
    r -= odds[n];
    if (r < 0) return n;
  }
  return 10;
}

/**
 * Subnotas coherentes con la nota: una de ellas (al azar) es justo la nota y el resto la superan en 0, 0,5 o 1
 * (hasta 10). Igual que `grading_subgrades` del servidor.
 */
export function subgradesFor(grade: Grade, rand: () => number = Math.random): Subgrades {
  const keys: (keyof Subgrades)[] = ['centering', 'corners', 'edges', 'surface'];
  const low = keys[Math.min(3, Math.floor(rand() * 4))];
  const out = {} as Subgrades;
  for (const k of keys) out[k] = k === low ? grade : Math.min(10, grade + Math.floor(rand() * 3) * 0.5);
  return out;
}

/** Precio de tasar una carta que cuesta `craft` de fabricar. */
export function gradingPrice(craft: number, express: boolean, cfg: { priceShare: number; minPrice: number; expressFactor: number }): number {
  const base = Math.max(cfg.minPrice, Math.round(craft * cfg.priceShare));
  return express ? base * cfg.expressFactor : base;
}

/** Por qué no se puede tasar (o null si se puede). */
export function gradingBlock(gameId: string, count: number, cfg: { excludedGames: readonly string[]; minCopies: number }): string | null {
  if (cfg.excludedGames.includes(gameId)) return 'Solo se tasan cartas de juegos de cartas.';
  if (count < cfg.minCopies) return 'Necesitas una repetida: la copia del álbum no se toca.';
  return null;
}

/** «12:05» para una cuenta atrás en segundos. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// ── Fase 3: dónde se ve la nota ──

/** Resumen de unas fundas reveladas: «12 tasadas · 2 gemas · nota media 7,8». */
export interface GradedStats {
  total: number;
  gems: number;
  /** Nota media con un decimal (0 si no hay). */
  avg: number;
}

export function gradedStats(list: readonly Pick<Grading, 'grade'>[]): GradedStats {
  const graded = list.filter((g) => g.grade);
  const sum = graded.reduce((a, g) => a + (g.grade ?? 0), 0);
  return {
    total: graded.length,
    gems: graded.filter((g) => g.grade === 10).length,
    avg: graded.length ? Math.round((sum / graded.length) * 10) / 10 : 0,
  };
}

export type GradedSort = 'grade-desc' | 'grade-asc' | 'recent' | 'value';
export const GRADED_SORT_LABELS: Record<GradedSort, string> = {
  'grade-desc': 'Nota, de mayor a menor',
  'grade-asc': 'Nota, de menor a mayor',
  recent: 'Más recientes',
  value: 'Valor',
};

/** Ordena fundas; a igual nota, la más reciente primero. `valueOf` solo para «Valor». */
export function sortGraded<T extends Pick<Grading, 'grade' | 'revealedAt' | 'createdAt'>>(
  list: readonly T[],
  sort: GradedSort,
  valueOf: (g: T) => number = () => 0,
): T[] {
  const when = (g: T) => g.revealedAt ?? g.createdAt;
  const grade = (g: T) => g.grade ?? 0;
  const out = [...list];
  switch (sort) {
    case 'grade-desc':
      return out.sort((a, b) => grade(b) - grade(a) || when(b) - when(a));
    case 'grade-asc':
      return out.sort((a, b) => grade(a) - grade(b) || when(b) - when(a));
    case 'recent':
      return out.sort((a, b) => when(b) - when(a));
    case 'value':
      return out.sort((a, b) => valueOf(b) - valueOf(a) || grade(b) - grade(a));
  }
}

/** Las 3 mejores para la vitrina: nota y, a igualdad, valor. */
export function showcaseTop<T extends Pick<Grading, 'grade' | 'revealedAt' | 'createdAt'>>(
  list: readonly T[],
  valueOf: (g: T) => number = () => 0,
  n = 3,
): T[] {
  return [...list].sort((a, b) => (b.grade ?? 0) - (a.grade ?? 0) || valueOf(b) - valueOf(a)).slice(0, n);
}
