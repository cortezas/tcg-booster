/**
 * Interfaz común para los scripts de ingesta de cada juego.
 * Cada fuente descarga sus datos y los normaliza al modelo común
 * (ver src/app/core/models) en src/assets/data/<gameId>/:
 *   - sets.json             → Expansion[]
 *   - cards/<setId>.json    → Card[]
 */
import type { Card, Expansion } from '../../src/app/core/models';

export interface IngestOptions {
  /** Solo estas expansiones (ids). Vacío = todas. */
  only: string[];
  /** Vuelve a descargar aunque ya exista el archivo. */
  force: boolean;
}

export interface IngestSource {
  readonly gameId: string;
  fetchExpansions(): Promise<Expansion[]>;
  fetchCards(expansion: Expansion): Promise<Card[]>;
}
