import { Injectable } from '@angular/core';

import { CollectionEntry, GameId } from '../models';

export interface Attack {
  name: string;
  cost: string[];
  damage?: string;
  effect?: string;
}

export interface MarketPrice {
  /** Tendencia de Cardmarket (EUR). */
  trend: number | null;
  avg30: number | null;
  low: number | null;
  updated: string | null;
  /** Producto en Cardmarket (para enlazar). */
  productId: number | null;
  /** Tendencia del holo inverso (si existe esa versión). */
  reverseTrend: number | null;
}

/** Ficha detallada de una carta (TCGdex, en inglés). */
export interface CardInfo {
  illustrator: string | null;
  hp: number | null;
  types: string[];
  stage: string | null;
  attacks: Attack[];
  abilities: { name: string; effect: string }[];
  weaknesses: { type: string; value: string }[];
  retreat: number | null;
  effect: string | null;
  price: MarketPrice | null;
  /** ¿Existe versión holo inversa de esta carta? (null = no se sabe) */
  hasReverse: boolean | null;
}

interface TcgdexCardDetail {
  variants?: { reverse?: boolean } | null;
  variants_detailed?: { variantId?: string }[] | null;
  illustrator?: string;
  hp?: number;
  types?: string[];
  stage?: string;
  effect?: string;
  attacks?: { name: string; cost?: string[]; damage?: string | number; effect?: string }[];
  abilities?: { name: string; effect: string }[];
  weaknesses?: { type: string; value: string }[];
  retreat?: number;
  pricing?: {
    cardmarket?: {
      trend?: number | null;
      avg30?: number | null;
      low?: number | null;
      updated?: string;
      idProduct?: number;
      'trend-holo'?: number | null;
    } | null;
  } | null;
}

/** Desde aquí los archivos de precios guardan "rv" (existe holo inverso); antes, no se sabe. */
export const RV_SINCE = Date.parse('2026-11-28T13:40:00Z');

/**
 * ¿Tiene esta carta versión holo inversa? null = el archivo no lo sabe (sin datos fiables:
 * en XY/SM TCGdex da variantes "generated" que siempre dicen que no) → usar el PackConfig.
 */
export function reverseCheck(file: PriceFile | null | undefined): ((cardId: string) => boolean) | null {
  if (!file) return null;
  if ((file.v ?? 0) >= 3) {
    if (!file.noReverse) return null;
    const without = new Set(file.noReverse);
    return (id) => !without.has(id);
  }
  // v2 (o sin versión pero posterior a RV_SINCE): solo se descargó así hasta BW, con datos reales.
  if ((file.v ?? 0) >= 2 || Date.parse(file.updated) >= RV_SINCE) return (id) => !!file.prices[id]?.rv;
  return null;
}

export interface PriceFile {
  updated: string;
  /** 2 = guarda rv (existe holo inverso). 3 = además noReverse si los datos de variantes son fiables. */
  v?: number;
  /** Cartas sin versión holo inversa (solo con variantes reales de TCGdex). */
  noReverse?: string[];
  /** t = tendencia, a = media 30 días, r = holo inverso, rv = existe versión holo inversa. */
  prices: Record<string, { t: number; a?: number; r?: number; rv?: 1 }>;
}

/**
 * Detalle de carta en vivo desde la API de TCGdex (solo Pokémon de momento) y precios
 * pre-descargados por expansión (`assets/data/<game>/prices/<set>.json`, `npm run prices:pokemon`).
 * Todo con caché en memoria; el service worker cachea las respuestas para usarlas sin red.
 */
@Injectable({ providedIn: 'root' })
export class CardInfoService {
  private readonly info = new Map<string, Promise<CardInfo | null>>();
  private readonly priceFiles = new Map<string, Promise<PriceFile | null>>();

  /**
   * Ficha de una carta en el idioma pedido (si no existe en español, en inglés);
   * null si el juego no tiene API o no hay datos.
   */
  details(gameId: GameId, cardId: string, lang: 'es' | 'en' = 'es'): Promise<CardInfo | null> {
    if (gameId !== 'pokemon') return Promise.resolve(null);
    const key = `${lang}:${cardId}`;
    let p = this.info.get(key);
    if (!p) {
      const get = (l: string) =>
        fetch(`https://api.tcgdex.net/v2/${l}/cards/${encodeURIComponent(cardId)}`).then((r) =>
          r.ok ? (r.json() as Promise<TcgdexCardDetail>) : null,
        );
      p = get(lang)
        .then((d) => d ?? (lang === 'en' ? null : get('en')))
        .then((d) => (d ? toInfo(d) : null));
      // Si falla (sin red) no se cachea el error: se reintenta la próxima vez.
      p.catch(() => this.info.delete(key));
      this.info.set(key, p);
    }
    return p;
  }

  /** Precios de una expansión (null si aún no se han descargado). */
  prices(gameId: GameId, expansionId: string): Promise<PriceFile | null> {
    const key = `${gameId}/${expansionId}`;
    let p = this.priceFiles.get(key);
    if (!p) {
      p = fetch(`assets/data/${gameId}/prices/${encodeURIComponent(expansionId)}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<PriceFile>) : null))
        .catch(() => null);
      this.priceFiles.set(key, p);
    }
    return p;
  }

  /** Valor (EUR) de unas entradas: copias × tendencia. Cuenta también cuántas tienen precio. */
  async valueOf(entries: readonly CollectionEntry[]): Promise<CollectionValue> {
    const byExp = new Map<string, CollectionEntry[]>();
    for (const e of entries) {
      const key = `${e.gameId}/${e.expansionId}`;
      byExp.set(key, [...(byExp.get(key) ?? []), e]);
    }
    const files = await Promise.all(
      [...byExp.keys()].map(async (key) => {
        const [gameId, expansionId] = key.split('/') as [GameId, string];
        return [key, await this.prices(gameId, expansionId)] as const;
      }),
    );
    return sumValue(byExp, new Map(files));
  }
}

export interface CollectionValue {
  total: number;
  priced: number;
  cards: number;
  /** Las cartas que más valen (por copia), de más a menos. */
  top: { entry: CollectionEntry; price: number }[];
}

export function sumValue(
  byExp: ReadonlyMap<string, readonly CollectionEntry[]>,
  files: ReadonlyMap<string, PriceFile | null>,
): CollectionValue {
  let total = 0;
  let priced = 0;
  let cards = 0;
  const top: CollectionValue['top'] = [];
  for (const [key, entries] of byExp) {
    const prices = files.get(key)?.prices;
    for (const e of entries) {
      cards++;
      const price = prices?.[e.cardId];
      if (price?.t == null) continue;
      priced++;
      // Las copias en holo inverso valen su propio precio (si lo hay).
      const rev = Math.min(e.reverseCount ?? 0, e.count);
      const revPrice = price.r ?? price.t;
      total += price.t * (e.count - rev) + revPrice * rev;
      top.push({ entry: e, price: rev > 0 ? Math.max(price.t, revPrice) : price.t });
    }
  }
  top.sort((a, b) => b.price - a.price);
  return { total: Math.round(total * 100) / 100, priced, cards, top: top.slice(0, 5) };
}

function toInfo(d: TcgdexCardDetail): CardInfo {
  const cm = d.pricing?.cardmarket;
  return {
    illustrator: d.illustrator ?? null,
    hp: d.hp ?? null,
    types: d.types ?? [],
    stage: d.stage ?? null,
    effect: d.effect ?? null,
    attacks: (d.attacks ?? []).map((a) => ({
      name: a.name,
      cost: a.cost ?? [],
      damage: a.damage != null && a.damage !== '' ? String(a.damage) : undefined,
      effect: a.effect,
    })),
    abilities: d.abilities ?? [],
    weaknesses: d.weaknesses ?? [],
    retreat: d.retreat ?? null,
    price: cm
      ? {
          trend: cm.trend || cm['trend-holo'] || null,
          avg30: cm.avg30 ?? null,
          low: cm.low ?? null,
          updated: cm.updated ?? null,
          productId: cm.idProduct ?? null,
          reverseTrend: d.variants?.reverse && cm.trend && cm['trend-holo'] ? cm['trend-holo'] : null,
        }
      : null,
    // Variantes "generated" (XY, SM…): TCGdex no sabe si hay inverso.
    hasReverse:
      d.variants && !(d.variants_detailed ?? []).some((v) => v.variantId === 'generated') ? !!d.variants.reverse : null,
  };
}

/** "12,34 €" */
export function euros(n: number): string {
  return n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
}
