import { Injectable, signal } from '@angular/core';

import { RarityTier } from '../models';
import { CRAFT_COST, DUST_VALUE, REVERSE_DUST_FACTOR } from './dust';

/** Lo que hace falta para saber el valor de una carta: su juego, expansión y rareza (y el tier, de respaldo). */
export interface ValueRef {
  gameId?: string;
  expansionId?: string;
  rarity?: string;
  tier: RarityTier;
}

type ValuesFile = Record<string, Record<string, Record<string, [number, number]>>>;

/**
 * Valor en polvo de cada carta según lo difícil que es sacarla en su expansión (`core/economy/card-value.ts`).
 * Lee `assets/data/card-values.json` (lo genera `npm run economy:values`, igual que la tabla `card_values` del
 * servidor) una vez al arrancar. Hasta que llega, o si la expansión no está, usa el precio por tier de siempre.
 * Los `computed` que lo usan se recalculan solos al cargar (`ready`).
 */
@Injectable({ providedIn: 'root' })
export class CardValuesService {
  private readonly data = signal<ValuesFile | null>(null);
  readonly ready = () => this.data() !== null;

  constructor() {
    if (typeof fetch === 'function') {
      fetch('assets/data/card-values.json')
        .then((r) => (r.ok ? (r.json() as Promise<ValuesFile>) : null))
        .then((d) => d && this.data.set(d))
        .catch(() => undefined);
    }
  }

  private find(ref: ValueRef): [number, number] | undefined {
    const d = this.data();
    if (!d || !ref.gameId || !ref.expansionId || ref.rarity === undefined) return undefined;
    return d[ref.gameId]?.[ref.expansionId]?.[ref.rarity];
  }

  /** Polvo que cuesta fabricar (comprar) la carta. */
  craft(ref: ValueRef): number {
    return this.find(ref)?.[0] ?? CRAFT_COST[ref.tier];
  }

  /** Polvo que da convertir una copia (`reverse`: holo inverso, ×1,5). */
  dust(ref: ValueRef, reverse = false): number {
    const v = this.find(ref)?.[1] ?? DUST_VALUE[ref.tier];
    return reverse ? Math.ceil(v * REVERSE_DUST_FACTOR) : v;
  }

  /** Precio sugerido en el mercadillo: la mitad de fabricarla. */
  suggested(ref: ValueRef): number {
    return Math.max(1, Math.round(this.craft(ref) / 2));
  }
}
