import type { Card, Expansion } from '../../../src/app/core/models';
import type { IngestSource } from '../ingest-source';

/**
 * TODO(one-piece): implementar contra https://optcgapi.com
 *  - GET /api/allSets/            → sets
 *  - GET /api/sets/{set_id}/      → cartas de un set
 * Normalizar a Expansion/Card y reutilizar el runner de ingest-pokemon.ts
 * (rate limit + checkpoints).
 */
export class OnePieceSource implements IngestSource {
  readonly gameId = 'one-piece';

  async fetchExpansions(): Promise<Expansion[]> {
    throw new Error('OnePieceSource aún no implementado');
  }

  async fetchCards(_expansion: Expansion): Promise<Card[]> {
    throw new Error('OnePieceSource aún no implementado');
  }
}
