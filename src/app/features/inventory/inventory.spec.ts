import { Card, CollectionEntry, RarityTier } from '../../core/models';
import { DUST_VALUE } from '../../core/economy/dust';
import {
  EMPTY_FILTER,
  InvItem,
  bestFloats,
  bulkDuplicates,
  dustSelection,
  filterItems,
  mapLimit,
  matchesState,
  selectable,
  sortItems,
  summarizeExpansions,
} from './inventory';

function item(id: string, tier: RarityTier, count: number, extra: Partial<InvItem> = {}, entry: Partial<CollectionEntry> = {}): InvItem {
  return {
    entry: { cardId: id, gameId: 'pokemon', expansionId: 'sv1', count, firstObtainedAt: 0, ...entry },
    card: { id, name: `Carta ${id}`, rarity: 'x', expansionId: 'sv1', number: '1', imageSmall: '', imageLarge: '', supertype: '' } as Card,
    tier,
    expansionName: 'Escarlata',
    price: null,
    value: 0,
    golden: false,
    stars: 0,
    favorite: false,
    isNew: false,
    ...extra,
  };
}

describe('inventario', () => {
  it('filtra por estado, rareza, texto y precio', () => {
    const list = [
      item('a', 'common', 3),
      item('b', 'hyper', 1, { golden: true, price: 120 }),
      item('c', 'ultra', 2, { favorite: true, price: 8 }),
    ];
    expect(filterItems(list, { ...EMPTY_FILTER, states: new Set(['dup']) }).map((i) => i.card.id)).toEqual(['a', 'c']);
    expect(filterItems(list, { ...EMPTY_FILTER, tiers: new Set<RarityTier>(['hyper']) }).map((i) => i.card.id)).toEqual(['b']);
    expect(filterItems(list, { ...EMPTY_FILTER, states: new Set(['gold', 'fav']) }).map((i) => i.card.id)).toEqual(['b', 'c']);
    expect(filterItems(list, { ...EMPTY_FILTER, query: 'CARTA c' }).map((i) => i.card.id)).toEqual(['c']);
    expect(filterItems(list, { ...EMPTY_FILTER, minPrice: 10 }).map((i) => i.card.id)).toEqual(['b']);
  });

  it('ordena por valor (sin precio al final, por rareza)', () => {
    const list = [item('a', 'common', 1), item('b', 'rare', 1, { price: 2 }), item('c', 'hyper', 1), item('d', 'ultra', 1, { price: 9 })];
    expect(sortItems(list, 'value').map((i) => i.card.id)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('el polvo deja siempre 1 copia y no toca las fundidas ni las sueltas', () => {
    const sel = dustSelection([item('a', 'common', 3), item('b', 'hyper', 4, { golden: true }), item('c', 'rare', 1)]);
    expect(sel.items).toEqual([{ cardId: 'a', qty: 2, tier: 'common', rarity: 'x', value: undefined }]);
    expect(sel.dust).toBe(2 * DUST_VALUE.common);
  });

  it('el polvo usa el valor de la expansión si lo hay', () => {
    const sel = dustSelection([item('a', 'common', 3)], () => 7);
    expect(sel.items[0].value).toBe(7);
    expect(sel.dust).toBe(14);
  });

  it('desglose por rareza (de la mejor a la peor) y aviso de hits', () => {
    const sel = dustSelection([item('a', 'common', 3), item('b', 'common', 2), item('c', 'ultra', 3)]);
    expect(sel.byTier.map((p) => [p.tier, p.cards, p.copies])).toEqual([
      ['ultra', 1, 2],
      ['common', 2, 3],
    ]);
    expect(sel.hits).toBe(1);
    expect(sel.byTier.reduce((n, p) => n + p.dust, 0)).toBe(sel.dust);
  });

  it('"Todas las repetidas" no coge ultra o mejor', () => {
    const ids = bulkDuplicates([item('a', 'common', 3), item('b', 'ultra', 2), item('c', 'holo', 2)]).map((i) => i.card.id);
    expect(ids).toEqual(['a', 'c']);
  });

  it('resume las cartas de cada expansión', () => {
    const entries: CollectionEntry[] = [
      { cardId: 'a', gameId: 'pokemon', expansionId: 'sv1', count: 3, firstObtainedAt: 0 },
      { cardId: 'b', gameId: 'pokemon', expansionId: 'sv1', count: 1, firstObtainedAt: 0 },
      { cardId: 'c', gameId: 'magic', expansionId: 'blb', count: 2, firstObtainedAt: 0 },
    ];
    const out = summarizeExpansions(
      entries,
      (g, e) => ({ name: e.toUpperCase(), logo: null, releaseDate: '2024', total: g === 'pokemon' ? 4 : 0 }),
      () => null,
    );
    expect(out.find((s) => s.expansionId === 'sv1')).toEqual(
      jasmine.objectContaining({ owned: 2, total: 4, pct: 50, copies: 4, dupes: 2, name: 'SV1' }),
    );
    expect(out.find((s) => s.expansionId === 'blb')?.pct).toBe(0);
  });

  it('mapLimit no lanza más de N a la vez y mantiene el orden', async () => {
    let running = 0;
    let max = 0;
    const out = await mapLimit([1, 2, 3, 4, 5], 2, async (n) => {
      running++;
      max = Math.max(max, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return n * 10;
    });
    expect(out).toEqual([10, 20, 30, 40, 50]);
    expect(max).toBe(2);
  });

  it('armas: filtros «Armas» y «StatTrak™»', () => {
    const ak = item('ak', 'ultra', 1, { arma: { float: 0.1, st: true, dust: 120 } }, { gameId: 'cs2' });
    const glock = item('gl', 'rare', 2, { arma: { float: null, st: false, dust: 10 } }, { gameId: 'cs2' });
    const carta = item('c', 'rare', 1);
    expect([ak, glock, carta].filter((i) => matchesState(i, 'arma')).map((i) => i.entry.cardId)).toEqual(['ak', 'gl']);
    expect([ak, glock, carta].filter((i) => matchesState(i, 'st')).map((i) => i.entry.cardId)).toEqual(['ak']);
  });

  it('armas: mejor float (el más bajo) de cada una, solo de CS2', () => {
    const f = bestFloats([
      { gameId: 'cs2', cards: [{ cardId: 'ak', float: 0.3 }, { cardId: 'kn' }] },
      { gameId: 'cs2', cards: [{ cardId: 'ak', float: 0.12 }] },
      { gameId: 'pokemon', cards: [{ cardId: 'ak', float: 0.01 }] },
    ]);
    expect(f.get('ak')).toBe(0.12);
    expect(f.has('kn')).toBeFalse();
  });

  it('por rareza: exclusivas, luego fundidas y después la rareza', () => {
    const list = [item('h', 'hyper', 1), item('f', 'special', 9, { golden: true, stars: 1 }), item('x', 'hyper', 1, { exclusive: true })];
    expect(sortItems(list, 'rarity').map((i) => i.card.id)).toEqual(['x', 'f', 'h']);
    expect(selectable(item('x', 'hyper', 3, { exclusive: true }))).toBeFalse();
  });
});
