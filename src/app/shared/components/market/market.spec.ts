import { dealIds, listingFlag, priceMode } from './market';

describe('market (fase 13)', () => {
  it('marca el flag según lo que tienes', () => {
    expect(listingFlag({ mine: true, owned: 3 })).toBe('mine');
    expect(listingFlag({ mine: false, owned: 0 })).toBe('need');
    expect(listingFlag({ mine: false, owned: 2 })).toBe('have');
  });

  it('dice si te llega el polvo', () => {
    expect(priceMode(1200, 5000, false)).toBe('buy');
    expect(priceMode(1200, 800, false)).toBe('short');
    expect(priceMode(1200, 0, true)).toBe('own');
  });

  it('detecta chollos contra el sugerido de cada carta (su expansión)', () => {
    const ls = [
      { id: 1, tier: 'hyper' as const, price: 20000, suggested: 300000 },
      { id: 2, tier: 'hyper' as const, price: 20000, suggested: 15000 },
      { id: 3, tier: 'ultra' as const, price: 1000, suggested: 2000 },
      { id: 4, tier: 'ultra' as const, price: 1300, suggested: 2000 },
    ];
    expect([...dealIds(ls)]).toEqual([1, 3]);
  });

  it('sin sugerido usa el del tier', () => {
    expect(dealIds([{ id: 1, tier: 'common', price: 1 }]).has(1)).toBeTrue();
  });
});
