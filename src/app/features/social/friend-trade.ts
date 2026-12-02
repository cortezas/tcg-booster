import { RarityTier, tierScore } from '../../core/models';
import type { Trade, TradeLine } from '../../core/social/trade.service';
import { CRAFT_COST } from '../../core/economy/dust';
import { TradeItem } from '../../shared/components/trade-pick/trade-item';

/**
 * Lógica pura del modo cambio del perfil de un amigo (fase 13.3): filtrar, ordenar y agrupar por expansión las listas
 * «Te puede dar» / «Le puedes dar», la mesa guardada en el dispositivo por amigo y el cambio pendiente con él.
 */

/** Carta del modo cambio con su juego y expansión (para agrupar y para guardar la mesa). */
export interface FriendItem extends TradeItem {
  gameId: string;
  expansionId: string;
}

export type FriendSort = 'value' | 'name' | 'copies';
export const FRIEND_SORTS: readonly { value: FriendSort; label: string }[] = [
  { value: 'value', label: 'Más valiosas' },
  { value: 'name', label: 'Nombre' },
  { value: 'copies', label: 'Más copias' },
];

export interface FriendFilter {
  q: string;
  expansionId: string;
  tier: string;
  sort: FriendSort;
}

/** Filtra y ordena (las más valiosas primero por defecto). */
export function filterItems<T extends FriendItem>(items: readonly T[], f: FriendFilter): T[] {
  const q = f.q.trim().toLocaleLowerCase('es');
  const out = items.filter(
    (i) =>
      (!q || i.name.toLocaleLowerCase('es').includes(q)) &&
      (!f.expansionId || i.expansionId === f.expansionId) &&
      (!f.tier || i.tier === f.tier),
  );
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, 'es');
  if (f.sort === 'name') return out.sort(byName);
  if (f.sort === 'copies') return out.sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || b.value - a.value || byName(a, b));
  return out.sort((a, b) => b.value - a.value || tierScore(b.tier) - tierScore(a.tier) || byName(a, b));
}

export interface ExpansionInfo {
  name: string;
  releaseDate: string;
  totalCards: number;
}

export interface FriendGroup<T> {
  expansionId: string;
  name: string;
  items: T[];
}

/** Agrupa por expansión (la más nueva primero; sin datos de la expansión, al final). Mantiene el orden de `items`. */
export function groupByExpansion<T extends FriendItem>(items: readonly T[], info: ReadonlyMap<string, ExpansionInfo>): FriendGroup<T>[] {
  const groups = new Map<string, FriendGroup<T>>();
  for (const i of items) {
    let g = groups.get(i.expansionId);
    if (!g) {
      g = { expansionId: i.expansionId, name: info.get(i.expansionId)?.name ?? i.expansionId, items: [] };
      groups.set(i.expansionId, g);
    }
    g.items.push(i);
  }
  const date = (id: string) => info.get(id)?.releaseDate ?? '';
  return [...groups.values()].sort((a, b) => date(b.expansionId).localeCompare(date(a.expansionId)) || a.name.localeCompare(b.name, 'es'));
}

// ── Mesa guardada por amigo ──

export interface StoredMesa {
  get: FriendItem[];
  give: FriendItem[];
}
const KEY = (username: string) => `tb-mesa:${username.toLocaleLowerCase('es')}`;

export function readMesa(username: string, storage: Pick<Storage, 'getItem'> | null = safeStorage()): StoredMesa {
  try {
    const raw = storage?.getItem(KEY(username));
    if (!raw) return { get: [], give: [] };
    const v = JSON.parse(raw) as Partial<StoredMesa>;
    const ok = (x: unknown): x is FriendItem => !!x && typeof (x as FriendItem).id === 'string' && typeof (x as FriendItem).tier === 'string';
    return { get: (v.get ?? []).filter(ok), give: (v.give ?? []).filter(ok) };
  } catch {
    return { get: [], give: [] };
  }
}

export function writeMesa(username: string, mesa: StoredMesa, storage: Pick<Storage, 'setItem' | 'removeItem'> | null = safeStorage()): void {
  try {
    if (!mesa.get.length && !mesa.give.length) storage?.removeItem(KEY(username));
    else storage?.setItem(KEY(username), JSON.stringify(mesa));
  } catch {
    /* sin almacenamiento */
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

// ── Cambio pendiente con el amigo ──

export interface PendingWith {
  /** Propuesta tuya que espera su respuesta. */
  mine: Trade | null;
  /** Propuesta suya que espera la tuya. */
  theirs: Trade | null;
}

export function pendingWith(trades: readonly Trade[], me: string, friendId: string): PendingWith {
  const pending = trades.filter((t) => t.status === 'pending').sort((a, b) => b.createdAt - a.createdAt);
  return {
    mine: pending.find((t) => t.from.id === me && t.to.id === friendId) ?? null,
    theirs: pending.find((t) => t.from.id === friendId && t.to.id === me) ?? null,
  };
}

/** Línea de un cambio → carta de la mesa (para pintar una propuesta ya enviada). */
export function itemFromLine(l: TradeLine, valueOf: (l: TradeLine) => number = (x) => CRAFT_COST[x.tier]): TradeItem {
  return { id: l.cardId, name: l.name, imageSmall: l.imageSmall, tier: l.tier, rarity: l.rarity, value: valueOf(l) * l.qty };
}

/** «3 cartas por tu Mew ex»: resumen de una propuesta recibida (lo que te da · lo que te pide). */
export function proposalSummary(t: Trade): string {
  const n = t.offer.reduce((s, l) => s + l.qty, 0);
  const give = n === 1 ? `${t.offer[0]?.name ?? '1 carta'}` : `${n} cartas`;
  const ask = t.request.length === 0 ? 'nada (un regalo)' : t.request.length === 1 ? `tu ${t.request[0].name}` : `${t.request.length} tuyas`;
  return `${give} por ${ask}`;
}

/** Valor de una carta en el modo cambio (el mismo del balance). */
export function itemValue(tier: RarityTier): number {
  return CRAFT_COST[tier];
}
