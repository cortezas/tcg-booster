import { RarityTier, tierScore } from '../models';
import { Rng } from '../pack/rng';

/**
 * Contratos (06-12-2026, como los de CS2): metes repetidas de una rareza y te llevas UNA de la rareza siguiente.
 *
 * - Armas (CS2): pueden ser de cajas distintas; el objeto sale de una de las cajas de las que has metido (más
 *   probable cuantas más armas de esa caja), con el desgaste medio de las que metes. 5 Encubierto → un ★.
 * - Cartas: todas de la misma expansión y la nueva sale de ella.
 * - Todas normales o todas inversas (StatTrak™); el resultado sale igual (salvo guantes: nunca StatTrak™).
 *
 * Cuántas hacen falta sale de las probabilidades del sobre: el doble de las que salen de la de abajo por cada una
 * de la de arriba (`2 × p(abajo) / p(arriba)`, redondeado), con un mínimo de 10 (5 si la de arriba vale por grupo, los ★). En CS2
 * da justo los números del juego (10, 10, 10 y 5). Un escalón que pida más de `CONTRACT_MAX` no se ofrece.
 */
export const CONTRACT_MIN = 10;
export const CONTRACT_MIN_GROUP = 5;
export const CONTRACT_MAX = 50;
/** Cuántas veces menos probable es el resultado que lo que metes (ver arriba). */
export const CONTRACT_RATIO = 2;

export interface ContractRung {
  from: string;
  to: string;
  /** Copias de `from` que hay que meter. */
  need: number;
}

/**
 * Escalera de rarezas de una expansión, de la más fácil a la más difícil: primero el color (`tierOf`) y dentro del
 * color, la que más sale. `perPack`: copias por sobre de cada rareza (las que no salen en sobres no entran).
 */
export function contractLadder(
  perPack: Readonly<Record<string, number>>,
  tierOf: (rarity: string) => RarityTier,
  grouped: ReadonlySet<string> = new Set(),
): ContractRung[] {
  const order = Object.keys(perPack)
    .filter((r) => perPack[r] > 0)
    .sort((a, b) => tierScore(tierOf(a)) - tierScore(tierOf(b)) || perPack[b] - perPack[a] || a.localeCompare(b));
  const rungs: ContractRung[] = [];
  for (let i = 0; i + 1 < order.length; i++) {
    const [from, to] = [order[i], order[i + 1]];
    const min = grouped.has(to) ? CONTRACT_MIN_GROUP : CONTRACT_MIN;
    const need = Math.max(min, Math.round((CONTRACT_RATIO * perPack[from]) / perPack[to]));
    if (need <= CONTRACT_MAX) rungs.push({ from, to, need });
  }
  return rungs;
}

/** Copias que se pueden meter en un contrato (se queda siempre 1, como al convertir: la inversa si la hay). */
export function contractFree(count: number, reverse: number): { normal: number; reverse: number } {
  return { normal: Math.max(0, count - reverse - (reverse > 0 ? 0 : 1)), reverse: Math.max(0, reverse - 1) };
}

/**
 * De qué expansión sale el resultado: al azar, con peso = copias metidas de cada una (solo las que tienen cartas de
 * la rareza de salida). Null si ninguna tiene.
 */
export function pickContractExpansion(inputs: readonly { expansionId: string }[], hasOutput: (expansionId: string) => boolean, rng: Rng): string | null {
  const weight = new Map<string, number>();
  for (const i of inputs) if (hasOutput(i.expansionId)) weight.set(i.expansionId, (weight.get(i.expansionId) ?? 0) + 1);
  const total = [...weight.values()].reduce((s, w) => s + w, 0);
  if (total === 0) return null;
  let x = rng.next() * total;
  for (const [id, w] of weight) {
    x -= w;
    if (x < 0) return id;
  }
  return [...weight.keys()].pop()!;
}

/** Desgaste del resultado: la media del de las armas que metes (las que no tienen dato no cuentan). */
export function contractFloat(floats: readonly (number | undefined)[]): number | undefined {
  const known = floats.filter((f): f is number => typeof f === 'number' && Number.isFinite(f));
  if (!known.length) return undefined;
  return Math.min(0.9999, Math.max(0, known.reduce((s, f) => s + f, 0) / known.length));
}

/** Desgaste medio de cada carta en un historial de aperturas (para el desgaste de las que metes en el contrato). */
export function meanFloats(openings: readonly { cards: readonly { cardId: string; float?: number }[] }[]): Map<string, number> {
  const acc = new Map<string, [number, number]>();
  for (const o of openings) {
    for (const c of o.cards) {
      if (typeof c.float !== 'number') continue;
      const a = acc.get(c.cardId) ?? [0, 0];
      acc.set(c.cardId, [a[0] + c.float, a[1] + 1]);
    }
  }
  return new Map([...acc].map(([id, [s, n]]) => [id, s / n]));
}
