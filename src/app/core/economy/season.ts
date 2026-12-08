import { isDevMode } from '@angular/core';

import { PackOpening, RarityTier, tierScore } from '../models';
import type { OpeningDigest } from './opening-digest';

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
  maxLevel: number;
  /** XP para pasar del nivel n al n+1 = base + step·(n-1). */
  cost: { base: number; step: number };
  rewards: readonly Reward[];
  /** Carta exclusiva del último nivel gratis (se elige ella o un Comodín estelar). */
  card: string;
  /** Foto de la carta exclusiva (en `public/`); sin ella se dibuja la carta propia de la temporada. */
  cardImage?: string;
  /** Número real de la carta exclusiva (p. ej. «SLD 2175»), para su ficha. */
  cardNumber?: string;
  /** Etiqueta corta (dorsos, carta): T1, T2… */
  short: string;
}

/** XP de cada cosa. */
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
export function levelCost(n: number, season: Season = SEASON): number {
  return season.cost.base + season.cost.step * (n - 1);
}

export interface LevelInfo {
  level: number;
  /** XP dentro del nivel actual y lo que cuesta. */
  into: number;
  need: number;
  total: number;
}

export function levelFromXp(total: number, season: Season = SEASON): LevelInfo {
  const max = season.maxLevel;
  let level = 1;
  let left = total;
  while (level < max && left >= levelCost(level, season)) {
    left -= levelCost(level, season);
    level++;
  }
  return { level, into: level >= max ? levelCost(max, season) : left, need: levelCost(Math.min(level, max), season), total };
}

/** XP "en bruto" de un sobre ya resumido (`OpeningDigest`): misma cuenta que `packXp`. */
export function digestXp(d: Pick<OpeningDigest, 'kind' | 'newCards' | 'ultra' | 'big'>): number {
  return XP.pack + (d.kind === 'daily' ? XP.daily : 0) + d.newCards * XP.newCard + d.big * XP.bigHit + (d.ultra - d.big) * XP.hit;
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

function dateMs(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function seasonStartMs(season = SEASON): number {
  return dateMs(season.start);
}

export function seasonEndMs(season = SEASON): number {
  return dateMs(season.end);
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

/** Temporada 1, «Bóveda Estelar» (29-11 → 03-12-2026, último día): 50 niveles. */
const S1_REWARDS: readonly Reward[] = [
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
 * Temporada 2, «Bóveda Abisal» (2 semanas, 100 niveles). Con la economía nueva el polvo da poco al lado de lo que se
 * gana abriendo (≈55 por sobre): los premios fuertes son comodines y sobres premium. Polvo ≤ 2.000 por premio (tope de
 * `season_claim` en el servidor).
 */
const S2_HIGHLIGHTS: readonly Reward[] = [
  r('free', 1, 'dust', '500 de polvo', 500),
  r('free', 3, 'hit_pack', 'Sobre premium con hit'),
  r('free', 5, 'back', 'Dorso Coral', 1, { value: 'season-coral' }),
  r('free', 7, 'dust', '500 de polvo', 500),
  r('free', 10, 'hit_pack', '2 sobres premium con hit', 2, { big: true }),
  r('free', 12, 'wild_rare', 'Comodín de rara'),
  r('free', 15, 'dust', '1.000 de polvo', 1000),
  r('free', 18, 'hit_pack', '2 sobres premium con hit', 2),
  r('free', 20, 'title', 'Título: Buceador', 1, { value: 'Buceador' }),
  r('free', 23, 'wild_rare', 'Comodín de rara'),
  r('free', 25, 'back', 'Dorso Marea', 1, { value: 'season-marea', big: true }),
  r('free', 28, 'dust', '1.000 de polvo', 1000),
  r('free', 30, 'gold_pack', 'Sobre premium dorado'),
  r('free', 33, 'wild_ultra', 'Comodín de ultra'),
  r('free', 36, 'hit_pack', '3 sobres premium con hit', 3),
  r('free', 40, 'wild_special', 'Comodín de especial', 1, { big: true }),
  r('free', 43, 'dust', '1.500 de polvo', 1500),
  r('free', 45, 'gold_pack', 'Sobre premium dorado'),
  r('free', 48, 'title', 'Título: Abisal', 1, { value: 'Abisal' }),
  r('free', 50, 'back', 'Dorso Abismo', 1, { value: 'season-abismo', big: true }),
  r('free', 53, 'wild_rare', '2 comodines de rara', 2),
  r('free', 56, 'hit_pack', '3 sobres premium con hit', 3),
  r('free', 60, 'gold_pack', '2 sobres premium dorados', 2, { big: true }),
  r('free', 63, 'dust', '2.000 de polvo', 2000),
  r('free', 66, 'wild_ultra', 'Comodín de ultra'),
  r('free', 70, 'wild_special', 'Comodín de especial', 1, { big: true }),
  r('free', 73, 'hit_pack', '3 sobres premium con hit', 3),
  r('free', 76, 'dust', '2.000 de polvo', 2000),
  r('free', 80, 'title', 'Título: Guardián de la marea', 1, { value: 'Guardián de la marea', big: true }),
  r('free', 83, 'gold_pack', '2 sobres premium dorados', 2),
  r('free', 86, 'wild_ultra', '2 comodines de ultra', 2),
  r('free', 90, 'wild_special', 'Comodín de especial', 1, { big: true }),
  r('free', 93, 'dust', '2.000 de polvo', 2000),
  r('free', 96, 'gold_pack', '2 sobres premium dorados', 2),
  r('free', 100, 'choice', 'JAWS o Comodín estelar', 1, { big: true }),
  r('elite', 2, 'dust', '1.000 de polvo', 1000),
  r('elite', 6, 'gold_pack', 'Sobre premium dorado'),
  r('elite', 9, 'wild_rare', 'Comodín de rara'),
  r('elite', 13, 'back', 'Dorso Perla', 1, { value: 'season-perla' }),
  r('elite', 16, 'hit_pack', '3 sobres premium con hit', 3),
  r('elite', 19, 'title', 'Título: Cazaperlas', 1, { value: 'Cazaperlas' }),
  r('elite', 22, 'wild_ultra', 'Comodín de ultra'),
  r('elite', 26, 'gold_pack', '2 sobres premium dorados', 2),
  r('elite', 31, 'dust', '2.000 de polvo', 2000),
  r('elite', 35, 'back', 'Dorso Leviatán', 1, { value: 'season-leviatan', big: true }),
  r('elite', 38, 'wild_special', 'Comodín de especial'),
  r('elite', 42, 'gold_pack', '2 sobres premium dorados', 2),
  r('elite', 46, 'wild_ultra', '2 comodines de ultra', 2),
  r('elite', 50, 'wild_star', 'Comodín estelar', 1, { big: true }),
  r('elite', 54, 'dust', '2.000 de polvo', 2000),
  r('elite', 58, 'gold_pack', '2 sobres premium dorados', 2),
  r('elite', 62, 'wild_special', 'Comodín de especial'),
  r('elite', 66, 'hit_pack', '3 sobres premium con hit', 3),
  r('elite', 70, 'back', 'Dorso Kraken', 1, { value: 'season-kraken', big: true }),
  r('elite', 74, 'wild_ultra', '2 comodines de ultra', 2),
  r('elite', 78, 'gold_pack', '3 sobres premium dorados', 3),
  r('elite', 82, 'dust', '2.000 de polvo', 2000),
  r('elite', 85, 'title', 'Título: Leviatán', 1, { value: 'Leviatán' }),
  r('elite', 88, 'wild_special', '2 comodines de especial', 2),
  r('elite', 92, 'gold_pack', '3 sobres premium dorados', 3),
  r('elite', 96, 'dust', '2.000 de polvo', 2000),
  r('elite', 100, 'wild_star', '2 comodines estelares', 2, { big: true }),
];

/**
 * Premio en TODOS los niveles y en las dos columnas: los huecos entre los premios de arriba se rellenan con polvo (más
 * cuanto más alto el nivel) y, cada 4 huecos, un sobre premium con hit.
 */
function fillLevels(highlights: readonly Reward[], maxLevel: number): Reward[] {
  const out = [...highlights];
  for (const lane of ['free', 'elite'] as const) {
    const taken = new Set(highlights.filter((x) => x.lane === lane).map((x) => x.level));
    let gap = 0;
    for (let level = 1; level <= maxLevel; level++) {
      if (taken.has(level)) continue;
      gap++;
      if (gap % 4 === 0) {
        out.push(r(lane, level, 'hit_pack', 'Sobre premium con hit'));
        continue;
      }
      const dust = (lane === 'free' ? 200 : 400) + Math.floor((level - 1) / 25) * (lane === 'free' ? 100 : 200);
      out.push(r(lane, level, 'dust', `${String(dust).replace(/\B(?=(\d{3})+$)/g, '.')} de polvo`, dust));
    }
  }
  return out.sort((a, b) => a.level - b.level || a.lane.localeCompare(b.lane));
}

const S2_REWARDS: readonly Reward[] = fillLevels(S2_HIGHLIGHTS, 100);

/**
 * Todas las temporadas, por orden. La actual es la que contiene hoy (la última que ya ha empezado). Al empezar una nueva,
 * la anterior queda cerrada: no se gana XP ni se recoge, pero lo conseguido sigue (comodines, sobres, dorsos y títulos,
 * en `SeasonService`). La 1 acaba el 03-12-2026; la 2 empieza el 04-12, el día que se sube a producción.
 */
export const SEASONS: readonly Season[] = [
  { id: 's1', name: 'Bóveda Estelar', start: '2026-11-29', end: '2026-12-04', maxLevel: 50, cost: { base: 600, step: 30 }, rewards: S1_REWARDS, card: 'Guardiana Estelar', short: 'T1' },
  // ~98.000 XP hasta el 100: con el ritmo de producción (29-11 → 03-12), los que más juegan llegan en ~9 días y la
  // mediana ronda el 80 en las 2 semanas.
  { id: 's2', name: 'Bóveda Abisal', start: '2026-12-04', end: '2026-12-18', maxLevel: 100, cost: { base: 500, step: 10 }, rewards: S2_REWARDS, card: 'JAWS, Relentless Predator', cardImage: '/season/jaws.webp', cardNumber: 'SLD 2175', short: 'T2' },
  // Premio del 100 (04-12-2026): una carta real que no sale en ningún sobre (Magic Secret Lair 2175, no ingerido).
];

/** Vista previa en desarrollo: `?temporada=s2` (se recuerda en la pestaña) la pone como actual, empezada hace 3 días. */
const PREVIEW_KEY = 'tb-season-preview';
function previewSeason(): Season | null {
  if (!isDevMode() || typeof location === 'undefined') return null;
  try {
    const q = new URLSearchParams(location.search).get('temporada');
    if (q !== null) q ? sessionStorage.setItem(PREVIEW_KEY, q) : sessionStorage.removeItem(PREVIEW_KEY);
    const id = sessionStorage.getItem(PREVIEW_KEY);
    const s = SEASONS.find((x) => x.id === id);
    if (!s) return null;
    const day = (offset: number) => localDay(Date.now() + offset * 86_400_000);
    const length = Math.round((dateMs(s.end) - dateMs(s.start)) / 86_400_000);
    return { ...s, start: day(-3), end: day(length - 3) };
  } catch {
    return null;
  }
}

export function currentSeason(now = Date.now()): Season {
  const started = SEASONS.filter((s) => dateMs(s.start) <= now);
  return started[started.length - 1] ?? SEASONS[0];
}

export const SEASON: Season = previewSeason() ?? currentSeason();
export const MAX_LEVEL = SEASON.maxLevel;
export const REWARDS: readonly Reward[] = SEASON.rewards;

/** Premios de todas las temporadas, con la suya (dorsos y títulos que ya tienes). */
export const ALL_REWARDS: readonly (Reward & { season: string })[] = SEASONS.flatMap((s) => s.rewards.map((r) => ({ ...r, season: s.id })));

/**
 * Pase Élite (rediseño v2): se compra con polvo e incluye lo ya alcanzado. Precio DUPLICADO en SQL
 * (`season_elite_price()`, migración `*_season_elite.sql`): cambia los dos. También se desbloquea, como antes, con
 * `ELITE_CHALLENGES` retos semanales en la temporada (quien ya lo tenía no lo pierde).
 */
export const ELITE_PRICE = 20_000;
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
