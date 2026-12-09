import { expansionsOf, uniqueTotal } from './shared-cards';
import SHARED from './shared-card-ids.json';

describe('cartas compartidas entre expansiones', () => {
  const [key, list] = Object.entries(SHARED as Record<string, string[]>).find(([k]) => k.startsWith('one-piece|'))!;
  const cardId = key.split('|')[1];

  it('una carta compartida cuenta en todas sus expansiones', () => {
    expect([...expansionsOf({ gameId: 'one-piece', cardId, expansionId: list[0] })].sort()).toEqual([...list].sort());
  });

  it('una carta normal cuenta solo en la suya', () => {
    expect(expansionsOf({ gameId: 'pokemon', cardId: 'zz-no-existe', expansionId: 'base1' })).toEqual(['base1']);
  });

  it('el total del juego no cuenta dos veces las compartidas', () => {
    const exps = list.map((id) => ({ id, totalCards: 100 }));
    const shared = Object.entries(SHARED as Record<string, string[]>).filter(
      ([k, v]) => k.startsWith('one-piece|') && v.filter((x) => list.includes(x)).length > 1,
    );
    const extra = shared.reduce((n, [, v]) => n + v.filter((x) => list.includes(x)).length - 1, 0);
    expect(uniqueTotal('one-piece', exps)).toBe(100 * list.length - extra);
  });
});
