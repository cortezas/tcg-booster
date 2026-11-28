import { Injectable, inject } from '@angular/core';

import { CatalogService } from '../data/catalog.service';
import { Expansion, GameId, PackConfig } from '../models';
import { godPackConfig, isGodPack } from './god-pack';
import { resolvePackConfig } from './pack-config.resolver';
import { openPack, PulledCard } from './pack-opener';
import { createRng, randomSeed } from './rng';

export interface OpenedPack {
  seed: string;
  expansion: Expansion;
  config: PackConfig;
  /** Orden físico del sobre (por slots). */
  cards: PulledCard[];
  /** Sobre dios (todas las cartas holo o mejor). */
  god: boolean;
}

/** Fachada Angular sobre la lógica pura de apertura de sobres. */
@Injectable({ providedIn: 'root' })
export class PackService {
  private readonly catalog = inject(CatalogService);

  configFor(gameId: GameId, expansion: Expansion): PackConfig {
    return resolvePackConfig(this.catalog.adapter(gameId).packConfigs, expansion);
  }

  async open(gameId: GameId, expansionId: string, seed = randomSeed()): Promise<OpenedPack> {
    const expansion = await this.catalog.expansion(gameId, expansionId);
    if (!expansion) throw new Error(`Expansión desconocida: ${expansionId}`);
    const adapter = this.catalog.adapter(gameId);
    const cards = await this.catalog.cards(gameId, expansionId);
    const base = this.configFor(gameId, expansion);
    const god = isGodPack(seed, adapter.packConfigs.godPack);
    const config = god ? godPackConfig(base, adapter.packConfigs.godPack!) : base;
    const pulled = openPack({
      cards,
      config,
      rng: createRng(seed),
      rarityTier: (r) => adapter.rarityTier(r),
    });
    return { seed, expansion, config, cards: pulled, god };
  }
}
