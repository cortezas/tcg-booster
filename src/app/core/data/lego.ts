import { BloquesInfo, Card } from '../models';
import type { CatalogService } from './catalog.service';

/**
 * LEGO (`scripts/generate-bloques.ts`): cada set se reparte en bolsas, que son las «cartas» de la colección. Con todas
 * las bolsas de un set se desbloquea montarlo en 3D (`/montar/<set>`).
 */
export interface LegoSet {
  id: string;
  name: string;
  number: string;
  file: string;
  /** Foto del set montado (estática, generada con los datos). */
  photo: string;
  pieces: number;
  theme: string;
  rarity: string;
  bagIds: string[];
  /** Expansión (tema grande) donde salen sus bolsas: el enlace «Abrir sobres». */
  expansionId: string;
  /** Una bolsa cualquiera (para la imagen). */
  cover: string;
}

/** Ids de las bolsas de un set (`bq-<set>-<n>`), sin cargar el catálogo. */
export function legoBagIds(info: Pick<BloquesInfo, 'set' | 'bags'>): string[] {
  return Array.from({ length: info.bags }, (_, i) => `bq-${info.set}-${i + 1}`);
}

/** Sets a partir de las cartas (bolsas) de la colección, en el orden en que aparecen. */
export function legoSets(cards: readonly Card[]): LegoSet[] {
  const out = new Map<string, LegoSet>();
  for (const c of cards) {
    const b = c.bloques;
    if (!b || out.has(b.set)) continue;
    out.set(b.set, {
      id: b.set,
      name: b.setName,
      number: b.number,
      file: b.file,
      photo: b.photo,
      pieces: b.pieces,
      theme: b.theme,
      rarity: c.rarity,
      bagIds: legoBagIds(b),
      expansionId: c.expansionId,
      cover: c.imageSmall,
    });
  }
  return [...out.values()];
}

/** Bolsas que tienes de un set: cuáles y cuántas faltan. */
export function bagProgress(bagIds: readonly string[], count: (id: string) => number): { have: boolean[]; owned: number; missing: number } {
  const have = bagIds.map((id) => count(id) > 0);
  const owned = have.filter(Boolean).length;
  return { have, owned, missing: bagIds.length - owned };
}

/** Estado de un set: `montado` (lo has terminado alguna vez), `medias`, `lista` (todas las bolsas) o `falta`. */
export type LegoSetState = 'montado' | 'medias' | 'lista' | 'falta';

/** Estado de un set (puro, para los tests). */
export function shelfState(best: number | null, placed: number, missingBags: number): LegoSetState {
  if (best) return 'montado';
  if (missingBags > 0) return 'falta';
  return placed > 0 ? 'medias' : 'lista';
}

export interface LegoSetStatus {
  state: LegoSetState;
  bagsOwned: number;
  missing: number;
  best: number | null;
  placed: number;
}

/** Bolsas y estado de un set con tu colección, tu récord y lo que llevas montado. */
export function legoSetStatus(set: LegoSet, count: (id: string) => number, best: number | null, placed: number): LegoSetStatus {
  const bags = bagProgress(set.bagIds, count);
  return { state: shelfState(best, placed, bags.missing), bagsOwned: bags.owned, missing: bags.missing, best, placed };
}

/** Sets que este sobre ha completado: todas sus bolsas en la colección y alguna era nueva en el sobre. */
export function setsCompletedBy(sets: readonly LegoSet[], newIds: ReadonlySet<string>, count: (id: string) => number): string[] {
  return sets.filter((s) => s.bagIds.some((id) => newIds.has(id)) && bagProgress(s.bagIds, count).missing === 0).map((s) => s.id);
}

/** Sets de la colección LEGO (todas sus expansiones). */
export async function loadLegoSets(catalog: CatalogService): Promise<{ sets: LegoSet[]; expansionId: string }> {
  const exps = await catalog.expansions('lego');
  const all = await Promise.all(exps.map((e) => catalog.cards('lego', e.id)));
  return { sets: legoSets(all.flat()), expansionId: exps[0]?.id ?? '' };
}
