import { Card, PackConfig, RarityTier } from '../models';
import { MAX_PACKS, expansionValues, niceRound } from './card-value';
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

  it('la carta más difícil vale más; convertir = sobres / 4; sin sobre, precio del tier', () => {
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
    expect(v.get('C')!.dust).toBe(1);
    const h = v.get('H')!;
    expect(h.packsPerCard).toBeGreaterThan(v.get('R')!.packsPerCard);
    expect(h.dust).toBe(Math.round(Math.min(h.packsPerCard, MAX_PACKS) / 4));
    expect(h.craft).toBeGreaterThan(v.get('R')!.craft);
    // La especial no sale en ningún hueco: se fabrica al precio de su tier.
    expect(v.get('P')!.craft).toBe(CRAFT_COST.special);
  });
});
