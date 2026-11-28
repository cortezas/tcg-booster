import { PackOpening, PulledCardRecord, RarityTier } from '../../core/models';
import { FanCard } from '../../shared/components/card-fan/card-fan.component';
import { bestPulls, fanTrios } from './showcase';

const rec = (cardId: string, tier: RarityTier, reverse = false): PulledCardRecord => ({
  cardId,
  name: cardId,
  rarity: tier,
  tier,
  reverse,
  isNew: true,
  imageSmall: `${cardId}.webp`,
});

const opening = (gameId: 'pokemon' | 'one-piece', openedAt: number, cards: PulledCardRecord[]): PackOpening => ({
  gameId,
  expansionId: 'x',
  expansionName: 'X',
  openedAt,
  seed: 's',
  cards,
});

const fan = (key: string): FanCard => ({ key, card: { name: key, imageSmall: '' }, tier: 'holo' });

describe('portada: bestPulls / fanTrios', () => {
  it('ordena por valor, sin repetir carta y solo del juego pedido', () => {
    const best = bestPulls(
      [
        opening('pokemon', 2, [rec('a', 'common'), rec('b', 'hyper'), rec('c', 'holo')]),
        opening('pokemon', 1, [rec('b', 'hyper'), rec('d', 'special')]),
        opening('one-piece', 3, [rec('z', 'hyper')]),
      ],
      'pokemon',
    );
    expect(best.map((c) => c.key)).toEqual(['b', 'd', 'c', 'a']);
  });

  it('pone la mejor en el centro y completa con el escaparate', () => {
    const showcase = [[fan('s1'), fan('s2'), fan('s3')]];
    expect(fanTrios([fan('b'), fan('d')], showcase)[0].map((c) => c.key)).toEqual(['d', 'b', 's1']);
    expect(fanTrios([], showcase)).toBe(showcase);
  });
});
