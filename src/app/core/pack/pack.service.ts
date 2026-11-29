import { Injectable, inject } from '@angular/core';

import { CardInfoService, reverseCheck } from '../data/card-info.service';
import { CatalogService } from '../data/catalog.service';
import { Expansion, GameId, PackConfig, RarityTier } from '../models';
import { godPackConfig, isGodPack } from './god-pack';
import { resolvePackConfig } from './pack-config.resolver';
import { boostedPack, serialsFor } from './pack-boost';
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
  private readonly cardInfo = inject(CardInfoService);

  configFor(gameId: GameId, expansion: Expansion): PackConfig {
    return resolvePackConfig(this.catalog.adapter(gameId).packConfigs, expansion);
  }

  /**
   * `forceHit`: el sobre trae ultra o mejor seguro (hit garantizado o caja). `boost`: doble de probabilidad (eventos).
   */
  async open(
    gameId: GameId,
    expansionId: string,
    seed = randomSeed(),
    options: { forceHit?: boolean; boost?: boolean; minTier?: RarityTier } = {},
  ): Promise<OpenedPack> {
    const expansion = await this.catalog.expansion(gameId, expansionId);
    if (!expansion) throw new Error(`Expansión desconocida: ${expansionId}`);
    const adapter = this.catalog.adapter(gameId);
    const cards = await this.catalog.cards(gameId, expansionId);
    const base = this.configFor(gameId, expansion);
    const generate = (s: string) => {
      const god = isGodPack(s, adapter.packConfigs.godPack);
      const config = god ? godPackConfig(base, adapter.packConfigs.godPack!) : base;
      return openPack({ cards, config, rng: createRng(s), rarityTier: (r) => adapter.rarityTier(r) });
    };
    const boosted = boostedPack(seed, generate, options);
    seed = boosted.seed;
    const god = isGodPack(seed, adapter.packConfigs.godPack);
    const config = god ? godPackConfig(base, adapter.packConfigs.godPack!) : base;
    const serials = serialsFor(seed, boosted.cards);
    const pulled = boosted.cards.map((p, i) => (serials[i] ? { ...p, serial: serials[i] } : p));
    // Sin versión holo inversa real (dato de TCGdex en los precios), sale normal.
    const noReverse = await this.cardsWithoutReverse(gameId, expansionId);
    const fixed = noReverse ? pulled.map((p) => (p.reverse && noReverse(p.card.id) ? { ...p, reverse: false } : p)) : pulled;
    return { seed, expansion, config, cards: fixed, god };
  }

  /**
   * Función "esta carta NO tiene holo inverso", o null si no se sabe (sin precios o
   * descargados antes de que el script guardara ese dato).
   */
  private async cardsWithoutReverse(gameId: GameId, expansionId: string): Promise<((id: string) => boolean) | null> {
    // Como mucho 2,5 s: con mala cobertura no se bloquea el sobre (si no llega, se usan las reglas del sobre).
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500));
    const file = await Promise.race([this.cardInfo.prices(gameId, expansionId).catch(() => null), timeout]);
    const has = reverseCheck(file);
    return has ? (id) => !has(id) : null;
  }
}
