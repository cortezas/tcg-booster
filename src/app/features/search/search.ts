import { Card, RarityTier, tierScore } from '../../core/models';
import { normalize } from './goals';

/** Una carta encontrada. `order` = posición de su expansión en el catálogo (0 = la más nueva). */
export interface Hit {
  card: Card;
  expansionName: string;
  order: number;
  tier: RarityTier;
  owned: boolean;
  /** Precio normal en € (si la expansión tiene precios). */
  price?: number;
}

export type OwnFilter = 'all' | 'owned' | 'missing';
export type HitSort = 'price' | 'rarity' | 'expansion';

export const SORT_LABELS: Record<HitSort, string> = {
  price: 'Precio: de mayor a menor',
  rarity: 'Rareza: de mejor a peor',
  expansion: 'Expansión: más reciente',
};

export function filterHits(hits: readonly Hit[], own: OwnFilter, tier: RarityTier | 'all'): Hit[] {
  return hits.filter(
    (h) => (own === 'all' || (own === 'owned') === h.owned) && (tier === 'all' || h.tier === tier),
  );
}

const byNumber = (a: Hit, b: Hit) => a.card.number.localeCompare(b.card.number, undefined, { numeric: true });

/** Precio (sin precio al final), rareza (y precio) o expansión más reciente (y número). */
export function sortHits(hits: readonly Hit[], sort: HitSort): Hit[] {
  const price = (h: Hit) => h.price ?? -1;
  const list = [...hits];
  if (sort === 'price') return list.sort((a, b) => price(b) - price(a) || tierScore(b.tier) - tierScore(a.tier));
  if (sort === 'rarity') return list.sort((a, b) => tierScore(b.tier) - tierScore(a.tier) || price(b) - price(a));
  return list.sort((a, b) => a.order - b.order || byNumber(a, b));
}

/** Distancia de edición (Damerau: cambiar dos letras de sitio cuenta 1), parando en cuanto pasa de `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * «¿Querías decir…?»: palabras de los nombres de carta parecidas a lo buscado (1 error cada 4 letras, máx. 2),
 * las más parecidas y las más repetidas primero. Devuelve la palabra como aparece en la carta.
 */
export function didYouMean(query: string, names: Iterable<string>, limit = 3): string[] {
  const q = normalize(query);
  if (q.length < 3) return [];
  const max = Math.min(2, Math.max(1, Math.floor(q.length / 4)));
  const words = new Map<string, { word: string; n: number }>();
  for (const name of names) {
    for (const word of name.split(/[\s,.:;!?()'"«»/-]+/)) {
      if (word.length < 3) continue;
      const key = normalize(word);
      const w = words.get(key);
      if (w) w.n++;
      else words.set(key, { word, n: 1 });
    }
  }
  const found: { word: string; d: number; n: number }[] = [];
  for (const [key, w] of words) {
    if (key === q) continue;
    const d = editDistance(q, key, max);
    if (d <= max) found.push({ word: w.word, d, n: w.n });
  }
  return found
    .sort((a, b) => a.d - b.d || b.n - a.n)
    .slice(0, limit)
    .map((f) => f.word);
}

/** Nombre corto para los chips «Prueba con»: sin el sufijo de mecánica (ex, V, VMAX…) ni lo que va entre paréntesis. */
export function shortName(name: string): string {
  return name
    .replace(/\s*[([].*$/, '')
    .replace(/\s+(ex|EX|GX|V|VMAX|VSTAR|BREAK|LV\.X|δ|☆|Star)$/u, '')
    .trim();
}

/** Chips «Prueba con»: nombres cortos sin repetir (máx. `limit`). */
export function quickPicks(names: readonly string[], limit = 7): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of names) {
    const short = shortName(name);
    const key = normalize(short);
    if (short.length < 3 || short.length > 22 || seen.has(key)) continue;
    seen.add(key);
    out.push(short);
    if (out.length >= limit) break;
  }
  return out;
}
