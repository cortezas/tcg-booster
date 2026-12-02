import { PulledCardRecord } from '../../core/models';
import { pullScore, revealOrder } from '../../core/pack/pack-opener';

/** Carta de un lado del duelo (la mía viene del sobre recién abierto; la del rival, de su sobre guardado). */
export interface DuelCard {
  cardId: string;
  name: string;
  imageSmall: string;
  tier: PulledCardRecord['tier'];
  reverse: boolean;
  price: number | null;
}

export type PairResult = 'win' | 'lose' | 'tie';

export interface DuelPair {
  mine: DuelCard | null;
  theirs: DuelCard | null;
  result: PairResult;
}

/**
 * Duelo cara a cara (fase 8): los dos sobres de peor a mejor, por parejas. Cada pareja la gana la carta mejor
 * (`pullScore`); si empatan, la que más vale. Es solo espectáculo: **el duelo lo gana la mejor carta** (como ahora; el
 * resultado oficial lo da el servidor con `submit_duel`).
 */
export function duelPairs(mine: readonly DuelCard[], theirs: readonly DuelCard[]): DuelPair[] {
  const a = revealOrder(mine, (c) => c);
  const b = revealOrder(theirs, (c) => c);
  const n = Math.max(a.length, b.length);
  return Array.from({ length: n }, (_, i) => {
    const m = a[i] ?? null;
    const t = b[i] ?? null;
    return { mine: m, theirs: t, result: compare(m, t) };
  });
}

function compare(m: DuelCard | null, t: DuelCard | null): PairResult {
  if (!m && !t) return 'tie';
  if (!t) return 'win';
  if (!m) return 'lose';
  const d = pullScore(m) - pullScore(t) || (m.price ?? 0) - (t.price ?? 0);
  return d > 0 ? 'win' : d < 0 ? 'lose' : 'tie';
}

/** Quién gana el duelo: la mejor carta de cada uno (si empatan, el valor total). */
export function duelWinner(mine: readonly DuelCard[], theirs: readonly DuelCard[]): PairResult {
  const best = (cards: readonly DuelCard[]) => Math.max(-1, ...cards.map((c) => pullScore(c)));
  const value = (cards: readonly DuelCard[]) => cards.reduce((s, c) => s + (c.price ?? 0), 0);
  const d = best(mine) - best(theirs) || value(mine) - value(theirs);
  return d > 0 ? 'win' : d < 0 ? 'lose' : 'tie';
}
