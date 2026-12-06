import { PackOpening, RarityTier, tierScore } from '../models';
import type { OpeningDigest } from './opening-digest';

/**
 * Retos diarios del pase (rediseño v2, fase 10): 3 al día, iguales para todos y elegidos de forma determinista por el
 * día. Se cumplen solos con los sobres de ese día (no hay que reclamarlos) y dan XP al pase. Como la XP, no se guardan:
 * salen del histórico (`DayStats` por día local, que lleva `SeasonService`).
 */
export interface DayStats {
  packs: number;
  /** Cartas holo o mejor. */
  holo: number;
  /** Cartas ultra o mejor. */
  ultra: number;
  newCards: number;
  games: ReadonlySet<string>;
  daily: boolean;
}

export const EMPTY_DAY: DayStats = { packs: 0, holo: 0, ultra: 0, newCards: 0, games: new Set(), daily: false };

export interface DailyChallenge {
  id: string;
  title: string;
  target: number;
  xp: number;
  value: number;
  done: boolean;
}

interface Def {
  id: string;
  title: string;
  target: number;
  xp: number;
  value: (s: DayStats) => number;
}

/** Suma un sobre a las cuentas del día. */
/** Suma un sobre ya resumido (`OpeningDigest`) a las estadísticas del día: misma cuenta que `addToDay`. */
export function addDigestToDay(s: DayStats, d: Pick<OpeningDigest, 'kind' | 'gameId' | 'newCards' | 'holo' | 'ultra'>): DayStats {
  return {
    packs: s.packs + 1,
    holo: s.holo + d.holo,
    ultra: s.ultra + d.ultra,
    newCards: s.newCards + d.newCards,
    games: s.games.has(d.gameId) ? s.games : new Set([...s.games, d.gameId]),
    daily: s.daily || d.kind === 'daily',
  };
}

export function addToDay(s: DayStats, o: Pick<PackOpening, 'cards' | 'kind' | 'gameId'>): DayStats {
  let holo = 0;
  let ultra = 0;
  let newCards = 0;
  for (const c of o.cards) {
    const t = tierScore(c.tier as RarityTier);
    if (t >= tierScore('holo')) holo++;
    if (t >= tierScore('ultra')) ultra++;
    if (c.isNew) newCards++;
  }
  return {
    packs: s.packs + 1,
    holo: s.holo + holo,
    ultra: s.ultra + ultra,
    newCards: s.newCards + newCards,
    games: s.games.has(o.gameId) ? s.games : new Set([...s.games, o.gameId]),
    daily: s.daily || o.kind === 'daily',
  };
}

function pool(day: string): Def[] {
  const h = hash(day);
  const pick = <T>(xs: readonly T[], salt: number): T => xs[(h >>> salt) % xs.length];
  const packs = pick([3, 5, 10], 3);
  const fresh = pick([5, 10, 15], 7);
  return [
    { id: 'packs', title: `Abre ${packs} sobres`, target: packs, xp: packs >= 10 ? 80 : 50, value: (s) => s.packs },
    { id: 'holo', title: 'Consigue una holo o mejor', target: 1, xp: 80, value: (s) => s.holo },
    { id: 'new', title: `Consigue ${fresh} cartas nuevas`, target: fresh, xp: 60, value: (s) => s.newCards },
    { id: 'ultra', title: 'Saca una ultra o mejor', target: 1, xp: 120, value: (s) => s.ultra },
    { id: 'games', title: 'Abre sobres de 2 juegos distintos', target: 2, xp: 60, value: (s) => s.games.size },
    { id: 'daily', title: 'Abre el sobre del día', target: 1, xp: 50, value: (s) => (s.daily ? 1 : 0) },
  ];
}

/** Los 3 retos de un día ("AAAA-MM-DD" local) con su progreso. */
export function dailyChallenges(day: string, stats: DayStats = EMPTY_DAY): DailyChallenge[] {
  const all = pool(day);
  const h = hash(day + 'pick');
  const picked: Def[] = [];
  for (let i = 0; picked.length < 3 && i < all.length * 3; i++) {
    const c = all[(h + i * 5) % all.length];
    if (!picked.includes(c)) picked.push(c);
  }
  return picked.map((c) => {
    const value = Math.min(c.target, c.value(stats));
    return { id: c.id, title: c.title, target: c.target, xp: c.xp, value, done: value >= c.target };
  });
}

/** XP de los retos diarios cumplidos ese día. */
export function dailyChallengeXp(day: string, stats: DayStats): number {
  return dailyChallenges(day, stats).reduce((s, c) => s + (c.done ? c.xp : 0), 0);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
