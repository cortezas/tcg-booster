import { Card, PackConfig, RarityTier } from '../models';
import { boostOdds, expansionAbbr, oddsText, packOdds } from './pack-odds';

function card(id: string, rarity: string): Card {
  return { id, rarity, name: id } as Card;
}

const TIERS: Record<string, RarityTier> = { C: 'common', R: 'rare', H: 'holo', U: 'ultra' };
const tierOf = (r: string) => TIERS[r];

describe('packOdds', () => {
  const cards = [card('c1', 'C'), card('c2', 'C'), card('r1', 'R'), card('h1', 'H'), card('u1', 'U')];
  const config: PackConfig = {
    id: 't',
    name: 't',
    slots: [
      { count: 3, weights: { C: 1 } },
      { count: 1, weights: { R: 50, H: 40, U: 10 } },
    ],
  };

  it('calcula la probabilidad de al menos una de cada nivel por sobre', () => {
    const { atLeast } = packOdds(config, cards, tierOf);
    const p = Object.fromEntries(atLeast.map((o) => [o.tier, o.p]));
    expect(p['rare']).toBeCloseTo(1, 6);
    expect(p['holo']).toBeCloseTo(0.5, 2);
    // TIER_RATE_SCALE no toca la ultra: 10 % del hueco.
    expect(p['ultra']).toBeCloseTo(0.1, 2);
  });

  it('suma varios huecos como sorteos independientes', () => {
    const two: PackConfig = { ...config, slots: [{ count: 2, weights: { R: 90, U: 10 } }] };
    const ultra = packOdds(two, cards, tierOf).atLeast.find((o) => o.tier === 'ultra')!;
    expect(ultra.p).toBeCloseTo(1 - 0.9 * 0.9, 6);
  });

  it('con doble de hits: segunda oportunidad si el sobre no trae ultra', () => {
    const odds = boostOdds(packOdds(config, cards, tierOf));
    const p = Object.fromEntries(odds.atLeast.map((o) => [o.tier, o.p]));
    // Ultra: 0,1 + 0,9 × 0,1. Holo o más: 0,1 + 0,9 × 0,1 + 0,81 × (0,4 / 0,9).
    expect(p['ultra']).toBeCloseTo(0.19, 6);
    expect(p['holo']).toBeCloseTo(0.55, 6);
    expect(p['rare']).toBeCloseTo(1, 6);
    expect(odds.byRarity.find((o) => o.rarity === 'U')!.p).toBeCloseTo(0.19, 6);
    expect(odds.byRarity.find((o) => o.rarity === 'H')!.p).toBeCloseTo(0.4, 6);
  });

  it('da la probabilidad por rareza, de peor a mejor', () => {
    const { byRarity } = packOdds(config, cards, tierOf);
    expect(byRarity.map((o) => o.rarity)).toEqual(['C', 'R', 'H', 'U']);
  });

  it('escribe las probabilidades y las abreviaturas', () => {
    expect(oddsText(1)).toBe('En cada sobre');
    expect(oddsText(1 / 3)).toBe('1 de cada 3');
    expect(oddsText(0.4)).toBe('1 de cada 2,5');
    expect(oddsText(1 / 140)).toBe('1 de cada 140');
    expect(expansionAbbr('Llama Obsidiana')).toBe('LO');
    expect(expansionAbbr('Scarlet & Violet 151')).toBe('SV1');
    expect(expansionAbbr('151')).toBe('151');
    expect(expansionAbbr('Base')).toBe('BA');
  });
});
