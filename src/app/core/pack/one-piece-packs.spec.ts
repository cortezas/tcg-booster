import { Card, Expansion, PackConfigFile } from '../models';
import { onePieceRarityTier } from '../data/adapters/one-piece/one-piece-rarities';
import configsJson from './configs/one-piece.pack-configs.json';
import setsJson from '../../../assets/data/one-piece/sets.json';
import op01Json from '../../../assets/data/one-piece/cards/OP-01.json';
import prb01Json from '../../../assets/data/one-piece/cards/PRB-01.json';
import { countUnreachable } from './completion-sim';
import { openPack } from './pack-opener';
import { packSize, resolvePackConfig } from './pack-config.resolver';
import { createRng } from './rng';

const configs = configsJson as unknown as PackConfigFile;
const sets = setsJson as Expansion[];

describe('One Piece: sobres', () => {
  it('cada expansión resuelve su config y todas las rarezas de OP-01 y PRB-01 pueden salir', () => {
    for (const s of sets) expect(resolvePackConfig(configs, s).slots.length).toBeGreaterThan(0);
    const op01 = sets.find((s) => s.id === 'OP-01')!;
    const prb01 = sets.find((s) => s.id === 'PRB-01')!;
    expect(countUnreachable(op01Json as Card[], resolvePackConfig(configs, op01))).toBe(0);
    expect(countUnreachable(prb01Json as Card[], resolvePackConfig(configs, prb01))).toBe(0);
  });

  it('un booster tiene 12 cartas, sin repetir, y la última es rara o mejor', () => {
    const op01 = sets.find((s) => s.id === 'OP-01')!;
    const config = resolvePackConfig(configs, op01);
    expect(packSize(config)).toBe(12);
    for (let i = 0; i < 200; i++) {
      const pack = openPack({ cards: op01Json as Card[], config, rng: createRng(`op${i}`), rarityTier: onePieceRarityTier });
      expect(pack.length).toBe(12);
      expect(new Set(pack.map((p) => p.card.id)).size).toBe(12);
      expect(['common', 'uncommon']).not.toContain(pack[11].tier);
    }
  });
});
