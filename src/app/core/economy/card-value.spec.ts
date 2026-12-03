import { Card, PackConfig, RarityTier } from '../models';
import { CRAFT_FLOOR, CRAFT_SHARE, DUST_PER_PACK, MAX_PACKS, SHOP_FLOOR, SHOP_SHARE, expansionValues, niceRound, shopPrices } from './card-value';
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
    // Fabricar = 1,5 × el polvo de los V sobres, nunca por debajo del mínimo de su color.
    expect(h.craft).toBe(Math.max(CRAFT_FLOOR.hyper!, niceRound(CRAFT_SHARE * h.packsPerCard * DUST_PER_PACK)));
    expect(h.craft).toBeGreaterThanOrEqual(CRAFT_FLOOR.hyper!);
    // La especial no sale en ningún hueco: se fabrica al precio de su tier.
    expect(v.get('P')!.craft).toBe(CRAFT_COST.special);
  });

  it('la tienda cobra según lo que tardarías en sacar ese color en la expansión', () => {
    const cards = [...Array.from({ length: 10 }, (_, i) => card(`c${i}`, 'C')), card('u1', 'U'), card('h1', 'H')];
    const tier = (r: string): RarityTier => (({ C: 'common', U: 'ultra', H: 'hyper' }) as Record<string, RarityTier>)[r] ?? 'common';
    const config = (hyperWeight: number) =>
      ({ id: 't', name: 't', slots: [{ count: 5, weights: { C: 1 } }, { count: 1, weights: { U: 100 - hyperWeight, H: hyperWeight } }] }) as unknown as PackConfig;
    const easy = shopPrices(cards, config(10), tier);
    const hard = shopPrices(cards, config(0.1), tier);
    // Ultra en cada sobre: el con Hit cuesta lo mínimo.
    expect(easy.hit).toBe(SHOP_FLOOR.hit);
    // Leyenda = la hiper; cuanto más difícil, más cara (con la tasa de la hiper ya rebajada por TIER_RATE_SCALE).
    expect(hard.legend).toBeGreaterThan(easy.legend);
    expect(hard.legend).toBeGreaterThan(SHOP_SHARE * DUST_PER_PACK * 1000 * 0.9);
    // Sin especial, el Dorado asegura lo más alto que haya (la hiper): cuesta lo mismo que el Leyenda.
    expect(hard.gold).toBe(hard.legend);
  });

  it('sin nada de ese color en sus sobres, precio mínimo', () => {
    const cards = Array.from({ length: 10 }, (_, i) => card(`c${i}`, 'C'));
    const p = shopPrices(cards, { id: 't', name: 't', slots: [{ count: 5, weights: { C: 1 } }] } as unknown as PackConfig, tierOf);
    expect(p).toEqual({ hit: SHOP_FLOOR.hit, mega: SHOP_FLOOR.mega, gold: SHOP_FLOOR.gold, legend: SHOP_FLOOR.legend });
  });
});
