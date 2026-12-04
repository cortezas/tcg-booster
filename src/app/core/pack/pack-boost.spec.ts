import { boostedPack, boxMinHits, hasHit, packHitChance, packsSinceHit, PITY_LIMIT, pityApplies, serialsFor } from './pack-boost';
import { Card, PackConfig, RarityTier } from '../models';

const pack = (...tiers: RarityTier[]) => tiers.map((tier) => ({ tier }));

describe('hit garantizado y numeradas', () => {
  it('cuenta los sobres seguidos sin hit desde el más reciente', () => {
    const o = (t: RarityTier) => ({ cards: [{ tier: t }] }) as never;
    expect(packsSinceHit([o('common'), o('rare'), o('ultra'), o('common')])).toBe(2);
    expect(packsSinceHit(Array.from({ length: 50 }, () => o('common')))).toBe(PITY_LIMIT);
  });

  it('forceHit siempre devuelve un sobre con hit (si existe alguno)', () => {
    let i = 0;
    const gen = () => (++i % 7 === 0 ? pack('common', 'ultra') : pack('common', 'rare'));
    const r = boostedPack('x', gen, { forceHit: true });
    expect(hasHit(r.cards)).toBeTrue();
    expect(r.seed).not.toBe('x');
  });

  it('sin modificadores devuelve el sobre tal cual', () => {
    const r = boostedPack('x', () => pack('common'));
    expect(r.seed).toBe('x');
  });

  it('las numeradas solo salen en hits y son reproducibles', () => {
    let found = 0;
    for (let s = 0; s < 400; s++) {
      const serials = serialsFor(`s${s}`, pack('common', 'rare', 'ultra'));
      expect(serials[0]).toBeUndefined();
      expect(serials[1]).toBeUndefined();
      if (serials[2]) {
        found++;
        expect(serials[2]).toBeGreaterThanOrEqual(1);
        expect(serials[2]).toBeLessThanOrEqual(10);
      }
      expect(serialsFor(`s${s}`, pack('common', 'rare', 'ultra'))).toEqual(serials);
    }
    expect(found).toBeGreaterThan(3);
  });

  it('pity y caja solo donde los hits salen solos (Anime/Cómics no)', () => {
    const tiers: Record<string, RarityTier> = { C: 'common', U: 'ultra', H: 'hyper' };
    const cards = ['C', 'U', 'H'].map((r) => ({ id: r, rarity: r }) as Card);
    const cfg = (u: number): PackConfig => ({ id: 'x', name: 'x', slots: [{ count: 1, weights: { C: 100 - u, U: u } }] });
    const tierOf = (r: string) => tiers[r];
    const normal = packHitChance(cfg(30), cards, tierOf);
    expect(normal).toBeCloseTo(0.3, 5);
    expect(pityApplies(normal)).toBeTrue();
    expect(boxMinHits(normal)).toBe(4);
    const rare = packHitChance(cfg(0.4), cards, tierOf);
    expect(pityApplies(rare)).toBeFalse();
    expect(boxMinHits(rare)).toBe(0);
  });
});
