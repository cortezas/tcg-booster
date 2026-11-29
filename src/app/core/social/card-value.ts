import { PriceFile } from '../data/card-info.service';
import { PulledCardRecord } from '../models';
import { pullScore } from '../pack/pack-opener';

/** Carta sacada con su expansión (para buscar su precio). */
export interface PulledWithExpansion {
  card: PulledCardRecord;
  expansionId: string;
}

export interface ValuedPull extends PulledWithExpansion {
  /** Precio de mercado en € (holo inverso si lo es), o null si no hay. */
  price: number | null;
}

/** Precio de una carta sacada: el del holo inverso/foil si salió así y existe; si no, el normal. */
export function pullPrice(card: PulledCardRecord, file: PriceFile | null | undefined): number | null {
  const p = file?.prices[card.cardId];
  if (!p) return null;
  return (card.reverse && p.r ? p.r : p.t) || null;
}

/**
 * Clave para ordenar "mejor carta": primero las que tienen precio (por precio), después por rareza.
 * Así, en los juegos con precios gana la carta que más vale y en los demás la más rara.
 */
export function valueKey(v: { card: PulledCardRecord; price: number | null }): number {
  return v.price !== null ? 1_000 + v.price : pullScore(v.card);
}

/** La de más valor de una lista (por precio si lo hay; si no, por rareza). */
export function bestByValue(pulls: readonly PulledWithExpansion[], files: ReadonlyMap<string, PriceFile | null>): ValuedPull | null {
  let best: ValuedPull | null = null;
  for (const p of pulls) {
    const v = { ...p, price: pullPrice(p.card, files.get(p.expansionId)) };
    if (!best || valueKey(v) > valueKey(best)) best = v;
  }
  return best;
}
