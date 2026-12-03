import { Card, PackConfig, RarityTier } from '../models';
import { DUST_PER_PACK, MAX_PACKS, expansionValues, niceRound } from './card-value';
import { CRAFT_COST } from './dust';

const card = (id: string, rarity: string): Card => ({ id, expansionId: 'e', number: id, name: id, rarity, imageSmall: '', imageLarge: '', supertype: '' }) as Card;
const tierOf = (r: string): RarityTier => (({ C: 'common', R: 'rare', H: 'hyper', P: 'special' }) as Record<string, RarityTier>)[r] ?? 'common';

describe('valor por dificultad (card-value)', () => {
  it('redondea como en una tienda', () => {
    expect(niceRound(3)).toBe(5);
    expect(niceRound(42)).toBe(40);
    expect(niceRound(11_234)).toBe(11_000);
    expect(niceRound(648_000)).toBe(650_000);
  });

  it('la carta más difícil vale más; el polvo por sobre es el mismo en todas; sin sobre, precio del tier', () => {
    const cards = [...Array.from({ length: 10 }, (_, i) => card(`c${i}`, 'C')), card('r1', 'R'), card('r2', 'R'), card('h1', 'H'), card('p1', 'P')];
    const config: PackConfig = {
      id: 't',
      name: 't',
      slots: [
        { count: 5, weights: { C: 1 } },
        { count: 1, weights: { R: 99, H: 1 } },
      ],
    } as unknown as PackConfig;
    const v = new Map(expansionValues(cards, config, tierOf).map((r) => [r.rarity, r]));
    // Común: 10 cartas, 5 copias por sobre → 1 de cada 2 sobres.
    expect(v.get('C')!.packsPerCard).toBeCloseTo(2, 5);
    const h = v.get('H')!;
    expect(h.packsPerCard).toBeGreaterThan(v.get('R')!.packsPerCard);
    // 13 cartas salen en sobres (10 C + 2 R + 1 H): convertir = DUST_PER_PACK × V / 13.
    expect(h.dust).toBe(Math.round((DUST_PER_PACK * Math.min(h.packsPerCard, MAX_PACKS)) / 13));
    // De media, un sobre da DUST_PER_PACK (± redondeos).
    const perPack = [...v.values()].reduce((s, r) => s + r.perPack * r.dust, 0);
    expect(Math.abs(perPack - DUST_PER_PACK)).toBeLessThan(DUST_PER_PACK * 0.1);
    expect(h.craft).toBeGreaterThan(v.get('R')!.craft);
    // La especial no sale en ningún hueco: se fabrica al precio de su tier.
    expect(v.get('P')!.craft).toBe(CRAFT_COST.special);
  });
});
