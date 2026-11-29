import { PackOpening, tierScore } from '../models';
import { pullScore } from '../pack/pack-opener';

/**
 * Retos semanales: 3 por semana (lunes a domingo, hora local), iguales para todos y elegidos de forma determinista.
 * El progreso sale del histórico de sobres de esa semana; al completarlos se reclaman (+puntos al ranking).
 */
export const CHALLENGE_POINTS = 100;

export interface ChallengeDef {
  id: string;
  title: string;
  target: number;
  /** Progreso con los sobres de la semana. */
  progress: (openings: readonly PackOpening[]) => number;
}

export interface Challenge extends ChallengeDef {
  value: number;
  done: boolean;
}

const hits = (o: PackOpening) => o.cards.filter((c) => tierScore(c.tier) >= tierScore('ultra')).length;

/** Juegos para los retos de "saca X de <juego>". */
const GAME_NAMES: Record<string, string> = {
  pokemon: 'Pokémon',
  'one-piece': 'One Piece',
  magic: 'Magic',
  yugioh: 'Yu-Gi-Oh!',
  football: 'Fútbol',
  nba: 'NBA',
};

function pool(week: string): ChallengeDef[] {
  const h = hash(week);
  const games = Object.keys(GAME_NAMES);
  const game = games[h % games.length];
  const n = (base: number, step: number) => base + (h % 3) * step;
  return [
    { id: 'packs', title: `Abre ${n(15, 5)} sobres`, target: n(15, 5), progress: (os) => os.length },
    { id: 'hits', title: `Saca ${n(3, 1)} cartas ultra o mejor`, target: n(3, 1), progress: (os) => os.reduce((s, o) => s + hits(o), 0) },
    { id: 'new', title: `Consigue ${n(30, 10)} cartas nuevas`, target: n(30, 10), progress: (os) => os.reduce((s, o) => s + o.cards.filter((c) => c.isNew).length, 0) },
    { id: 'games', title: 'Abre sobres de 3 juegos distintos', target: 3, progress: (os) => new Set(os.map((o) => o.gameId)).size },
    { id: 'reverse', title: 'Saca 5 cartas holo inverso o foil', target: 5, progress: (os) => os.reduce((s, o) => s + o.cards.filter((c) => c.reverse).length, 0) },
    { id: 'special', title: 'Saca una carta especial o mejor', target: 1, progress: (os) => os.reduce((s, o) => s + o.cards.filter((c) => tierScore(c.tier) >= tierScore('special')).length, 0) },
    {
      id: `game-${game}`,
      title: `Saca 2 cartas ultra o mejor de ${GAME_NAMES[game]}`,
      target: 2,
      progress: (os) => os.filter((o) => o.gameId === game).reduce((s, o) => s + hits(o), 0),
    },
    { id: 'daily', title: 'Abre el sobre del día 3 días', target: 3, progress: (os) => new Set(os.filter((o) => o.kind === 'daily').map((o) => o.dailyDay)).size },
    { id: 'best', title: 'Saca una carta de ilustración o mejor', target: 1, progress: (os) => os.some((o) => o.cards.some((c) => pullScore(c) >= pullScore({ tier: 'illustration', reverse: false }))) ? 1 : 0 },
  ];
}

/** Lunes 00:00 (local) de la semana de `date`. */
export function weekStart(date = new Date()): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - dow);
  return d;
}

/** Clave de la semana: fecha de su lunes ("2026-11-23"). */
export function weekKey(date = new Date()): string {
  const d = weekStart(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Los 3 retos de la semana con su progreso (sobres de esa semana). */
export function weeklyChallenges(openings: readonly PackOpening[], date = new Date()): Challenge[] {
  const week = weekKey(date);
  const start = weekStart(date).getTime();
  const end = start + 7 * 86_400_000;
  const mine = openings.filter((o) => o.openedAt >= start && o.openedAt < end);
  const all = pool(week);
  const h = hash(week + 'pick');
  const picked: ChallengeDef[] = [];
  for (let i = 0; picked.length < 3 && i < all.length * 3; i++) {
    const c = all[(h + i * 7) % all.length];
    if (!picked.includes(c)) picked.push(c);
  }
  return picked.map((c) => {
    const value = Math.min(c.target, c.progress(mine));
    return { ...c, value, done: value >= c.target };
  });
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
