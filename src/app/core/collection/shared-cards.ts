import SHARED from './shared-card-ids.json';

/** Cartas con el mismo id en varias expansiones (`npm run data:shared` lo regenera). */
const shared = SHARED as Record<string, readonly string[]>;

/**
 * Expansiones en las que cuenta una carta de la colección: la suya y, si es una carta compartida (reimpresión, jugador
 * en dos ligas…), también las demás donde sale. Así el % de fuera coincide con el de dentro de la expansión.
 */
export function expansionsOf(e: { gameId: string; cardId: string; expansionId: string }): readonly string[] {
  const list = shared[`${e.gameId}|${e.cardId}`];
  if (!list) return [e.expansionId];
  return list.includes(e.expansionId) ? list : [e.expansionId, ...list];
}

/**
 * Cartas distintas de un juego entre esas expansiones: la suma de `totalCards` cuenta dos veces las compartidas, y la
 * colección las guarda una vez (si no, el % del juego nunca llegaría a 100).
 */
export function uniqueTotal(gameId: string, expansions: readonly { id: string; totalCards: number }[]): number {
  const ids = new Set(expansions.map((e) => e.id));
  let total = expansions.reduce((n, e) => n + e.totalCards, 0);
  const prefix = `${gameId}|`;
  for (const [key, list] of Object.entries(shared)) {
    if (!key.startsWith(prefix)) continue;
    const n = list.filter((x) => ids.has(x)).length;
    if (n > 1) total -= n - 1;
  }
  return total;
}
