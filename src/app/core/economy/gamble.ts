import { RarityTier } from '../models';
import { madridDay } from './limits';

/**
 * Ruleta «Gambling» (09-12-2026). Lógica pura: ruedas, probabilidades, ángulos, curva del giro y racha semanal.
 * OJO: las ruedas están duplicadas en SQL (`gamble_spin`, migración *_gamble.sql): si cambias premios o
 * probabilidades, cambia las dos. Con cuenta, el resultado lo decide el servidor; aquí solo se anima.
 */

export type GambleMode = 'gratis' | 'polvo' | 'premium';
export type WheelId = 'normal' | 'premium';
export type GamblePack = 'hit' | 'mega' | 'gold' | 'legend';
export type GambleWild = 'wild_ultra' | 'wild_special' | 'wild_star';

export interface GambleReward {
  dust?: number;
  pack?: GamblePack;
  /** Sobres extra para hoy (por encima del límite diario). */
  bonus?: number;
  /** Niveles del pase. */
  levels?: number;
  /** Comodín: una carta que te falte de esa rareza (se canjea en el pase). */
  wild?: GambleWild;
}

export interface Segment {
  /** Nombre del premio (tarjeta, historial, probabilidades). */
  name: string;
  /** Etiqueta en la rueda (vacía en las casillas estrechas: ahí va un icono). */
  short: string;
  tier: RarityTier;
  /** Probabilidad en %. El ancho de la casilla es prob × 3,6°. */
  prob: number;
  reward: GambleReward;
  jackpot?: boolean;
}

export const SPIN_COST: Record<Exclude<GambleMode, 'gratis'>, number> = { polvo: 2500, premium: 10_000 };

const s = (name: string, short: string, tier: RarityTier, prob: number, reward: GambleReward, jackpot = false): Segment => ({
  name,
  short,
  tier,
  prob,
  reward,
  jackpot,
});

/** Sentido horario desde arriba. El jackpot va entre dos casillas baratas a propósito. */
export const WHEELS: Record<WheelId, readonly Segment[]> = {
  normal: [
    s('Sobre Leyenda + ✦ 50.000', '', 'hyper', 1, { pack: 'legend', dust: 50_000 }, true),
    s('✦ 1.000', '✦ 1.000', 'common', 22, { dust: 1000 }),
    s('Sobre Mega', 'Mega', 'holo', 5, { pack: 'mega' }),
    s('+1 nivel del pase', '+1 nivel', 'uncommon', 12, { levels: 1 }),
    s('Sobre Dorado', 'Dorado', 'illustration', 3, { pack: 'gold' }),
    s('+25 sobres para hoy', '+25 sobres', 'common', 14, { bonus: 25 }),
    s('Carta ultra o mejor que te falte', '', 'special', 2, { wild: 'wild_ultra' }),
    s('✦ 2.500', '✦ 2.500', 'uncommon', 14, { dust: 2500 }),
    s('+3 niveles del pase', '+3 niveles', 'ultra', 4, { levels: 3 }),
    s('Sobre Hit', 'Hit', 'rare', 9, { pack: 'hit' }),
    s('+100 sobres para hoy', '+100 sobres', 'holo', 6, { bonus: 100 }),
    s('✦ 5.000', '✦ 5.000', 'rare', 8, { dust: 5000 }),
  ],
  premium: [
    s('Comodín estelar + ✦ 50.000', '', 'hyper', 2, { wild: 'wild_star', dust: 50_000 }, true),
    s('✦ 10.000', '✦ 10.000', 'rare', 14, { dust: 10_000 }),
    s('Sobre Mega', 'Mega', 'ultra', 8, { pack: 'mega' }),
    s('+3 niveles del pase', '+3 niveles', 'holo', 12, { levels: 3 }),
    s('Sobre Dorado', 'Dorado', 'illustration', 6, { pack: 'gold' }),
    s('+100 sobres para hoy', '+100 sobres', 'rare', 14, { bonus: 100 }),
    s('Carta ultra o mejor que te falte', 'Carta ultra', 'ultra', 7, { wild: 'wild_ultra' }),
    s('✦ 10.000', '✦ 10.000', 'rare', 14, { dust: 10_000 }),
    s('Sobre Leyenda', 'Leyenda', 'special', 3, { pack: 'legend' }),
    s('Sobre Hit', 'Hit', 'holo', 10, { pack: 'hit' }),
    s('✦ 25.000', '✦ 25.000', 'ultra', 6, { dust: 25_000 }),
    s('Carta especial que te falte', 'Carta esp.', 'special', 4, { wild: 'wild_special' }),
  ],
};

/** Orden de las rarezas de menos a más (para «flojo / bueno» y «lo mejor» del ×5). */
const TIER_ORDER: readonly RarityTier[] = ['common', 'uncommon', 'rare', 'holo', 'ultra', 'illustration', 'special', 'hyper'];
export const tierRank = (t: RarityTier): number => TIER_ORDER.indexOf(t);

/** Cómo se revela: flojo (común/poco común), bueno (de rara a especial) o jackpot. */
export function revealKind(seg: Segment): 'low' | 'good' | 'jackpot' {
  if (seg.jackpot) return 'jackpot';
  return tierRank(seg.tier) <= tierRank('uncommon') ? 'low' : 'good';
}

/** Ángulos [a0, a1] de cada casilla (grados, sentido horario desde arriba). */
export function segmentAngles(wheel: readonly Segment[]): [number, number][] {
  let a = 0;
  return wheel.map((sg) => {
    const a0 = a;
    a += sg.prob * 3.6;
    return [a0, a];
  });
}

/** Casilla al azar según su probabilidad (`r` en [0, 1)). */
export function pickSegment(wheel: readonly Segment[], r: number): number {
  let acc = 0;
  const x = r * 100;
  for (let i = 0; i < wheel.length; i++) {
    acc += wheel[i].prob;
    if (x < acc) return i;
  }
  return wheel.length - 1;
}

/**
 * Punto de la casilla ganadora donde se para el puntero (grados). Al azar en el 20-80 % central, salvo las vecinas
 * del jackpot: la anterior se para justo antes (el jackpot «se pasa por un pelo») y la siguiente justo después.
 */
export function landingAngle(wheel: readonly Segment[], seg: number, r: number): number {
  const angles = segmentAngles(wheel);
  const [a0, a1] = angles[seg];
  const jp = wheel.findIndex((x) => x.jackpot);
  const n = wheel.length;
  let f = 0.2 + r * 0.6;
  if (jp >= 0 && seg === (jp - 1 + n) % n) f = 0.975 + r * 0.015;
  else if (jp >= 0 && seg === (jp + 1) % n) f = 0.012 + r * 0.015;
  return a0 + f * (a1 - a0);
}

/** Casilla bajo el puntero con la rueda girada `rotation` grados. */
export function segmentAt(wheel: readonly Segment[], rotation: number): number {
  const t = (((-rotation) % 360) + 360) % 360;
  const angles = segmentAngles(wheel);
  const i = angles.findIndex(([a0, a1]) => t >= a0 && t < a1);
  return i < 0 ? wheel.length - 1 : i;
}

/** Rotación final: desde `from`, `turns` vueltas completas y lo que falte hasta que el puntero quede en `target`. */
export function finalRotation(from: number, target: number, turns: number): number {
  const want = (((-target) % 360) + 360) % 360;
  const now = ((from % 360) + 360) % 360;
  const delta = (((want - now) % 360) + 360) % 360;
  return from + turns * 360 + delta;
}

/** Curva del giro (0→1): arranque cuadrático corto y frenada larga (1 − (1 − u)⁴). */
export function spinEase(t: number): number {
  const ta = 0.09;
  const vmax = 1 / (ta / 2 + (1 - ta) / 4);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < ta) return (vmax * t * t) / (2 * ta);
  const u = (t - ta) / (1 - ta);
  return (vmax * ta) / 2 + (vmax * (1 - ta) * (1 - (1 - u) ** 4)) / 4;
}

/** Ease-out cúbico (reducir movimiento). */
export const easeOutCubic = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

// ── Racha semanal (lunes a domingo, hora de España) ──

/** Día de Madrid «AAAA-MM-DD» de hace/dentro de `offset` días respecto a `day`. */
export function addDays(day: string, offset: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}
/** 1 = lunes … 7 = domingo. */
export function isoDow(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 7 : w;
}
/** Lunes de la semana de ese día. */
export const weekMonday = (day: string): string => addDays(day, 1 - isoDow(day));

/** ¿La gratis de hoy usa la rueda premium? Solo el domingo, si has tirado de lunes a sábado. */
export function freeIsPremium(spinDays: ReadonlySet<string>, today = madridDay()): boolean {
  if (isoDow(today) !== 7) return false;
  for (let i = 1; i <= 6; i++) if (!spinDays.has(addDays(today, -i))) return false;
  return true;
}

/** Milisegundos hasta la medianoche de Madrid. */
export function msToMadridMidnight(now = new Date()): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  const elapsed = (Number(p['hour']) * 3600 + Number(p['minute']) * 60 + Number(p['second'])) * 1000 + now.getMilliseconds();
  return Math.max(0, 86_400_000 - elapsed);
}

/** «HH:MM:SS». */
export function clock(ms: number): string {
  const t = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
}

/** Miles con punto (toLocaleString('es-ES') no agrupa los de 4 cifras). */
export function thousands(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Tabla de probabilidades: casillas con el mismo premio sumadas. */
export function probTable(wheel: readonly Segment[]): { name: string; tier: RarityTier; prob: number; one: number; jackpot: boolean }[] {
  const rows = new Map<string, { name: string; tier: RarityTier; prob: number; jackpot: boolean }>();
  for (const sg of wheel) {
    const r = rows.get(sg.name);
    if (r) r.prob += sg.prob;
    else rows.set(sg.name, { name: sg.name, tier: sg.tier, prob: sg.prob, jackpot: !!sg.jackpot });
  }
  return [...rows.values()].map((r) => ({ ...r, one: Math.round(100 / r.prob) })).sort((a, b) => tierRank(b.tier) - tierRank(a.tier) || a.prob - b.prob);
}

/** Una tirada guardada. */
export interface GambleSpin {
  id: string;
  /** Día de Madrid. */
  day: string;
  mode: GambleMode;
  wheel: WheelId;
  seg: number;
  at: number;
}

/** Premio gordo de otro jugador (para la tira de «amigos»). */
export interface GambleFeedItem {
  username: string;
  wheel: WheelId;
  seg: number;
  at: number;
}

export const segmentOf = (sp: Pick<GambleSpin, 'wheel' | 'seg'>): Segment => WHEELS[sp.wheel][sp.seg] ?? WHEELS[sp.wheel][0];

/** Niveles del pase ganados en la ruleta. */
export const levelsWon = (spins: readonly GambleSpin[]): number => spins.reduce((n, sp) => n + (segmentOf(sp).reward.levels ?? 0), 0);
