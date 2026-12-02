import { RarityTier } from '../../core/models';
import { DuelCard, duelPairs, duelWinner } from './duel-pairs';

const c = (id: string, tier: RarityTier, price: number | null = null): DuelCard => ({ cardId: id, name: id, imageSmall: '', tier, reverse: false, price });

describe('duel-pairs', () => {
  it('empareja de peor a mejor y decide cada pareja por rareza (y si empatan, por precio)', () => {
    const mine = [c('m3', 'ultra', 5), c('m1', 'common', 0.1), c('m2', 'rare', 1)];
    const theirs = [c('t1', 'common', 0.2), c('t3', 'holo', 2), c('t2', 'rare', 1)];
    const pairs = duelPairs(mine, theirs);
    expect(pairs.map((p) => [p.mine?.cardId, p.theirs?.cardId])).toEqual([
      ['m1', 't1'],
      ['m2', 't2'],
      ['m3', 't3'],
    ]);
    expect(pairs.map((p) => p.result)).toEqual(['lose', 'tie', 'win']);
  });

  it('el duelo lo gana la mejor carta, aunque se pierdan más parejas', () => {
    const mine = [c('a', 'common'), c('b', 'common'), c('c', 'hyper')];
    const theirs = [c('x', 'rare'), c('y', 'holo'), c('z', 'special')];
    expect(duelPairs(mine, theirs).filter((p) => p.result === 'lose').length).toBe(2);
    expect(duelWinner(mine, theirs)).toBe('win');
    expect(duelWinner(theirs, mine)).toBe('lose');
  });

  it('con sobres de distinto tamaño, las cartas que sobran ganan su pareja', () => {
    const pairs = duelPairs([c('a', 'common'), c('b', 'rare')], [c('x', 'common')]);
    expect(pairs.length).toBe(2);
    expect(pairs[1].theirs).toBeNull();
    expect(pairs[1].result).toBe('win');
  });
});
