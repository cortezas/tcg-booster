import { CS2_RARITY_TIERS } from '../data/adapters/cs2/cs2-rarities';
import { createRng } from '../pack/rng';
import { contractFloat, contractFree, contractLadder, meanFloats, pickContractExpansion } from './contract';

/** Pesos de `cs2.pack-configs.json` (una caja = un objeto). */
const CS2 = { 'Grado militar': 0.7992, Restringido: 0.1598, Clasificado: 0.032, Encubierto: 0.010667, Excepcional: 0.0052 };
const cs2Tier = (r: string) => CS2_RARITY_TIERS[r];

describe('contratos', () => {
  it('CS2: los números del juego (10, 10, 10 y 5 Encubierto → ★)', () => {
    expect(contractLadder(CS2, cs2Tier, new Set(['Excepcional']))).toEqual([
      { from: 'Grado militar', to: 'Restringido', need: 10 },
      { from: 'Restringido', to: 'Clasificado', need: 10 },
      { from: 'Clasificado', to: 'Encubierto', need: 10 },
      { from: 'Encubierto', to: 'Excepcional', need: 5 },
    ]);
  });

  it('sin grupo, el ★ también pide 10', () => {
    expect(contractLadder(CS2, cs2Tier).at(-1)!.need).toBe(10);
  });

  it('cartas: manda el color y pide más si la siguiente sale mucho menos; no ofrece escalones imposibles', () => {
    const tier = (r: string) => ({ C: 'common', U: 'uncommon', R: 'rare', H: 'hyper', X: 'hyper' })[r] as never;
    // X es hiper pero sale más que H: va antes que H dentro de su color. U sale más que C pero es de un color mayor.
    const ladder = contractLadder({ C: 4, U: 5, R: 1, X: 0.04, H: 0.0001 }, tier);
    expect(ladder.map((r) => `${r.from}>${r.to}`)).toEqual(['C>U', 'U>R', 'R>X']);
    expect(ladder[1].need).toBe(10);
    expect(ladder[2].need).toBe(50);
  });

  it('las que no salen en sobres no entran en la escalera', () => {
    expect(contractLadder({ 'Grado militar': 1, Restringido: 0 }, cs2Tier)).toEqual([]);
  });

  it('copias libres: se queda siempre una (la StatTrak™ si la hay)', () => {
    expect(contractFree(1, 0)).toEqual({ normal: 0, reverse: 0 });
    expect(contractFree(5, 0)).toEqual({ normal: 4, reverse: 0 });
    expect(contractFree(5, 2)).toEqual({ normal: 3, reverse: 1 });
  });

  it('la caja de salida va por peso de lo que metes y salta las que no tienen esa rareza', () => {
    const inputs = [...Array(9).fill({ expansionId: 'a' }), { expansionId: 'b' }];
    const rng = createRng('contratos');
    const n = { a: 0, b: 0 } as Record<string, number>;
    for (let i = 0; i < 4000; i++) n[pickContractExpansion(inputs, () => true, rng)!]++;
    expect(n['a'] / 4000).toBeCloseTo(0.9, 1);
    expect(pickContractExpansion(inputs, (id) => id === 'b', rng)).toBe('b');
    expect(pickContractExpansion(inputs, () => false, rng)).toBeNull();
  });

  it('desgaste: media de las que tienen dato', () => {
    expect(contractFloat([0.1, 0.3, undefined])).toBeCloseTo(0.2, 6);
    expect(contractFloat([undefined])).toBeUndefined();
    const m = meanFloats([{ cards: [{ cardId: 'x', float: 0.2 }, { cardId: 'y' }] }, { cards: [{ cardId: 'x', float: 0.4 }] }]);
    expect(m.get('x')).toBeCloseTo(0.3, 6);
    expect(m.has('y')).toBeFalse();
  });
});
