import { PriceFile } from '../../core/data/card-info.service';
import { DUST_VALUE, REVERSE_DUST_FACTOR } from '../../core/economy/dust';
import { XP } from '../../core/economy/season';
import { PulledCardRecord, tierScore } from '../../core/models';
import { pullScore } from '../../core/pack/pack-opener';
import { pullPrice } from '../../core/social/card-value';
import { RevealItem } from './components/reveal-item';

/** Números del panel del resumen (ordenador): mejor carta, valor, repetidas, polvo si se convierten y XP del pase. */
export interface SummaryStats {
  best: RevealItem | null;
  newCount: number;
  dupes: number;
  /** Polvo si conviertes las repetidas de este resumen (las que ya tenías). */
  dust: number;
  /** Valor de mercado en € (null si la expansión no tiene precios). */
  value: number | null;
  /** XP del pase "en bruto" (sin el tope diario), igual que `packXp`. */
  xp: number;
}

export function summaryStats(
  items: readonly RevealItem[],
  packs: number,
  prices: PriceFile | null | undefined,
  /** Polvo por copia según su expansión (`CardValuesService.dust`); sin él, el del tier. */
  dustOf: (item: RevealItem) => number = (i) => DUST_VALUE[i.pulled.tier],
): SummaryStats {
  let best: RevealItem | null = null;
  let dust = 0;
  let value: number | null = null;
  let xp = packs * XP.pack;
  for (const item of items) {
    const { pulled } = item;
    if (!best || pullScore(pulled) > pullScore(best.pulled)) best = item;
    if (item.isNew) xp += XP.newCard;
    else {
      const v = dustOf(item);
      dust += pulled.reverse ? Math.ceil(v * REVERSE_DUST_FACTOR) : v;
    }
    const s = tierScore(pulled.tier);
    if (s >= tierScore('special')) xp += XP.bigHit;
    else if (s >= tierScore('ultra')) xp += XP.hit;
    const price = pullPrice({ cardId: pulled.card.id, reverse: pulled.reverse } as PulledCardRecord, prices);
    if (price !== null) value = (value ?? 0) + price;
  }
  const newCount = items.filter((i) => i.isNew).length;
  return { best, newCount, dupes: items.length - newCount, dust, value, xp };
}
