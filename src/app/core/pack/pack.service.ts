import { Injectable, inject } from '@angular/core';

import { CardInfoService, reverseCheck } from '../data/card-info.service';
import { CatalogService } from '../data/catalog.service';
import { Expansion, GameId, PackConfig, RARITY_TIER_ORDER, RarityTier, tierScore } from '../models';
import { godPackConfig, isGodPack } from './god-pack';
import { resolvePackConfig } from './pack-config.resolver';
import { boostedPack, boostRule, packHitChance, serialsFor } from './pack-boost';
import { cs2Float } from './cs2-wear';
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
  /**
   * Sobre premium (mínimo holo) en una expansión SIN cartas de nivel holo (p. ej. Escarlata y Púrpura): no se asegura
   * nada (sería asegurar una ultra, que es el Sobre con Hit de 10.000) y lleva doble de probabilidad de hit.
   */
  premiumBoost?: boolean;
}

/** Fachada Angular sobre la lógica pura de apertura de sobres. */
@Injectable({ providedIn: 'root' })
export class PackService {
  private readonly catalog = inject(CatalogService);
  private readonly cardInfo = inject(CardInfoService);

  /** Probabilidad de hit (ultra o mejor) de un sobre normal de esta expansión: decide pity y hits de la caja. */
  async hitChance(gameId: GameId, expansionId: string): Promise<number> {
    const expansion = await this.catalog.expansion(gameId, expansionId);
    if (!expansion) return 1;
    const adapter = this.catalog.adapter(gameId);
    const cards = await this.catalog.cards(gameId, expansionId);
    return packHitChance(this.configFor(gameId, expansion), cards, (r) => adapter.rarityTier(r));
  }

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
    options: {
      forceHit?: boolean;
      boost?: boolean;
      /** Lo mínimo asegurado; 'top' = la rareza más alta que tenga la expansión (sobre Leyenda de la tienda). */
      minTier?: RarityTier | 'top';
      /** Sobres normales en uno (Jumbo = 2, Mega = 3): el doble o triple de cartas. */
      packs?: number;
    } = {},
  ): Promise<OpenedPack> {
    const expansion = await this.catalog.expansion(gameId, expansionId);
    if (!expansion) throw new Error(`Expansión desconocida: ${expansionId}`);
    const adapter = this.catalog.adapter(gameId);
    const cards = await this.catalog.cards(gameId, expansionId);
    const base = this.configFor(gameId, expansion);
    // Sobre dios solo con la semilla del sobre (o sus sobres extra "#2"), nunca con las que se prueban para forzar un hit
    // ("~n"): si no, al buscar un hit en Anime/Cómics (hits rarísimos) 1 de cada ~15 era un sobre dios (05-12-2026).
    const godFor = (s: string) => !s.includes('~') && isGodPack(s, adapter.packConfigs.godPack);
    const generateOne = (s: string) => {
      const god = godFor(s);
      const config = god ? godPackConfig(base, adapter.packConfigs.godPack!) : base;
      return openPack({ cards, config, rng: createRng(s), rarityTier: (r) => adapter.rarityTier(r) });
    };
    const n = Math.max(1, Math.floor(options.packs ?? 1));
    // Varios sobres en uno: semillas derivadas, así sigue siendo reproducible con la semilla guardada.
    const generate = (s: string) =>
      n === 1 ? generateOne(s) : Array.from({ length: n }, (_, k) => generateOne(k ? `${s}#${k + 1}` : s)).flat();
    let min: RarityTier | undefined;
    let premiumBoost = false;
    if (options.minTier === 'holo' && !cards.some((c) => adapter.rarityTier(c.rarity) === 'holo')) {
      // Premium sin holos en la expansión: doble de hit en lugar de una ultra asegurada.
      options = { ...options, minTier: undefined, boost: true };
      premiumBoost = true;
    }
    // ×2 de las cajas de CS2: se vuelve a tirar si sale Grado militar (no si no hay ultra, como en los sobres).
    if (options.boost && !options.minTier && boostRule(gameId).minTier !== 'ultra') options = { ...options, minTier: boostRule(gameId).minTier };
    if (options.minTier === 'top') {
      const best = Math.max(...cards.map((c) => tierScore(adapter.rarityTier(c.rarity))));
      min = RARITY_TIER_ORDER.find((t) => tierScore(t) === best) ?? 'ultra';
    } else {
      min = options.minTier;
    }
    // Si la rareza pedida no sale nunca en los sobres de esta expansión, se baja un nivel (hasta ultra): pagado es pagado.
    let boosted = boostedPack(seed, generate, { ...options, minTier: min });
    if (min) {
      const has = (t: RarityTier) => boosted.cards.some((c) => tierScore(c.tier) >= tierScore(t));
      const lower = RARITY_TIER_ORDER.filter((t) => tierScore(t) < tierScore(min!) && tierScore(t) >= tierScore('ultra')).reverse();
      for (const t of lower) {
        if (has(min)) break;
        min = t;
        boosted = boostedPack(seed, generate, { ...options, minTier: t });
      }
    }
    seed = boosted.seed;
    const god = godFor(seed);
    const config = god ? godPackConfig(base, adapter.packConfigs.godPack!) : base;
    const serials = serialsFor(seed, boosted.cards);
    const pulled = boosted.cards.map((p, i) => {
      const range = p.card.cs2?.float;
      // Armas de CS2: desgaste propio de cada objeto (reproducible con la semilla).
      const extra = { ...(serials[i] ? { serial: serials[i] } : {}), ...(range ? { float: cs2Float(seed, i, range) } : {}) };
      return Object.keys(extra).length ? { ...p, ...extra } : p;
    });
    // Sin versión holo inversa real (dato de TCGdex en los precios), sale normal.
    const noReverse = await this.cardsWithoutReverse(gameId, expansionId);
    const fixed = noReverse ? pulled.map((p) => (p.reverse && noReverse(p.card.id) ? { ...p, reverse: false } : p)) : pulled;
    return { seed, expansion, config, cards: fixed, god, ...(premiumBoost ? { premiumBoost } : {}) };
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
