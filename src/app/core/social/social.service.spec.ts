import { CollectionEntry, PulledCardRecord, RarityTier } from '../models';
import { ActivityRow, compareCollections, toActivity } from './social.service';
import { timeAgo } from '../../shared/pipes/time-ago.pipe';

const entry = (cardId: string, count: number, gameId: 'pokemon' | 'one-piece' = 'pokemon'): CollectionEntry => ({
  cardId,
  gameId,
  expansionId: 'x',
  count,
  firstObtainedAt: 0,
});

const card = (cardId: string, tier: RarityTier, reverse = false): PulledCardRecord => ({
  cardId,
  name: cardId,
  rarity: tier,
  tier,
  reverse,
  isNew: false,
  imageSmall: '',
});

describe('social', () => {
  it('compara colecciones: lo que me falta y él tiene repetido, y al revés', () => {
    const mine = new Map([
      ['a', entry('a', 3)], // repetida mía que él no tiene
      ['b', entry('b', 1)],
      ['op', entry('op', 5, 'one-piece')], // otro juego: no cuenta
    ]);
    const theirs = [entry('b', 4), entry('c', 2), entry('d', 1)];
    const r = compareCollections(mine, theirs, 'pokemon');
    expect(r.theyCanGive.map((e) => e.cardId)).toEqual(['c']);
    expect(r.youCanGive.map((e) => e.cardId)).toEqual(['a']);
    expect(r.shared).toBe(1);
  });

  it('el muro solo enseña sobres con ilustración o mejor, con la mejor carta', () => {
    const rows: ActivityRow[] = [
      { id: 1, game_id: 'pokemon', expansion_id: 'x', expansion_name: 'X', opened_at: '2026-11-28T10:00:00Z', cards: [card('c', 'common'), card('r', 'rare', true)], profiles: { id: 'u', username: 'dani' } },
      { id: 2, game_id: 'pokemon', expansion_id: 'x', expansion_name: 'X', opened_at: '2026-11-28T09:00:00Z', cards: [card('h', 'ultra'), card('i', 'illustration'), card('s', 'special')], profiles: [{ id: 'u', username: 'dani' }] },
    ];
    const items = toActivity(rows);
    expect(items.length).toBe(1);
    expect(items[0].card.cardId).toBe('s');
    expect(items[0].extraHits).toBe(1);
    expect(items[0].user.username).toBe('dani');
  });

  it('tiempo relativo en español', () => {
    const now = Date.parse('2026-11-28T12:00:00Z');
    expect(timeAgo(now - 20_000, now)).toBe('ahora');
    expect(timeAgo(now - 5 * 60_000, now)).toBe('hace 5 min');
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe('hace 3 h');
    expect(timeAgo(now - 26 * 3_600_000, now)).toBe('ayer');
  });
});
