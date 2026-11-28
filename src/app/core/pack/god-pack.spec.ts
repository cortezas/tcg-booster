import { Card, PackConfigFile } from '../models';
import { pokemonRarityTier } from '../data/adapters/pokemon/pokemon-rarities';
import packConfigsJson from './configs/pokemon.pack-configs.json';
import sv035Json from '../../../assets/data/pokemon/cards/sv03.5.json';
import base1Json from '../../../assets/data/pokemon/cards/base1.json';
import { godPackConfig, isGodPack } from './god-pack';
import { openPack } from './pack-opener';
import { packSize } from './pack-config.resolver';
import { createRng } from './rng';

const file = packConfigsJson as unknown as PackConfigFile;
const god = file.godPack!;

describe('sobre dios', () => {
  it('sale ~1 de cada 2000 y es reproducible por semilla', () => {
    let hits = 0;
    const N = 200_000;
    for (let i = 0; i < N; i++) if (isGodPack(`s${i}`, god)) hits++;
    expect(hits / N).toBeCloseTo(god.chance, 3);
    expect(isGodPack('s1', god)).toBe(isGodPack('s1', god));
    expect(isGodPack('x', undefined)).toBeFalse();
  });

  it('todas las cartas son holo o mejor, mismo tamaño y sin reverse', () => {
    for (const [cards, base] of [
      [sv035Json as Card[], file.eras['SV']],
      [base1Json as Card[], file.eras['WOTC']],
    ] as const) {
      const config = godPackConfig(base, god);
      expect(packSize(config)).toBe(packSize(base));
      for (let i = 0; i < 50; i++) {
        const pack = openPack({ cards, config, rng: createRng(`g${i}`), rarityTier: pokemonRarityTier });
        for (const p of pack) {
          expect(['common', 'uncommon', 'rare']).not.toContain(p.tier);
          expect(p.reverse).toBeFalse();
        }
      }
    }
  });
});
