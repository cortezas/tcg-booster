import { Card, PackConfig, PackConfigFile, tierScore } from '../models';
import { pokemonRarityTier } from '../data/adapters/pokemon/pokemon-rarities';
import packConfigsJson from './configs/pokemon.pack-configs.json';
import base1Json from '../../../assets/data/pokemon/cards/base1.json';
import sv3pt5Json from '../../../assets/data/pokemon/cards/sv03.5.json';
import { createRng } from './rng';
import { packSize, resolvePackConfig } from './pack-config.resolver';
import { openPack, PulledCard, revealOrder, slotProbabilities } from './pack-opener';

const configs = packConfigsJson as unknown as PackConfigFile;
const base1 = base1Json as Card[];
const sv3pt5 = sv3pt5Json as Card[];
const SV = configs.eras['SV'];
const WOTC = configs.eras['WOTC'];

function open(cards: Card[], config: PackConfig, seed: string | number): PulledCard[] {
  return openPack({ cards, config, rng: createRng(seed), rarityTier: pokemonRarityTier });
}

/** Abre `packs` sobres con una única secuencia aleatoria sembrada. */
function openMany(cards: Card[], config: PackConfig, packs: number, seed = 'dist'): PulledCard[][] {
  const rng = createRng(seed);
  return Array.from({ length: packs }, () =>
    openPack({ cards, config, rng, rarityTier: pokemonRarityTier }),
  );
}

/**
 * Comprueba que la frecuencia observada de cada rareza en un slot está
 * a menos de 4,5 desviaciones típicas de la esperada (binomial).
 */
function expectSlotDistribution(
  packs: PulledCard[][],
  config: PackConfig,
  slotIndex: number,
  cards: Card[],
): void {
  const expected = slotProbabilities(config.slots[slotIndex], cards, pokemonRarityTier);
  const counts: Record<string, number> = {};
  let n = 0;
  for (const pack of packs) {
    for (const p of pack.filter((x) => x.slotIndex === slotIndex)) {
      counts[p.card.rarity] = (counts[p.card.rarity] ?? 0) + 1;
      n++;
    }
  }
  for (const rarity of Object.keys(counts)) {
    expect(expected[rarity]).withContext(`rareza inesperada ${rarity}`).toBeDefined();
  }
  for (const [rarity, prob] of Object.entries(expected)) {
    const observed = (counts[rarity] ?? 0) / n;
    const sigma = Math.sqrt((prob * (1 - prob)) / n);
    expect(Math.abs(observed - prob))
      .withContext(`slot ${slotIndex} ${rarity}: observado ${observed.toFixed(4)} vs ${prob.toFixed(4)}`)
      .toBeLessThan(4.5 * sigma + 1e-9);
  }
}

describe('createRng', () => {
  it('es determinista para la misma semilla y devuelve valores en [0, 1)', () => {
    const a = createRng('seed-123');
    const b = createRng('seed-123');
    for (let i = 0; i < 1000; i++) {
      const x = a.next();
      expect(x).toBe(b.next());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('produce secuencias distintas con semillas distintas', () => {
    const a = createRng('a');
    const b = createRng('b');
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });
});

describe('resolvePackConfig', () => {
  const file: PackConfigFile = {
    gameId: 'test',
    default: { id: 'default', name: 'd', slots: [{ count: 1, weights: { Common: 1 } }] },
    eras: {
      SV: { id: 'sv', name: 'sv', slots: [{ count: 1, weights: { Common: 1 } }] },
      EMPTY: { id: 'empty', name: 'e', slots: [] },
    },
    expansions: { special: { id: 'special', name: 's', slots: [{ count: 2, weights: { Rare: 1 } }] } },
  };

  it('prioriza override de expansión > era > genérico', () => {
    expect(resolvePackConfig(file, { id: 'special', era: 'SV' }).id).toBe('special');
    expect(resolvePackConfig(file, { id: 'sv1', era: 'SV' }).id).toBe('sv');
    expect(resolvePackConfig(file, { id: 'x', era: 'UNKNOWN' }).id).toBe('default');
    expect(resolvePackConfig(file, { id: 'x' }).id).toBe('default');
  });

  it('salta configs sin slots', () => {
    expect(resolvePackConfig(file, { id: 'x', era: 'EMPTY' }).id).toBe('default');
  });

  it('todas las eras del JSON real tienen slots válidos', () => {
    for (const [era, config] of Object.entries({ default: configs.default, ...configs.eras })) {
      expect(config.slots.length).withContext(era).toBeGreaterThan(0);
      for (const slot of config.slots) {
        expect(slot.count).withContext(era).toBeGreaterThan(0);
        expect(Object.values(slot.weights).some((w) => w > 0)).withContext(era).toBeTrue();
      }
    }
  });
});

describe('openPack', () => {
  it('es reproducible: misma semilla → mismo sobre', () => {
    const a = open(sv3pt5, SV, 'reproducible');
    const b = open(sv3pt5, SV, 'reproducible');
    expect(a.map((p) => p.card.id)).toEqual(b.map((p) => p.card.id));
    expect(a.map((p) => p.reverse)).toEqual(b.map((p) => p.reverse));
  });

  it('semillas distintas producen sobres distintos', () => {
    const ids = new Set(
      Array.from({ length: 20 }, (_, i) =>
        open(sv3pt5, SV, `s${i}`)
          .map((p) => p.card.id)
          .join(','),
      ),
    );
    expect(ids.size).toBeGreaterThan(15);
  });

  it('respeta el tamaño de sobre de cada era', () => {
    expect(open(sv3pt5, SV, 1).length).toBe(packSize(SV));
    expect(packSize(SV)).toBe(10);
    expect(open(base1, WOTC, 1).length).toBe(11);
  });

  it('no repite la misma carta (con el mismo acabado) dentro de un sobre', () => {
    for (const pack of openMany(base1, WOTC, 500, 'dupes')) {
      const keys = pack.map((p) => `${p.card.id}|${p.reverse}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('cada slot solo saca rarezas de su tabla de pesos', () => {
    for (const pack of openMany(sv3pt5, SV, 500, 'slots')) {
      for (const p of pack) {
        const slot = SV.slots[p.slotIndex];
        expect(Object.keys(slot.weights)).toContain(p.card.rarity);
      }
    }
  });

  it('marca reverse solo en los slots y rarezas configurados', () => {
    for (const pack of openMany(sv3pt5, SV, 500, 'reverse')) {
      for (const p of pack) {
        const slot = SV.slots[p.slotIndex];
        const shouldBeReverse = slot.reverseFor?.includes(p.card.rarity) ?? false;
        expect(p.reverse).toBe(shouldBeReverse);
      }
      // Slot de rara (último) nunca es reverse
      expect(pack.at(-1)!.reverse).toBeFalse();
    }
  });

  describe('distribución de rarezas (20.000 sobres con semilla)', () => {
    const PACKS = 20_000;

    it('151 (SV): todas las tablas de pesos se cumplen', () => {
      const packs = openMany(sv3pt5, SV, PACKS, 'sv-dist');
      SV.slots.forEach((_, i) => expectSlotDistribution(packs, SV, i, sv3pt5));
    });

    it('151 (SV): ~20 % Double Rare y ~7 % Ultra Rare en el slot de rara', () => {
      const packs = openMany(sv3pt5, SV, PACKS, 'sv-rare');
      const rareSlot = packs.map((p) => p.at(-1)!.card.rarity);
      const ratio = (r: string) => rareSlot.filter((x) => x === r).length / PACKS;
      expect(ratio('Double Rare')).toBeCloseTo(0.2, 1);
      expect(ratio('Ultra Rare')).toBeCloseTo(0.07, 1);
    });

    it('Base Set (WOTC): ~1/3 de holos en el slot de rara', () => {
      const packs = openMany(base1, WOTC, PACKS, 'wotc');
      WOTC.slots.forEach((_, i) => expectSlotDistribution(packs, WOTC, i, base1));
      const holos = packs.filter((p) => p.at(-1)!.card.rarity === 'Rare Holo').length;
      expect(holos / PACKS).toBeCloseTo(1 / 3, 1);
    });
  });

  describe('fallback cuando faltan rarezas', () => {
    it('ignora rarezas inexistentes y renormaliza (config SV sobre Base Set)', () => {
      // Base Set no tiene Double Rare/Ultra Rare/IR/SIR/Hyper: solo deben salir C/U/R.
      const rareSlot = SV.slots.length - 1;
      expect(slotProbabilities(SV.slots[rareSlot], base1)).toEqual({ Rare: 1 });
      for (const pack of openMany(base1, SV, 300, 'fallback')) {
        for (const p of pack) {
          expect(['Common', 'Uncommon', 'Rare']).toContain(p.card.rarity);
        }
      }
    });

    it('usa la lista fallback si ninguna rareza del slot existe', () => {
      const config: PackConfig = {
        id: 't',
        name: 't',
        slots: [{ count: 3, weights: { 'Mega Hyper Rare': 1 }, fallback: ['Nope', 'Uncommon'] }],
      };
      const pack = open(base1, config, 'fb');
      expect(pack.every((p) => p.card.rarity === 'Uncommon')).toBeTrue();
    });

    it('sin rarezas ni respaldo, usa el color más bajo de la expansión (nunca cualquier carta)', () => {
      const config: PackConfig = { id: 't', name: 't', slots: [{ count: 5, weights: { Nope: 1 } }] };
      // Expansión sin comunes (como Yu-Gi-Oh! RA05): antes salían híper en los huecos de comunes.
      const noCommons = sv3pt5.filter((c) => !['Common', 'Uncommon'].includes(c.rarity));
      const low = Math.min(...noCommons.map((c) => tierScore(pokemonRarityTier(c.rarity))));
      for (let i = 0; i < 50; i++) {
        const pack = open(noCommons, config, `low${i}`);
        expect(pack.length).toBe(5);
        expect(pack.every((p) => tierScore(p.tier) === low)).toBeTrue();
      }
    });

    it('devuelve un sobre vacío si la expansión no tiene cartas', () => {
      expect(open([], SV, 'empty')).toEqual([]);
    });
  });
});

describe('revealOrder', () => {
  it('deja las cartas más valiosas para el final', () => {
    for (const pack of openMany(sv3pt5, SV, 200, 'reveal')) {
      const ordered = revealOrder(pack);
      expect(ordered.length).toBe(pack.length);
      const bestTier = Math.max(...pack.map((p) => tierScore(p.tier)));
      const lastTier = tierScore(ordered.at(-1)!.tier);
      expect(lastTier).toBe(bestTier);
    }
  });
});

describe('TIER_RATE_SCALE (ajuste de economía)', () => {
  it('baja el peso de especial e hiper y lo reparte en el resto del slot', () => {
    const slot = { count: 1, weights: { Rare: 50, 'Special Illustration Rare': 25, 'Hyper Rare': 25 } };
    const cards = ['Rare', 'Special Illustration Rare', 'Hyper Rare'].map((rarity, i) => ({ id: `c${i}`, rarity }) as never);
    const raw = slotProbabilities(slot, cards);
    const scaled = slotProbabilities(slot, cards, pokemonRarityTier);
    expect(scaled['Special Illustration Rare']).toBeLessThan(raw['Special Illustration Rare']);
    expect(scaled['Hyper Rare']).toBeLessThan(raw['Hyper Rare']);
    expect(scaled['Rare']).toBeGreaterThan(raw['Rare']);
  });
});
