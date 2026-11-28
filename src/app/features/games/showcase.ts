import { PackOpening, RarityTier } from '../../core/models';
import { ShowcaseCard } from '../../core/data/showcase';
import { pullScore } from '../../core/pack/pack-opener';
import { FanCard } from '../../shared/components/card-fan/card-fan.component';

/**
 * Mejores cartas del usuario en un juego, sacadas del histórico de sobres
 * (que ya guarda rareza, tier e imagen: no hace falta cargar expansiones).
 * Sin repetir carta; a igual valor, la más reciente.
 */
export function bestPulls(openings: readonly PackOpening[], gameId: string, limit = 9): FanCard[] {
  const seen = new Set<string>();
  return openings
    .filter((o) => o.gameId === gameId)
    .flatMap((o) => o.cards.map((c) => ({ c, at: o.openedAt })))
    .sort((a, b) => pullScore(b.c) - pullScore(a.c) || b.at - a.at)
    .filter(({ c }) => !seen.has(c.cardId) && !!seen.add(c.cardId))
    .slice(0, limit)
    .map(({ c }) => ({ key: c.cardId, card: { name: c.name, imageSmall: c.imageSmall }, tier: c.tier }));
}

export function showcaseFan(trio: readonly ShowcaseCard[], tierOf: (rarity: string) => RarityTier): FanCard[] {
  return trio.map((c) => ({ key: c.id, card: c, tier: tierOf(c.rarity) }));
}

/**
 * Tríos para el abanico. Con cartas propias: de 3 en 3 por orden de valor, colocadas
 * [2ª, 1ª, 3ª] para que la mejor quede en el centro; si faltan, se completan con las
 * del escaparate. Sin cartas propias: los tríos del escaparate.
 */
export function fanTrios(mine: readonly FanCard[], showcase: FanCard[][]): FanCard[][] {
  if (!mine.length) return showcase;
  const filler = showcase.flat().filter((s) => !mine.some((m) => m.key === s.key));
  const trios: FanCard[][] = [];
  for (let i = 0; i < mine.length; i += 3) {
    const t = mine.slice(i, i + 3);
    while (t.length < 3 && filler.length) t.push(filler.shift()!);
    if (t.length === 3) trios.push([t[1], t[0], t[2]]);
  }
  return trios;
}
