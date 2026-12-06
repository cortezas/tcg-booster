import { PackOpening, RarityTier, tierScore } from '../models';

/**
 * Resumen de un sobre con lo único que necesitan el pase y los retos diarios (XP, holo, ultra, nuevas). Con cuenta lo
 * calcula el servidor (`my_opening_digests`): antes la app se bajaba todos los sobres de la temporada con sus cartas al
 * arrancar (hasta 6.600 sobres, decenas de MB) y eso saturaba la base de datos (06-12-2026).
 */
export interface OpeningDigest {
  id?: number;
  openedAt: number;
  gameId: string;
  kind?: PackOpening['kind'];
  /** Cartas nuevas (no las tenías antes del sobre). */
  newCards: number;
  /** Holo o mejor. */
  holo: number;
  /** Ultra o mejor. */
  ultra: number;
  /** Especial o mejor. */
  big: number;
}

export function digestOf(o: Pick<PackOpening, 'id' | 'openedAt' | 'cards' | 'kind' | 'gameId'>): OpeningDigest {
  let newCards = 0;
  let holo = 0;
  let ultra = 0;
  let big = 0;
  for (const c of o.cards) {
    const t = tierScore(c.tier as RarityTier);
    if (c.isNew) newCards++;
    if (t >= tierScore('holo')) holo++;
    if (t >= tierScore('ultra')) ultra++;
    if (t >= tierScore('special')) big++;
  }
  return {
    ...(o.id !== undefined ? { id: o.id } : {}),
    openedAt: o.openedAt,
    gameId: o.gameId,
    ...(o.kind ? { kind: o.kind } : {}),
    newCards,
    holo,
    ultra,
    big,
  };
}

/** Fila compacta de `my_opening_digests`: [id, opened_at (ms), game_id, kind, nuevas, holo, ultra, especial+]. */
export type DigestRow = [number, number, string, string | null, number, number, number, number];

export function fromDigestRow(r: DigestRow): OpeningDigest {
  return {
    id: Number(r[0]),
    openedAt: Number(r[1]),
    gameId: r[2],
    ...(r[3] ? { kind: r[3] as PackOpening['kind'] } : {}),
    newCards: Number(r[4]),
    holo: Number(r[5]),
    ultra: Number(r[6]),
    big: Number(r[7]),
  };
}
