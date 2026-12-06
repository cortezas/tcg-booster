import cs2Config from './configs/cs2.pack-configs.json';
import { Card, PackConfigFile } from '../models';
import { CS2_RARITY_TIERS } from '../data/adapters/cs2/cs2-rarities';
import { cs2Float, wearOf } from './cs2-wear';
import { boostRule } from './pack-boost';
import { boostOdds, packOdds } from './pack-odds';
import { createPackOpener } from './pack-opener';
import { createRng } from './rng';

const config = (cs2Config as unknown as PackConfigFile).default;
const tierOf = (r: string) => CS2_RARITY_TIERS[r] ?? 'common';
const RARITIES = ['Grado militar', 'Restringido', 'Clasificado', 'Encubierto', 'Excepcional'];
const cards: Card[] = RARITIES.flatMap((rarity, r) =>
  Array.from({ length: 4 }, (_, i) => ({
    id: `c${r}-${i}`,
    expansionId: 'caja',
    number: String(i),
    name: `${rarity} ${i}`,
    rarity,
    imageSmall: '',
    imageLarge: '',
    supertype: 'Arma',
    // Los guantes (los dos últimos excepcionales) no tienen StatTrak.
    cs2: { weapon: 'Arma', skin: 'Skin', float: [0, 0.08] as [number, number], stattrak: !(rarity === 'Excepcional' && i >= 2) },
  })),
);

describe('cajas de CS2', () => {
  it('un objeto por caja, StatTrak cerca del 10 % y nunca en guantes', () => {
    const open = createPackOpener(cards, config, tierOf);
    let st = 0;
    const N = 20_000;
    for (let i = 0; i < N; i++) {
      const pulled = open(createRng(`s${i}`));
      expect(pulled.length).toBe(1);
      if (pulled[0].reverse) {
        st++;
        expect(pulled[0].card.cs2?.stattrak).toBeTrue();
      }
    }
    expect(st / N).toBeGreaterThan(0.09);
    expect(st / N).toBeLessThan(0.11);
  });

  it('×2 de las cajas: se vuelve a tirar si sale Grado militar (63,87 / 28,75 / 5,76 / 1,15 / 0,47 %)', () => {
    const base = packOdds(config, cards, tierOf);
    const boosted = boostOdds(base, boostRule('cs2'));
    const p = new Map(boosted.byRarity.map((o) => [o.rarity, o.p]));
    expect(p.get('Grado militar')!).toBeCloseTo(0.6387, 3);
    expect(p.get('Restringido')!).toBeCloseTo(0.2875, 3);
    expect(p.get('Clasificado')!).toBeCloseTo(0.0576, 3);
    expect(p.get('Encubierto')!).toBeCloseTo(0.0115, 3);
    expect(p.get('Excepcional')!).toBeCloseTo(0.0047, 3);
  });

  it('el float cae dentro del rango de la skin, es reproducible y da su desgaste', () => {
    for (let i = 0; i < 500; i++) {
      const f = cs2Float(`seed${i}`, 0, [0, 0.08]);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(0.08);
      expect(['RF', 'CN']).toContain(wearOf(f).code);
      expect(cs2Float(`seed${i}`, 0, [0, 0.08])).toBe(f);
    }
    expect(wearOf(0.5).code).toBe('DP');
    expect(wearOf(0.2).label).toBe('Algo desgastado');
  });
});
