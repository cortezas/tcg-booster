import { Card, PackConfig } from '../models';
import { countUnreachable, simulateCompletion } from './completion-sim';

const tierOf = (r: string) => (r === 'Rare' ? 'rare' : r === 'Uncommon' ? 'uncommon' : 'common') as 'common';

function makeCards(): Card[] {
  const card = (id: string, rarity: string): Card => ({
    id,
    expansionId: 't',
    number: id,
    name: id,
    rarity,
    imageSmall: '',
    imageLarge: '',
    supertype: 'Pokémon',
  });
  return [
    ...Array.from({ length: 20 }, (_, i) => card(`c${i}`, 'Common')),
    ...Array.from({ length: 10 }, (_, i) => card(`u${i}`, 'Uncommon')),
    ...Array.from({ length: 15 }, (_, i) => card(`r${i}`, 'Rare')),
  ];
}

const config: PackConfig = {
  id: 't',
  name: 'test',
  slots: [
    { label: 'C', count: 4, weights: { Common: 1 } },
    { label: 'U', count: 2, weights: { Uncommon: 1 } },
    { label: 'R', count: 1, weights: { Rare: 1 } },
  ],
};

describe('simulateCompletion', () => {
  it('es determinista y completa antes las comunes que las raras', () => {
    const a = simulateCompletion({ cards: makeCards(), config, rarityTier: tierOf, trials: 40, seed: 'x' });
    const b = simulateCompletion({ cards: makeCards(), config, rarityTier: tierOf, trials: 40, seed: 'x' });
    expect(a).toEqual(b);
    expect(a.total.capped).toBe(0);
    expect(a.byTier.common!.p50).toBeLessThan(a.byTier.rare!.p50);
    expect(a.total.p50).toBeGreaterThanOrEqual(a.byTier.rare!.p50);
    expect(a.half.p50).toBeLessThanOrEqual(a.total.p50);
  });

  it('detecta cartas que ningún slot puede sacar', () => {
    const cards = [...makeCards(), { ...makeCards()[0], id: 'x', rarity: 'Rare Ultra' }];
    expect(countUnreachable(cards, config)).toBe(1);
    const report = simulateCompletion({ cards, config, rarityTier: tierOf, trials: 3, cap: 200 });
    expect(report.unreachable).toBe(1);
    expect(report.total.capped).toBe(3);
  });
});
