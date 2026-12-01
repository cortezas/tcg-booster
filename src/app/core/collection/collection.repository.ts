import { CollectionEntry, GameId, PackOpening, RarityTier } from '../models';
import type { DustItem, Wallet } from '../economy/dust';
import type { CardMark } from './tcg-db';
import type { LocalImportResult } from './local-import';

export interface CardToAdd {
  cardId: string;
  gameId: GameId;
  expansionId: string;
  /** Copia en holo inverso. */
  reverse?: boolean;
}

/**
 * Interfaz común de persistencia de la colección.
 * Implementaciones: IndexedDbCollectionRepository (local, Dexie) y
 * SupabaseCollectionRepository (remota). Se elige por config (APP_CONFIG).
 */
export abstract class CollectionRepository {
  /**
   * Se llama una vez antes de la carga inicial. La implementación remota sube aquí la
   * colección local del dispositivo (primer login). Devuelve cuánto importó, o null.
   */
  prepare(): Promise<LocalImportResult | null> {
    return Promise.resolve(null);
  }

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
  /** Sobres que cuentan para el límite diario abiertos hoy (sin el sobre del día). */
  abstract countPacksToday(): Promise<number>;
  /** Sobres abiertos desde una fecha (epoch ms), del más reciente al más antiguo. */
  abstract getOpeningsSince(since: number): Promise<PackOpening[]>;
  /** Solo en local (en Supabase lo hace la función SQL del premio): suma polvo. */
  abstract addDust(amount: number): Promise<Wallet>;
  /** ¿Ya hay sobre del día para esa fecha local ("AAAA-MM-DD")? */
  abstract hasDaily(day: string): Promise<boolean>;
  /** Borra toda la colección y el histórico. */
  abstract clear(): Promise<void>;

  // ── Favoritas y deseos ──
  abstract getMarks(): Promise<CardMark[]>;
  abstract setMark(mark: CardMark, on: boolean): Promise<void>;

  // ── Polvo ──
  abstract getWallet(): Promise<Wallet>;
  /**
   * Convierte repetidas en polvo (siempre deja 1 copia de cada carta).
   * Devuelve el monedero y las entradas afectadas.
   */
  abstract dustDuplicates(items: readonly DustItem[]): Promise<{ wallet: Wallet; entries: CollectionEntry[] }>;
  /** Compra una carta con polvo (+1 copia). Lanza `InsufficientDustError` si no llega. */
  abstract craft(card: CardToAdd, tier: RarityTier): Promise<{ wallet: Wallet; entry: CollectionEntry }>;
}

export class InsufficientDustError extends Error {
  constructor() {
    super('No tienes polvo suficiente.');
  }
}
