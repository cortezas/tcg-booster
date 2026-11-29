import { bestByValue, pullPrice } from './card-value';
import { PriceFile } from '../data/card-info.service';
import { PulledCardRecord } from '../models';

const card = (cardId: string, tier: PulledCardRecord['tier'], reverse = false) =>
  ({ cardId, name: cardId, rarity: '', tier, reverse, isNew: false, imageSmall: '' }) as PulledCardRecord;

describe('mejor carta por valor', () => {
  const file: PriceFile = { updated: '', prices: { a: { t: 2 }, b: { t: 40, r: 55 }, c: { t: 0.5 } } };

  it('gana la que más vale aunque sea menos rara', () => {
    const best = bestByValue(
      [
        { card: card('a', 'hyper'), expansionId: 'x' },
        { card: card('b', 'rare'), expansionId: 'x' },
      ],
      new Map([['x', file]]),
    );
    expect(best?.card.cardId).toBe('b');
    expect(best?.price).toBe(40);
  });

  it('usa el precio del holo inverso si salió así', () => {
    expect(pullPrice(card('b', 'rare', true), file)).toBe(55);
  });

  it('sin precios, gana la más rara', () => {
    const best = bestByValue(
      [
        { card: card('q', 'rare'), expansionId: 'y' },
        { card: card('w', 'special'), expansionId: 'y' },
      ],
      new Map([['y', null]]),
    );
    expect(best?.card.cardId).toBe('w');
    expect(best?.price).toBeNull();
  });
});
