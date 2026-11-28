import { CollectionEntry, Expansion, PackOpening, RarityTier, tierScore } from '../models';
import { Wallet } from './dust';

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

// ───────────── Logros ─────────────

export interface Achievement {
  id: string;
  title: string;
  description: string;
  /** Nivel de rareza para el color (data-tier). */
  tier: RarityTier;
  progress: number;
  target: number;
  done: boolean;
}

export interface AchievementInput {
  openings: readonly PackOpening[];
  entries: readonly CollectionEntry[];
  expansions: readonly Expansion[];
  wallet: Wallet;
  streak: Streak;
}

interface Def {
  id: string;
  title: string;
  description: string;
  tier: RarityTier;
  target: number;
  value: (s: Stats) => number;
}

interface Stats {
  packs: number;
  unique: number;
  bestTier: number;
  completed: number;
  bestStreak: number;
  crafted: number;
  dusted: number;
  gods: number;
}

const firstOf = (tier: RarityTier, title: string, description: string): Def => ({
  id: `first-${tier}`,
  title,
  description,
  tier,
  target: 1,
  value: (s) => (s.bestTier >= tierScore(tier) ? 1 : 0),
});

const DEFS: readonly Def[] = [
  { id: 'packs-1', title: 'Primer sobre', description: 'Abre tu primer sobre', tier: 'common', target: 1, value: (s) => s.packs },
  { id: 'packs-50', title: 'Enganchado', description: 'Abre 50 sobres', tier: 'uncommon', target: 50, value: (s) => s.packs },
  { id: 'packs-500', title: 'Rasgador', description: 'Abre 500 sobres', tier: 'ultra', target: 500, value: (s) => s.packs },
  { id: 'packs-5000', title: 'Leyenda', description: 'Abre 5.000 sobres', tier: 'hyper', target: 5000, value: (s) => s.packs },
  firstOf('holo', 'Primera holo', 'Saca una carta holo'),
  firstOf('ultra', 'Ultra', 'Saca una ultra rara (ex, V, GX…)'),
  firstOf('illustration', 'Arte', 'Saca una rara ilustración'),
  firstOf('special', 'Especial', 'Saca una ilustración especial o secreta'),
  firstOf('hyper', 'Oro', 'Saca una hiper rara'),
  { id: 'unique-100', title: 'Álbum', description: '100 cartas distintas', tier: 'rare', target: 100, value: (s) => s.unique },
  { id: 'unique-1000', title: 'Archivo', description: '1.000 cartas distintas', tier: 'illustration', target: 1000, value: (s) => s.unique },
  { id: 'complete-1', title: 'Completista', description: 'Completa una expansión', tier: 'special', target: 1, value: (s) => s.completed },
  { id: 'complete-10', title: 'Maestro', description: 'Completa 10 expansiones', tier: 'hyper', target: 10, value: (s) => s.completed },
  { id: 'streak-7', title: 'Semana', description: 'Abre sobres 7 días seguidos', tier: 'holo', target: 7, value: (s) => s.bestStreak },
  { id: 'streak-30', title: 'Mes', description: 'Abre sobres 30 días seguidos', tier: 'special', target: 30, value: (s) => s.bestStreak },
  { id: 'dust-100', title: 'Alquimista', description: 'Convierte 100 repetidas en polvo', tier: 'uncommon', target: 100, value: (s) => s.dusted },
  { id: 'craft-1', title: 'A medida', description: 'Compra una carta con polvo', tier: 'rare', target: 1, value: (s) => s.crafted },
  { id: 'god-1', title: 'Sobre dios', description: 'Abre un sobre dios', tier: 'hyper', target: 1, value: (s) => s.gods },
];

export function computeAchievements({ openings, entries, expansions, wallet, streak }: AchievementInput): Achievement[] {
  // Clave juego/expansión: cuenta las expansiones completas de todos los juegos.
  const totals = new Map(expansions.map((e) => [`${e.gameId}/${e.id}`, e.totalCards]));
  const perExpansion = new Map<string, number>();
  for (const e of entries) {
    const key = `${e.gameId}/${e.expansionId}`;
    perExpansion.set(key, (perExpansion.get(key) ?? 0) + 1);
  }
  let completed = 0;
  for (const [id, n] of perExpansion) if (n >= (totals.get(id) ?? Infinity)) completed++;

  let bestTier = -1;
  for (const o of openings) for (const c of o.cards) bestTier = Math.max(bestTier, tierScore(c.tier));

  const stats: Stats = {
    packs: openings.length,
    unique: entries.length,
    bestTier,
    completed,
    bestStreak: streak.best,
    crafted: wallet.crafted,
    dusted: wallet.dusted,
    gods: openings.filter((o) => o.god).length,
  };

  return DEFS.map((d) => {
    const progress = Math.min(d.target, d.value(stats));
    return { id: d.id, title: d.title, description: d.description, tier: d.tier, progress, target: d.target, done: progress >= d.target };
  });
}
