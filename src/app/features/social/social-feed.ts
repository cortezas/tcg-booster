import { RarityTier } from '../../core/models';
import { ActivityItem, Profile } from '../../core/social/social.service';
import { Duel } from '../../core/social/extras.service';
import { Trade } from '../../core/social/trade.service';

/** Carta fundida de alguien, con los datos de la carta ya resueltos del catálogo. */
export interface GoldenPost {
  user: Profile;
  cardId: string;
  name: string;
  rarity: string;
  tier: RarityTier;
  imageSmall: string;
  expansionName: string;
  createdAt: number;
  /** Estrellas de la fundida (1-3). */
  stars: number;
}

/** Un 9 o un 10 recién revelado (Bóveda · Tasación), con la carta ya resuelta. */
export interface GradedPost {
  id: string;
  user: Profile;
  cardId: string;
  gameId: string;
  expansionId: string;
  name: string;
  rarity: string;
  tier: RarityTier;
  imageSmall: string;
  expansionName: string;
  grade: number;
  cert: string;
  revealedAt: number;
}

export type FeedItem =
  | { kind: 'pull'; key: string; at: number; user: Profile; pull: ActivityItem }
  | { kind: 'golden'; key: string; at: number; user: Profile; golden: GoldenPost }
  | { kind: 'trade'; key: string; at: number; user: Profile; trade: Trade }
  | { kind: 'duel'; key: string; at: number; user: Profile; duel: Duel }
  | { kind: 'graded'; key: string; at: number; user: Profile; graded: GradedPost };

export type FeedFilter = 'all' | 'pull' | 'golden' | 'graded';

/**
 * Muro: tiradas (holo o mejor), fundidas, cambios que esperan tu respuesta y retos de duelo que te han hecho,
 * del más reciente al más antiguo.
 */
export function buildFeed(
  pulls: readonly ActivityItem[],
  golden: readonly GoldenPost[],
  trades: readonly Trade[],
  duels: readonly Duel[],
  me: string | undefined,
  graded: readonly GradedPost[] = [],
): FeedItem[] {
  const items: FeedItem[] = [
    ...pulls.map((p): FeedItem => ({ kind: 'pull', key: `p${p.id}`, at: p.openedAt, user: p.user, pull: p })),
    ...golden.map((g): FeedItem => ({ kind: 'golden', key: `g${g.user.id}/${g.cardId}`, at: g.createdAt, user: g.user, golden: g })),
    ...trades
      .filter((t) => t.status === 'pending' && t.to.id === me)
      .map((t): FeedItem => ({ kind: 'trade', key: `t${t.id}`, at: t.createdAt, user: t.from, trade: t })),
    ...duels
      .filter((d) => d.status === 'pending' && d.opponent.id === me && d.opponentScore === null)
      .map((d): FeedItem => ({ kind: 'duel', key: `d${d.id}`, at: d.createdAt, user: d.challenger, duel: d })),
    ...graded.map((g): FeedItem => ({ kind: 'graded', key: `s${g.id}`, at: g.revealedAt, user: g.user, graded: g })),
  ];
  return items.sort((a, b) => b.at - a.at);
}

export function filterFeed(items: readonly FeedItem[], filter: FeedFilter): readonly FeedItem[] {
  return filter === 'all' ? items : items.filter((i) => i.kind === filter);
}

/** "En línea" = ha abierto un sobre hace menos de 10 minutos (no hay presencia de verdad). */
export const ONLINE_MS = 10 * 60_000;
export function isOnline(lastOpenedAt: number | null, now = Date.now()): boolean {
  return lastOpenedAt !== null && now - lastOpenedAt < ONLINE_MS;
}

// ── Subidas y bajadas del ranking ──
// No hay histórico en el servidor: se compara con el orden que viste el último día que entraste
// (se guarda por dispositivo). La primera vez no hay flechas.

export interface RankSnapshot {
  day: string;
  order: string[];
}
export interface RankMemory {
  /** Orden del día anterior a hoy (con el que se compara). */
  base?: RankSnapshot;
  /** Último orden visto (hoy). */
  last?: RankSnapshot;
}

/** Puestos que ha subido (+) o bajado (−) cada uno respecto al último día visto; null si no estaba. */
export function rankDeltas(
  mem: RankMemory | undefined,
  order: readonly string[],
  day: string,
): { deltas: Map<string, number | null>; next: RankMemory } {
  const base = mem?.last && mem.last.day !== day ? mem.last : mem?.base;
  const deltas = new Map<string, number | null>();
  order.forEach((id, i) => {
    const before = base ? base.order.indexOf(id) : -1;
    deltas.set(id, before < 0 ? null : before - i);
  });
  return { deltas, next: { base, last: { day, order: [...order] } } };
}

export function deltaText(d: number | null | undefined): string {
  if (d === null || d === undefined) return '';
  return d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '=';
}

/** Color de avatar estable por usuario: uno de los colores de rareza (mezclado con el fondo en el SCSS). */
const AVATAR_TIERS: readonly RarityTier[] = ['rare', 'holo', 'ultra', 'illustration', 'uncommon', 'hyper'];
export function avatarTier(username: string): RarityTier {
  // FNV-1a: reparte mejor nombres parecidos que un hash ×31.
  let h = 0x811c9dc5;
  for (const ch of username) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return AVATAR_TIERS[h % AVATAR_TIERS.length];
}
