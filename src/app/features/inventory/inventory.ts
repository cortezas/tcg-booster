import { DustItem, dustFor, dustPlan } from '../../core/economy/dust';
import { Card, CollectionEntry, GameId, RarityTier, tierScore } from '../../core/models';

/** Una carta del inventario: la entrada de la colección con sus datos y su precio. */
export interface InvItem {
  entry: CollectionEntry;
  card: Card;
  tier: RarityTier;
  expansionName: string;
  /** Precio por copia (€; el del holo inverso si tienes alguna y vale más). null = sin precio. */
  price: number | null;
  /** Valor de todas tus copias (€). */
  value: number;
  golden: boolean;
  /** Estrellas de la fundida (0 = normal). */
  stars: number;
  favorite: boolean;
  /** Conseguida en los últimos 7 días. */
  isNew: boolean;
  /** Carta exclusiva del pase (no está en la colección: no se convierte, ni se ofrece, ni se tasa). */
  exclusive?: boolean;
  /** Arma de CS2: mejor float que has sacado (null = sin dato o sin desgaste), StatTrak™ y polvo por copia. */
  arma?: { float: number | null; st: boolean; dust: number };
}

export type InvSort = 'value' | 'rarity' | 'recent' | 'copies' | 'name';
export const SORT_LABELS: Record<InvSort, string> = {
  value: 'Más valiosas',
  rarity: 'Más raras',
  recent: 'Más recientes',
  copies: 'Más copias',
  name: 'Nombre',
};

export type InvState = 'dup' | 'gold' | 'new' | 'fav' | 'arma' | 'st';
export const STATE_LABELS: Record<InvState, string> = {
  dup: 'Repetidas',
  gold: 'Fundidas',
  new: 'Nuevas',
  fav: 'Favoritas',
  arma: 'Armas',
  st: 'StatTrak™',
};
/** Estados que solo salen si tienes armas de CS2. */
export const ARMA_STATES: ReadonlySet<InvState> = new Set(['arma', 'st']);

export interface InvFilter {
  /** Vacío = todos. */
  games: ReadonlySet<GameId>;
  tiers: ReadonlySet<RarityTier>;
  states: ReadonlySet<InvState>;
  query: string;
  minPrice: number | null;
  maxPrice: number | null;
}

export const EMPTY_FILTER: InvFilter = {
  games: new Set(),
  tiers: new Set(),
  states: new Set(),
  query: '',
  minPrice: null,
  maxPrice: null,
};

export const NEW_DAYS = 7;

export function isNewEntry(e: CollectionEntry, now = Date.now()): boolean {
  return now - e.firstObtainedAt < NEW_DAYS * 86_400_000;
}

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesState(item: InvItem, state: InvState): boolean {
  switch (state) {
    case 'dup':
      return item.entry.count > 1;
    case 'gold':
      return item.golden;
    case 'new':
      return item.isNew;
    case 'fav':
      return item.favorite;
    case 'arma':
      return !!item.arma;
    case 'st':
      return !!item.arma?.st;
  }
}

/** Filtra: juego, rareza y estado suman con "o" dentro de cada grupo y con "y" entre grupos. */
export function filterItems(items: readonly InvItem[], f: InvFilter): InvItem[] {
  const q = normalize(f.query);
  return items.filter(
    (i) =>
      (!f.games.size || f.games.has(i.entry.gameId)) &&
      (!f.tiers.size || f.tiers.has(i.tier)) &&
      (!f.states.size || [...f.states].some((s) => matchesState(i, s))) &&
      (!q || normalize(i.card.name).includes(q) || normalize(i.expansionName).includes(q)) &&
      (f.minPrice == null || (i.price ?? 0) >= f.minPrice) &&
      (f.maxPrice == null || (i.price ?? 0) <= f.maxPrice),
  );
}

export function sortItems(items: InvItem[], sort: InvSort): InvItem[] {
  const byTier = (a: InvItem, b: InvItem) => tierScore(b.tier) - tierScore(a.tier);
  const cmp: Record<InvSort, (a: InvItem, b: InvItem) => number> = {
    // Sin precio, detrás de las que lo tienen, y entre ellas por rareza.
    value: (a, b) => (b.price ?? -1) - (a.price ?? -1) || byTier(a, b),
    // Lo más raro de verdad primero: exclusivas del pase, luego fundidas (más estrellas antes) y después por rareza.
    rarity: (a, b) =>
      Number(!!b.exclusive) - Number(!!a.exclusive) ||
      Number(b.golden) - Number(a.golden) ||
      b.stars - a.stars ||
      byTier(a, b) ||
      (b.price ?? -1) - (a.price ?? -1),
    recent: (a, b) => b.entry.firstObtainedAt - a.entry.firstObtainedAt,
    copies: (a, b) => b.entry.count - a.entry.count || byTier(a, b),
    name: (a, b) => a.card.name.localeCompare(b.card.name, 'es'),
  };
  return items.sort(cmp[sort]);
}

/** ¿Se puede seleccionar para convertir u ofrecer? Hace falta una repetida y que no sea fundida. */
export function selectable(item: InvItem): boolean {
  return item.entry.count > 1 && !item.golden && !item.exclusive;
}

/** Convertir en polvo lo seleccionado: todas las copias de más (siempre queda 1, una inversa si la hay). */
export function dustSelection(
  items: readonly InvItem[],
  valueOf: (i: InvItem) => number = () => NaN,
): { items: DustItem[]; dust: number; copies: number; byTier: TierPart[]; hits: number } {
  const out: DustItem[] = [];
  let dust = 0;
  const parts = new Map<RarityTier, TierPart>();
  for (const i of items) {
    if (!selectable(i)) continue;
    const plan = dustPlan(i.entry.count, i.entry.reverseCount ?? 0, i.entry.count - 1);
    const qty = plan.normal + plan.reverse;
    if (!qty) continue;
    const v = valueOf(i);
    const value = Number.isFinite(v) ? v : undefined;
    out.push({ cardId: i.entry.cardId, qty, tier: i.tier, rarity: i.card.rarity, value });
    const d = dustFor(i.tier, plan, value);
    dust += d;
    const p = parts.get(i.tier) ?? { tier: i.tier, cards: 0, copies: 0, dust: 0 };
    p.cards++;
    p.copies += qty;
    p.dust += d;
    parts.set(i.tier, p);
  }
  // De la mejor rareza a la peor: lo que más duele perder, lo primero.
  const byTier = [...parts.values()].sort((a, b) => tierScore(b.tier) - tierScore(a.tier));
  const hits = byTier.filter((p) => tierScore(p.tier) >= tierScore('ultra')).reduce((n, p) => n + p.cards, 0);
  return { items: out, dust, copies: out.reduce((n, i) => n + i.qty, 0), byTier, hits };
}

/** Lo que se va a convertir de una rareza (para que se vea qué se vende antes de confirmar). */
export interface TierPart {
  tier: RarityTier;
  cards: number;
  copies: number;
  dust: number;
}

/** "Todas las repetidas" del modo selección: sin fundidas y sin ultra o mejor (las buenas se eligen a mano). */
export function bulkDuplicates(items: readonly InvItem[]): InvItem[] {
  return items.filter((i) => selectable(i) && tierScore(i.tier) < tierScore('ultra'));
}

/** Mejor float (el más bajo) de cada arma en el histórico de aperturas. */
export function bestFloats(
  openings: Iterable<{ gameId: string; cards: readonly { cardId: string; float?: number }[] }>,
  /** Armas sacadas en contratos (`getContractFloats`): no están en el histórico de sobres. */
  extra: Readonly<Record<string, number>> = {},
): Map<string, number> {
  const out = new Map<string, number>(Object.entries(extra));
  for (const o of openings) {
    if (o.gameId !== 'cs2') continue;
    for (const c of o.cards) {
      if (c.float === undefined) continue;
      const prev = out.get(c.cardId);
      if (prev === undefined || c.float < prev) out.set(c.cardId, c.float);
    }
  }
  return out;
}

/** Resumen de una expansión en la vista "Por expansión". */
export interface ExpansionSummary {
  gameId: GameId;
  expansionId: string;
  name: string;
  logo: string | null;
  releaseDate: string;
  /** Cartas distintas que tienes / cartas de la expansión. */
  owned: number;
  total: number;
  pct: number;
  /** Copias en total y copias de más. */
  copies: number;
  dupes: number;
  /** Valor (€) si ya hay precios; null si aún no. */
  value: number | null;
}

/** Cartas de cada expansión a partir de las entradas de la colección. */
export function summarizeExpansions(
  entries: Iterable<CollectionEntry>,
  meta: (gameId: GameId, expansionId: string) => { name: string; logo: string | null; releaseDate: string; total: number } | null,
  valueOf: (expansionKey: string) => number | null,
): ExpansionSummary[] {
  const map = new Map<string, ExpansionSummary>();
  for (const e of entries) {
    const key = `${e.gameId}/${e.expansionId}`;
    let s = map.get(key);
    if (!s) {
      const m = meta(e.gameId, e.expansionId);
      s = {
        gameId: e.gameId,
        expansionId: e.expansionId,
        name: m?.name ?? e.expansionId,
        logo: m?.logo ?? null,
        releaseDate: m?.releaseDate ?? '',
        owned: 0,
        total: m?.total ?? 0,
        pct: 0,
        copies: 0,
        dupes: 0,
        value: valueOf(key),
      };
      map.set(key, s);
    }
    s.owned++;
    s.copies += e.count;
    s.dupes += Math.max(0, e.count - 1);
  }
  for (const s of map.values()) s.pct = s.total ? Math.min(100, Math.floor((s.owned / s.total) * 100)) : 0;
  return [...map.values()];
}

/** Ejecuta `fn` sobre la lista con como mucho `limit` a la vez (cargas de muchas expansiones). */
export async function mapLimit<T, R>(list: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}
