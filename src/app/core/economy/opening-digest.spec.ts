import { PackOpening, PulledCardRecord, RarityTier } from '../models';
import { addDigestToDay, addToDay, EMPTY_DAY } from './daily-challenges';
import { digestOf, fromDigestRow } from './opening-digest';
import { digestXp, packXp } from './season';

const card = (tier: RarityTier, isNew = false): PulledCardRecord =>
  ({ cardId: `${tier}-${Math.random()}`, name: 'x', rarity: tier, tier, reverse: false, isNew, imageSmall: '' }) as PulledCardRecord;

const openings: Pick<PackOpening, 'id' | 'openedAt' | 'cards' | 'kind' | 'gameId'>[] = [
  { id: 1, openedAt: 1, gameId: 'pokemon', cards: [card('common', true), card('rare'), card('holo', true), card('ultra')] },
  { id: 2, openedAt: 2, gameId: 'one-piece', kind: 'daily', cards: [card('special', true), card('hyper'), card('illustration')] },
  { id: 3, openedAt: 3, gameId: 'pokemon', kind: 'box', cards: [] },
];

describe('opening-digest', () => {
  it('la XP del resumen es la misma que la del sobre entero', () => {
    for (const o of openings) expect(digestXp(digestOf(o))).toBe(packXp(o));
  });

  it('los retos del día suman lo mismo con el resumen', () => {
    let a = EMPTY_DAY;
    let b = EMPTY_DAY;
    for (const o of openings) {
      a = addToDay(a, o);
      b = addDigestToDay(b, digestOf(o));
    }
    expect({ ...b, games: [...b.games] }).toEqual({ ...a, games: [...a.games] });
  });

  it('lee la fila compacta del servidor', () => {
    expect(fromDigestRow([7, 1700000000000, 'pokemon', 'daily', 2, 3, 1, 0])).toEqual({
      id: 7,
      openedAt: 1700000000000,
      gameId: 'pokemon',
      kind: 'daily',
      newCards: 2,
      holo: 3,
      ultra: 1,
      big: 0,
    });
    expect(fromDigestRow([8, 5, 'mtg', null, 0, 0, 0, 0]).kind).toBeUndefined();
  });
});
