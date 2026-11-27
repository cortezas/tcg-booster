import { CollectionEntry, GameId, PackOpening } from '../models';

export interface CardToAdd {
  cardId: string;
  gameId: GameId;
  expansionId: string;
}

/**
 * Interfaz común de persistencia de la colección.
 * Implementaciones: IndexedDbCollectionRepository (local, Dexie) y
 * SupabaseCollectionRepository (remota). Se elige por config (APP_CONFIG).
 */
export abstract class CollectionRepository {
  /** Todas las cartas del usuario. */
  abstract getAll(): Promise<CollectionEntry[]>;
  /**
   * Suma las cartas a la colección (una carta repetida en `cards` cuenta dos veces)
   * y devuelve las entradas resultantes de las cartas afectadas.
   */
  abstract addCards(cards: readonly CardToAdd[], obtainedAt: number): Promise<CollectionEntry[]>;
  /** Guarda un sobre abierto en el histórico. */
  abstract addOpening(opening: PackOpening): Promise<PackOpening>;
  /** Histórico de sobres, del más reciente al más antiguo. */
  abstract getOpenings(limit?: number): Promise<PackOpening[]>;
  abstract countOpenings(): Promise<number>;
  /** Borra toda la colección y el histórico. */
  abstract clear(): Promise<void>;
}
