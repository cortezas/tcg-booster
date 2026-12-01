import { Card, RarityTier } from '../../core/models';
import { PriceFile } from '../../core/data/card-info.service';
import { RevealItem } from './components/reveal-item';
import { summaryStats } from './summary-stats';

function item(id: string, tier: RarityTier, isNew: boolean, reverse = false): RevealItem {
  return { pulled: { card: { id, name: id, rarity: tier } as Card, tier, reverse } as RevealItem['pulled'], isNew };
}

describe('summaryStats', () => {
  it('cuenta nuevas, repetidas, polvo, valor y XP', () => {
    const items = [item('a', 'common', true), item('b', 'common', false), item('c', 'holo', false, true), item('d', 'ultra', true)];
    const prices = { prices: { a: { t: 0.1 }, d: { t: 12, r: 0 } } } as unknown as PriceFile;
    const s = summaryStats(items, 1, prices);
    expect(s.best?.pulled.card.id).toBe('d');
    expect(s.newCount).toBe(2);
    expect(s.dupes).toBe(2);
    // común 2 + holo inverso ceil(20 × 1,5) = 30
    expect(s.dust).toBe(32);
    expect(s.value).toBeCloseTo(12.1, 5);
    // 10 por sobre + 2 nuevas + 25 de la ultra
    expect(s.xp).toBe(37);
  });

  it('sin precios el valor es null', () => {
    expect(summaryStats([item('a', 'common', true)], 1, null).value).toBeNull();
  });
});
