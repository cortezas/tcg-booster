import type { Card, Expansion } from '../../../src/app/core/models';
import type { IngestSource } from '../ingest-source';

/**
 * TODO(dragon-ball-fw): Dragon Ball Super Card Game Fusion World no tiene API pública estable.
 * Opciones: parsear la lista oficial de cartas o mantener un JSON a mano.
 */
export class DragonBallFwSource implements IngestSource {
  readonly gameId = 'dragon-ball-fw';

  async fetchExpansions(): Promise<Expansion[]> {
    throw new Error('DragonBallFwSource aún no implementado');
  }

  async fetchCards(_expansion: Expansion): Promise<Card[]> {
    throw new Error('DragonBallFwSource aún no implementado');
  }
}
