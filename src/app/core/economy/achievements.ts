import { CollectionEntry, Expansion, PackOpening, RarityTier, tierScore } from '../models';
import { Wallet } from './dust';
import type { LegoBuildStats } from '../data/lego-builds';

// ───────────── Rachas ─────────────

export interface Streak {
  /** Días seguidos abriendo al menos un sobre, contando hoy (o ayer si hoy aún no). */
  current: number;
  best: number;
  /** ¿Ya has abierto hoy? */
  today: boolean;
  /** Últimos 7 días (de más antiguo a hoy): ¿abriste ese día? */
  week: boolean[];
}

/** Día local "yyyy-mm-dd" (las rachas van por días del usuario, no UTC). */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(ms: number, days: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export function computeStreak(openedAt: readonly number[], now = Date.now()): Streak {
  const days = new Set(openedAt.map(dayKey));
  const today = days.has(dayKey(now));

  let current = 0;
  for (let t = today ? now : addDays(now, -1); days.has(dayKey(t)); t = addDays(t, -1)) current++;

  // Mejor racha: recorre los días en orden y cuenta tramos consecutivos.
  let best = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const key of [...days].sort()) {
    const [y, m, d] = key.split('-').map(Number);
    const ms = new Date(y, m - 1, d).getTime();
    run = prevMs !== null && dayKey(addDays(prevMs, 1)) === key ? run + 1 : 1;
    best = Math.max(best, run);
    prevMs = ms;
  }

  const week = Array.from({ length: 7 }, (_, i) => days.has(dayKey(addDays(now, i - 6))));
  return { current, best: Math.max(best, current), today, week };
}

// ───────────── Logros y medallas ─────────────

/**
 * 8 medallas por logro (usuario, 02-12-2026: con 4 se acababan enseguida; p. ej. 2.000 sobres son pocos). Los
 * niveles de cada logro llegan muy lejos (cientos de miles) para que siempre haya un siguiente objetivo.
 */
export type Medal = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'master' | 'legend' | 'mythic';
export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'legend', 'mythic'];
export const MEDAL_LABEL: Record<Medal, string> = {
  bronze: 'Bronce',
  silver: 'Plata',
  gold: 'Oro',
  platinum: 'Platino',
  diamond: 'Diamante',
  master: 'Maestro',
  legend: 'Leyenda',
  mythic: 'Mítico',
};
/** Color de cada medalla con los tokens de rareza (data-tier). */
const MEDAL_TIER: Record<Medal, RarityTier> = {
  bronze: 'illustration',
  silver: 'common',
  gold: 'hyper',
  platinum: 'special',
  diamond: 'rare',
  master: 'holo',
  legend: 'ultra',
  mythic: 'hyper',
};

export interface Achievement {
  id: string;
  title: string;
  /** Lo que pide el siguiente nivel (o el último, si ya está todo). */
  description: string;
  /** Color (data-tier): el de la medalla conseguida o el propio del logro. */
  tier: RarityTier;
  progress: number;
  target: number;
  /** true = todos los niveles conseguidos. */
  done: boolean;
  /** Medalla más alta conseguida (null = ninguna aún). Los logros de un solo paso no llevan medalla. */
  medal: Medal | null;
  /** Medallas conseguidas en este logro (0..levels). */
  medals: number;
  /** Niveles (medallas) que tiene el logro. */
  levels: number;
}

export interface AchievementInput {
  openings: readonly PackOpening[];
  entries: readonly CollectionEntry[];
  expansions: readonly Expansion[];
  wallet: Wallet;
  streak: Streak;
  /** Puntos totales (points.ts), para el logro de puntos. */
  points?: number;
  /** Juegos con su nombre, para "Maestro de <juego>". */
  games?: readonly { id: string; name: string }[];
  /** Retos semanales completados (reclamados). */
  challenges?: number;
  /** Duelos ganados. */
  duelWins?: number;
  /** Misiones reclamadas: cuántas, polvo ganado y el mayor premio. */
  missions?: MissionStats;
  /** Tasaciones reveladas: cuántas, cuántas con 9 o más y cuántos 10. */
  grading?: GradingStats;
  /** Montajes de LEGO (sin esto, sus logros no salen: LEGO oculto). */
  lego?: LegoBuildStats;
}

export interface GradingStats {
  graded: number;
  nines: number;
  tens: number;
}

/** Resumen de las tasaciones reveladas para las medallas. */
export function gradingStats(list: readonly { revealedAt?: number; grade?: number }[]): GradingStats {
  const done = list.filter((g) => g.revealedAt && g.grade);
  return {
    graded: done.length,
    nines: done.filter((g) => (g.grade ?? 0) >= 9).length,
    tens: done.filter((g) => g.grade === 10).length,
  };
}

export interface MissionStats {
  count: number;
  dust: number;
  best: number;
}

interface Stats {
  packs: number;
  unique: number;
  bestTier: number;
  completed: number;
  half: number;
  games: number;
  bestStreak: number;
  crafted: number;
  dusted: number;
  gods: number;
  points: number;
  challenges: number;
  duelWins: number;
  missions: number;
  missionDust: number;
  missionBest: number;
  graded: number;
  gradedNines: number;
  gradedTens: number;
  legoBuilt: number;
  legoPieces: number;
  legoTotal: number;
  legoBig: number;
  legoFast: number;
}

/** Logro por niveles: bronce, plata, oro y platino. */
interface Track {
  id: string;
  title: string;
  /** Descripción con {n} = objetivo del nivel. */
  description: string;
  levels: readonly number[];
  value: (s: Stats) => number;
}

/** Logro de un solo paso (sin medalla, color fijo). */
interface Single {
  id: string;
  title: string;
  description: string;
  tier: RarityTier;
  target: number;
  value: (s: Stats) => number;
}

const fmt = (n: number) => n.toLocaleString('es-ES');

/** Niveles de los trofeos de misiones (reclamadas y polvo ganado). */
export const MISSION_LEVELS: readonly number[] = [1, 10, 50, 150, 400, 1000, 2500, 5000];
export const MISSION_DUST_LEVELS: readonly number[] = [1000, 10000, 50000, 150000, 400000, 1000000, 2500000, 5000000];
/** Ids de los trofeos de misiones (la pantalla de Misiones los enseña y el perfil enlaza a ella). */
export const MISSION_TROPHIES: readonly string[] = ['missions', 'mission-dust', 'mission-max'];

/** Niveles de la medalla Tasador (cartas tasadas y reveladas). */
export const GRADED_LEVELS: readonly number[] = [1, 5, 25, 100, 250, 500, 1000, 2500];

/** Niveles de la medalla Duelista (victorias). */
export const DUEL_LEVELS: readonly number[] = [1, 5, 20, 50, 100, 250, 500, 1000];

const TRACKS: readonly Track[] = [
  { id: 'packs', title: 'Rasgador', description: 'Abre {n} sobres', levels: [10, 100, 500, 2000, 10000, 50000, 150000, 500000], value: (s) => s.packs },
  { id: 'unique', title: 'Coleccionista', description: 'Consigue {n} cartas distintas', levels: [100, 500, 2000, 5000, 10000, 25000, 50000, 100000], value: (s) => s.unique },
  { id: 'complete', title: 'Completista', description: 'Completa {n} expansiones', levels: [1, 3, 10, 25, 50, 100, 200, 400], value: (s) => s.completed },
  { id: 'half', title: 'Medio álbum', description: 'Llega a la mitad de {n} expansiones', levels: [1, 5, 15, 40, 80, 150, 300, 500], value: (s) => s.half + s.completed },
  { id: 'games', title: 'Multiverso', description: 'Ten cartas de {n} juegos', levels: [2, 3, 4, 5, 8, 12, 16, 20], value: (s) => s.games },
  { id: 'streak', title: 'Constancia', description: 'Abre sobres {n} días seguidos', levels: [3, 7, 30, 100, 180, 365, 500, 1000], value: (s) => s.bestStreak },
  { id: 'dust', title: 'Alquimista', description: 'Convierte {n} repetidas en polvo', levels: [50, 250, 1000, 5000, 25000, 100000, 250000, 1000000], value: (s) => s.dusted },
  { id: 'craft', title: 'A medida', description: 'Compra {n} cartas con polvo', levels: [1, 10, 50, 200, 500, 1000, 2500, 5000], value: (s) => s.crafted },
  { id: 'points', title: 'Puntuación', description: 'Llega a {n} puntos', levels: [1000, 5000, 20000, 100000, 250000, 500000, 1000000, 2500000], value: (s) => s.points },
  { id: 'challenges', title: 'Retador', description: 'Completa {n} retos semanales', levels: [1, 6, 20, 50, 100, 150, 200, 300], value: (s) => s.challenges },
  { id: 'duels', title: 'Duelista', description: 'Gana {n} duelos de sobres', levels: DUEL_LEVELS, value: (s) => s.duelWins },
  { id: 'missions', title: 'Misionero', description: 'Misiones completadas: {n}', levels: MISSION_LEVELS, value: (s) => s.missions },
  { id: 'graded', title: 'Tasador', description: 'Tasa {n} cartas', levels: GRADED_LEVELS, value: (s) => s.graded },
  { id: 'graded-9', title: 'Ojo clínico', description: 'Notas de 9 o más: {n}', levels: [1, 5, 15, 40, 100, 250, 500, 1000], value: (s) => s.gradedNines },
  { id: 'graded-10', title: 'Gema', description: 'Notas de 10: {n}', levels: [1, 3, 10, 25, 50, 100, 250, 500], value: (s) => s.gradedTens },
  { id: 'mission-dust', title: 'Cazarrecompensas', description: 'Polvo ganado con misiones: {n}', levels: MISSION_DUST_LEVELS, value: (s) => s.missionDust },
  // LEGO (08-12-2026): sets distintos montados, sus piezas y montajes en total (repetir cuenta).
  { id: 'lego-built', title: 'Constructor', description: 'Monta {n} sets de LEGO distintos', levels: [1, 3, 5, 10, 25, 50, 100, 180], value: (s) => s.legoBuilt },
  { id: 'lego-pieces', title: 'Manitas', description: 'Monta sets que sumen {n} piezas', levels: [100, 500, 1000, 2500, 5000, 10000, 25000, 50000], value: (s) => s.legoPieces },
  { id: 'lego-total', title: 'Maestro de obras', description: 'Termina {n} montajes (repetir cuenta)', levels: [1, 5, 10, 25, 50, 100, 250, 500], value: (s) => s.legoTotal },
];
/** Ids de los logros de LEGO (solo salen si LEGO está a la vista). */
export const LEGO_TROPHIES: readonly string[] = ['lego-built', 'lego-pieces', 'lego-total', 'lego-big', 'lego-fast'];

const firstOf = (tier: RarityTier, title: string, description: string): Single => ({
  id: `first-${tier}`,
  title,
  description,
  tier,
  target: 1,
  value: (s) => (s.bestTier >= tierScore(tier) ? 1 : 0),
});

const SINGLES: readonly Single[] = [
  firstOf('holo', 'Primera holo', 'Saca una carta holo'),
  firstOf('ultra', 'Ultra', 'Saca una ultra rara'),
  firstOf('illustration', 'Arte', 'Saca una rara ilustración o arte alternativo'),
  firstOf('special', 'Especial', 'Saca una especial o secreta'),
  firstOf('hyper', 'Oro', 'Saca una carta del máximo nivel'),
  { id: 'god-1', title: 'Sobre dios', description: 'Abre un sobre dios', tier: 'hyper', target: 1, value: (s) => s.gods },
  { id: 'lego-big', title: 'Obra maestra', description: 'Monta un set de LEGO de 1.000 piezas o más', tier: 'hyper', target: 1, value: (s) => Math.min(1, s.legoBig) },
  { id: 'lego-fast', title: 'Manos rápidas', description: 'Monta un set de 200 piezas o más en menos de 10 minutos', tier: 'special', target: 1, value: (s) => Math.min(1, s.legoFast) },
  { id: 'mission-max', title: 'Gran premio', description: 'Reclama una misión de 3.000 de polvo', tier: 'special', target: 1, value: (s) => (s.missionBest >= 3000 ? 1 : 0) },
];

export function computeAchievements(input: AchievementInput): Achievement[] {
  const { openings, entries, expansions, wallet, streak } = input;
  // Clave juego/expansión: cuenta las expansiones completas de todos los juegos.
  const totals = new Map(expansions.map((e) => [`${e.gameId}/${e.id}`, e.totalCards]));
  const perExpansion = new Map<string, number>();
  const games = new Set<string>();
  for (const e of entries) {
    const key = `${e.gameId}/${e.expansionId}`;
    perExpansion.set(key, (perExpansion.get(key) ?? 0) + 1);
    games.add(e.gameId);
  }
  let completed = 0;
  let half = 0;
  const completedByGame = new Map<string, number>();
  for (const [key, n] of perExpansion) {
    const total = totals.get(key) ?? Infinity;
    if (n >= total) {
      completed++;
      const game = key.split('/')[0];
      completedByGame.set(game, (completedByGame.get(game) ?? 0) + 1);
    } else if (n * 2 >= total) half++;
  }

  let bestTier = -1;
  for (const o of openings) for (const c of o.cards) bestTier = Math.max(bestTier, tierScore(c.tier));

  const stats: Stats = {
    packs: openings.length,
    unique: entries.length,
    bestTier,
    completed,
    half,
    games: games.size,
    bestStreak: streak.best,
    crafted: wallet.crafted,
    dusted: wallet.dusted,
    gods: openings.filter((o) => o.god).length,
    points: input.points ?? 0,
    challenges: input.challenges ?? 0,
    duelWins: input.duelWins ?? 0,
    missions: input.missions?.count ?? 0,
    missionDust: input.missions?.dust ?? 0,
    missionBest: input.missions?.best ?? 0,
    graded: input.grading?.graded ?? 0,
    gradedNines: input.grading?.nines ?? 0,
    gradedTens: input.grading?.tens ?? 0,
    legoBuilt: input.lego?.built ?? 0,
    legoPieces: input.lego?.pieces ?? 0,
    legoTotal: input.lego?.total ?? 0,
    legoBig: input.lego?.big ?? 0,
    legoFast: input.lego?.fast ?? 0,
  };
  // Sin LEGO a la vista, sus logros no salen.
  const shown = (id: string) => !!input.lego || !LEGO_TROPHIES.includes(id);

  const tracks = TRACKS.filter((t) => shown(t.id)).map((t) => trackAchievement(t, t.value(stats)));

  // Maestro de cada juego: completa una expansión suya (medalla de oro).
  const masters = (input.games ?? []).map((g): Achievement => {
    const done = (completedByGame.get(g.id) ?? 0) > 0;
    return {
      id: `master-${g.id}`,
      title: `Maestro de ${g.name}`,
      description: `Completa una expansión de ${g.name}`,
      tier: done ? MEDAL_TIER.gold : 'common',
      progress: done ? 1 : 0,
      target: 1,
      done,
      medal: done ? 'gold' : null,
      medals: done ? 1 : 0,
      levels: 1,
    };
  });

  const singles = SINGLES.filter((d) => shown(d.id)).map((d) => singleAchievement(d, d.value(stats)));

  return [...tracks, ...masters, ...singles];
}

function trackAchievement(t: Track, value: number): Achievement {
  const medals = t.levels.filter((l) => value >= l).length;
  const last = t.levels.length - 1;
  const next = t.levels[Math.min(medals, last)];
  const medal = medals ? MEDALS[medals - 1] : null;
  return {
    id: t.id,
    title: t.title,
    description: t.description.replace('{n}', fmt(next)),
    tier: medal ? MEDAL_TIER[medal] : 'common',
    progress: Math.min(value, next),
    target: next,
    done: medals === t.levels.length,
    medal,
    medals,
    levels: t.levels.length,
  };
}

function singleAchievement(d: Single, value: number): Achievement {
  const progress = Math.min(d.target, value);
  const done = progress >= d.target;
  return { id: d.id, title: d.title, description: d.description, tier: d.tier, progress, target: d.target, done, medal: null, medals: 0, levels: 1 };
}

/** Solo los trofeos de misiones (para la pantalla de Misiones, sin cargar sobres ni expansiones). */
export function missionAchievements(m: MissionStats): Achievement[] {
  const s = { missions: m.count, missionDust: m.dust, missionBest: m.best } as Stats;
  return [
    ...TRACKS.filter((t) => MISSION_TROPHIES.includes(t.id)).map((t) => trackAchievement(t, t.value(s))),
    ...SINGLES.filter((d) => MISSION_TROPHIES.includes(d.id)).map((d) => singleAchievement(d, d.value(s))),
  ];
}

/** Medallas conseguidas en total (cada nivel cuenta una). */
export function medalCount(list: readonly Achievement[]): number {
  return list.reduce((n, a) => n + a.medals, 0);
}
