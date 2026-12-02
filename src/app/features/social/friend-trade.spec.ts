import { Trade } from '../../core/social/trade.service';
import { FriendItem, filterItems, groupByExpansion, pendingWith, proposalSummary, readMesa, writeMesa } from './friend-trade';

const item = (id: string, name: string, tier: FriendItem['tier'], value: number, expansionId: string, count = 2): FriendItem => ({
  id,
  name,
  imageSmall: '',
  tier,
  rarity: tier,
  value,
  count,
  gameId: 'pokemon',
  expansionId,
});

const items = [
  item('a', 'Pikachu', 'common', 10, 'e1', 4),
  item('b', 'Mew ex', 'ultra', 400, 'e2', 2),
  item('c', 'Bulbasaur', 'rare', 50, 'e1', 3),
];

describe('friend-trade', () => {
  it('filtra por nombre, expansión y rareza y ordena por valor', () => {
    const base = { q: '', expansionId: '', tier: '', sort: 'value' as const };
    expect(filterItems(items, base).map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(filterItems(items, { ...base, q: 'pika' }).map((i) => i.id)).toEqual(['a']);
    expect(filterItems(items, { ...base, expansionId: 'e1' }).map((i) => i.id)).toEqual(['c', 'a']);
    expect(filterItems(items, { ...base, tier: 'ultra' }).map((i) => i.id)).toEqual(['b']);
    expect(filterItems(items, { ...base, sort: 'name' }).map((i) => i.id)).toEqual(['c', 'b', 'a']);
    expect(filterItems(items, { ...base, sort: 'copies' }).map((i) => i.id)).toEqual(['a', 'c', 'b']);
  });

  it('agrupa por expansión, la más nueva primero', () => {
    const info = new Map([
      ['e1', { name: 'Base', releaseDate: '1999-01-09', totalCards: 102 }],
      ['e2', { name: 'Nueva', releaseDate: '2025-01-01', totalCards: 200 }],
    ]);
    const groups = groupByExpansion(filterItems(items, { q: '', expansionId: '', tier: '', sort: 'value' }), info);
    expect(groups.map((g) => g.name)).toEqual(['Nueva', 'Base']);
    expect(groups[1].items.map((i) => i.id)).toEqual(['c', 'a']);
  });

  it('guarda y lee la mesa por amigo; vacía la borra', () => {
    const mem = new Map<string, string>();
    const st = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    writeMesa('Nora', { get: [items[1]], give: [items[0]] }, st);
    expect(readMesa('nora', st).get.map((i) => i.id)).toEqual(['b']);
    writeMesa('nora', { get: [], give: [] }, st);
    expect(mem.size).toBe(0);
    mem.set('tb-mesa:nora', '{roto');
    expect(readMesa('nora', st)).toEqual({ get: [], give: [] });
  });

  it('encuentra el cambio pendiente en cada sentido y lo resume', () => {
    const t = (id: number, from: string, to: string, status: Trade['status'] = 'pending'): Trade => ({
      id,
      from: { id: from, username: from },
      to: { id: to, username: to },
      status,
      offer: [
        { cardId: 'x', qty: 1, name: 'A', rarity: 'r', tier: 'rare', imageSmall: '' },
        { cardId: 'y', qty: 2, name: 'B', rarity: 'r', tier: 'rare', imageSmall: '' },
      ],
      request: [{ cardId: 'z', qty: 1, name: 'Mew ex', rarity: 'u', tier: 'ultra', imageSmall: '' }],
      createdAt: id,
      resolvedAt: null,
    });
    const p = pendingWith([t(1, 'yo', 'nora'), t(2, 'nora', 'yo'), t(3, 'yo', 'nora', 'rejected')], 'yo', 'nora');
    expect(p.mine?.id).toBe(1);
    expect(p.theirs?.id).toBe(2);
    expect(proposalSummary(t(2, 'nora', 'yo'))).toBe('3 cartas por tu Mew ex');
  });
});
