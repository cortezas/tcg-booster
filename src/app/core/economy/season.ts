import { PackOpening, RarityTier, tierScore } from '../models';

/**
 * Pase de temporada (lógica pura). La experiencia se calcula del histórico de sobres de la temporada, como los logros:
 * nadie la guarda. Lo reclamado y lo gastado sí se guarda (Supabase: `season_claims` / `season_uses`; local: localStorage).
 */
export interface Season {
  id: string;
  name: string;
  /** Inicio y fin (fechas locales, fin exclusivo). */
  start: string;
  end: string;
}

export const SEASON: Season = { id: 's1', name: 'Bóveda Estelar', start: '2026-11-29', end: '2027-01-10' };
export const MAX_LEVEL = 50;

/** XP de cada cosa. Pensado para ~5.000 sobres hasta el nivel 50 en 6 semanas (ver CLAUDE.md). */
export const XP = {
  pack: 10,
  newCard: 1,
  hit: 25, // ultra o ilustración
  bigHit: 60, // especial o hiper
  daily: 150,
  challenge: 600,
  duelWin: 100,
} as const;

/** Por encima de esto en un mismo día, la XP de sobres cuenta solo un 25 %. */
export const DAILY_CAP = 3000;
export const OVER_CAP = 0.25;

/** XP para pasar del nivel n al n+1. */
export function levelCost(n: number): number {
  return 600 + 30 * (n - 1);
}

export interface LevelInfo {
  level: number;
  /** XP dentro del nivel actual y lo que cuesta. */
  into: number;
  need: number;
  total: number;
}

export function levelFromXp(total: number): LevelInfo {
  let level = 1;
  let left = total;
  while (level < MAX_LEVEL && left >= levelCost(level)) {
    left -= levelCost(level);
    level++;
  }
  return { level, into: level >= MAX_LEVEL ? levelCost(MAX_LEVEL) : left, need: levelCost(Math.min(level, MAX_LEVEL)), total };
}

/** XP "en bruto" de un sobre (antes del tope diario). */
export function packXp(o: Pick<PackOpening, 'cards' | 'kind'>): number {
  let xp = XP.pack + (o.kind === 'daily' ? XP.daily : 0);
  for (const c of o.cards) {
    if (c.isNew) xp += XP.newCard;
    const s = tierScore(c.tier as RarityTier);
    if (s >= tierScore('special')) xp += XP.bigHit;
    else if (s >= tierScore('ultra')) xp += XP.hit;
  }
  return xp;
}

/** Aplica el tope diario a la XP en bruto de un día. */
export function cappedDay(raw: number): number {
  return raw <= DAILY_CAP ? raw : DAILY_CAP + Math.round((raw - DAILY_CAP) * OVER_CAP);
}

export function localDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function seasonStartMs(season = SEASON): number {
  const [y, m, d] = season.start.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function seasonEndMs(season = SEASON): number {
  const [y, m, d] = season.end.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function daysLeft(now = Date.now(), season = SEASON): number {
  return Math.max(0, Math.ceil((seasonEndMs(season) - now) / 86_400_000));
}

// ── Premios ──
export type RewardKind = 'dust' | 'wild_rare' | 'wild_ultra' | 'wild_special' | 'wild_star' | 'hit_pack' | 'gold_pack' | 'back' | 'title' | 'card' | 'choice';

export interface Reward {
  id: string;
  level: number;
  lane: 'free' | 'elite';
  kind: RewardKind;
  /** Polvo o unidades. */
  amount: number;
  name: string;
  /** Hito: se resalta en la pista. */
  big?: boolean;
  /** Dorso: archivo en public/backs/<value>.jpg. Título: el texto. */
  value?: string;
}

const r = (lane: Reward['lane'], level: number, kind: RewardKind, name: string, amount = 1, extra: Partial<Reward> = {}): Reward => ({
  id: `${lane[0]}${level}`,
  level,
  lane,
  kind,
  amount,
  name,
  ...extra,
});

export const REWARDS: readonly Reward[] = [
  r('free', 1, 'dust', '100 de polvo', 100),
  r('free', 3, 'hit_pack', 'Sobre premium con hit'),
  r('free', 5, 'back', 'Dorso Nebulosa', 1, { value: 'season-nebulosa' }),
  r('free', 8, 'dust', '250 de polvo', 250),
  r('free', 10, 'hit_pack', 'Sobre premium con hit'),
  r('free', 12, 'wild_rare', 'Comodín de rara'),
  r('free', 15, 'dust', '300 de polvo', 300),
  r('free', 18, 'hit_pack', '2 sobres premium con hit', 2),
  r('free', 20, 'title', 'Título: Explorador', 1, { value: 'Explorador' }),
  r('free', 23, 'wild_rare', 'Comodín de rara'),
  r('free', 25, 'back', 'Dorso Cometa', 1, { value: 'season-cometa', big: true }),
  r('free', 28, 'dust', '500 de polvo', 500),
  r('free', 30, 'gold_pack', 'Sobre premium dorado'),
  r('free', 33, 'wild_ultra', 'Comodín de ultra'),
  r('free', 36, 'hit_pack', '2 sobres premium con hit', 2),
  r('free', 40, 'wild_special', 'Comodín de especial', 1, { big: true }),
  r('free', 43, 'dust', '800 de polvo', 800),
  r('free', 45, 'gold_pack', 'Sobre premium dorado'),
  r('free', 48, 'title', 'Título: Astronauta', 1, { value: 'Astronauta' }),
  r('free', 50, 'choice', 'Guardiana Estelar o Comodín estelar', 1, { big: true }),
  r('elite', 2, 'dust', '400 de polvo', 400),
  r('elite', 6, 'gold_pack', 'Sobre premium dorado'),
  r('elite', 9, 'wild_rare', 'Comodín de rara'),
  r('elite', 13, 'back', 'Dorso Supernova', 1, { value: 'season-supernova' }),
  r('elite', 16, 'hit_pack', '3 sobres premium con hit', 3),
  r('elite', 19, 'title', 'Título: Cazaestrellas', 1, { value: 'Cazaestrellas' }),
  r('elite', 22, 'wild_ultra', 'Comodín de ultra'),
  r('elite', 26, 'gold_pack', '2 sobres premium dorados', 2),
  r('elite', 31, 'dust', '1.000 de polvo', 1000),
  r('elite', 35, 'back', 'Dorso Galaxia', 1, { value: 'season-galaxia', big: true }),
  r('elite', 38, 'wild_special', 'Comodín de especial'),
  r('elite', 42, 'gold_pack', '2 sobres premium dorados', 2),
  r('elite', 46, 'wild_ultra', '2 comodines de ultra', 2),
  r('elite', 50, 'wild_star', 'Comodín estelar', 1, { big: true }),
];

/**
 * Pase Élite (rediseño v2): se compra con polvo e incluye lo ya alcanzado. Precio DUPLICADO en SQL
 * (`season_elite_price()`, migración `*_season_elite.sql`): cambia los dos. También se desbloquea, como antes, con
 * `ELITE_CHALLENGES` retos semanales en la temporada (quien ya lo tenía no lo pierde).
 */
export const ELITE_PRICE = 4000;
/** Retos semanales que hay que completar en la temporada para la pista élite (sin pagarla). */
export const ELITE_CHALLENGES = 5;

/** Cada 5 niveles, premio grande. */
export function isBigLevel(level: number): boolean {
  return level % 5 === 0;
}

/** Comodines: hasta qué nivel de rareza cubren. */
export const WILDCARD_MAX: Record<'wild_rare' | 'wild_ultra' | 'wild_special' | 'wild_star', RarityTier> = {
  wild_rare: 'holo',
  wild_ultra: 'illustration',
  wild_special: 'special',
  wild_star: 'hyper',
};

export const WILDCARD_NAME: Record<keyof typeof WILDCARD_MAX, string> = {
  wild_rare: 'Comodín de rara',
  wild_ultra: 'Comodín de ultra',
  wild_special: 'Comodín de especial',
  wild_star: 'Comodín estelar',
};

/** El comodín más barato que sirve para una carta de ese nivel. */
export function wildcardFor(tier: RarityTier, available: Partial<Record<string, number>>): keyof typeof WILDCARD_MAX | null {
  for (const k of ['wild_rare', 'wild_ultra', 'wild_special', 'wild_star'] as const) {
    if ((available[k] ?? 0) > 0 && tierScore(tier) <= tierScore(WILDCARD_MAX[k])) return k;
  }
  return null;
}
