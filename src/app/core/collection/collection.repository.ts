import { CollectionEntry, GameId, PackOpening, RarityTier } from '../models';
import type { DustItem, Wallet } from '../economy/dust';
import type { CardMark } from './tcg-db';
import { digestOf, OpeningDigest } from '../economy/opening-digest';
import type { LocalImportResult } from './local-import';
import type { ShopTarget } from '../economy/shop';
import type { Grading } from '../grading/grading';
import type { GambleFeedItem, GambleMode, GambleSpin } from '../economy/gamble';

/** Fabricar con el valor de su expansión: la rareza (servidor) y el precio ya calculado (local). */
export interface CraftOptions {
  rarity?: string;
  cost?: number;
}

/** Copias que se meten en un contrato (de las libres: siempre se queda 1). */
export interface ContractInput {
  cardId: string;
  normal: number;
  reverse: number;
}

/** Rareza que se mete y la que sale (el servidor comprueba que la de salida vale más). */
export interface ContractRarities {
  from: string;
  to: string;
}

/** Los contratos aún no están en el servidor (falta la migración con su función). */
export class ContractsUnavailableError extends Error {
  constructor() {
    super('contracts_unavailable');
  }
}

/** Mandar a tasar una copia (fase 2 de la tasación). `price`: lo que cobra el almacén local (el servidor lo calcula). */
export interface GradingInput {
  cardId: string;
  gameId: GameId;
  expansionId: string;
  tier: RarityTier;
  rarity: string;
  express: boolean;
  price: number;
}

/** La tasación no está disponible (con cuenta, falta la migración `*_grading.sql`). */
export class GradingUnavailableError extends Error {
  constructor() {
    super('La tasación aún no está disponible');
  }
}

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
  /**
   * Los últimos sobres SIN sus cartas (`cards` vacío): para saber qué expansiones abriste (portada, tienda) sin bajar
   * el JSON de cada sobre. Por defecto, los completos.
   */
  getRecentOpeningsLight(limit: number): Promise<PackOpening[]> {
    return this.getOpenings(limit);
  }
  /** Histórico de sobres de un juego (las armas de CS2 sacan de ahí su desgaste). Por defecto, filtrando todos. */
  async getGameOpenings(gameId: GameId): Promise<PackOpening[]> {
    return (await this.getOpenings()).filter((o) => o.gameId === gameId);
  }
  abstract countOpenings(): Promise<number>;
  /** Sobres que cuentan para el límite diario abiertos hoy (sin el sobre del día). */
  abstract countPacksToday(): Promise<number>;
  /** Sobres extra de hoy que le ha dado un admin (encima del límite diario). Sin cuenta, 0. */
  packBonusToday(): Promise<number> {
    return Promise.resolve(0);
  }
  /** Lo mismo, solo de un juego (límite propio de las cajas de CS2). */
  abstract countGamePacksToday(gameId: GameId): Promise<number>;
  /** Sobres abiertos desde una fecha (epoch ms), del más reciente al más antiguo. */
  abstract getOpeningsSince(since: number): Promise<PackOpening[]>;
  /** Lo mismo, resumido (XP y retos): con cuenta lo calcula el servidor y no viajan las cartas. */
  async getOpeningDigestsSince(since: number): Promise<OpeningDigest[]> {
    return (await this.getOpeningsSince(since)).map(digestOf);
  }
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
  abstract craft(card: CardToAdd, tier: RarityTier, opts?: CraftOptions): Promise<{ wallet: Wallet; entry: CollectionEntry }>;
  /**
   * Contrato (`core/economy/contract.ts`): quita esas copias y suma la nueva (con su desgaste, si es un arma).
   * Lanza si alguna ya no tiene copias libres. Con cuenta, sin la migración aplicada: `ContractsUnavailableError`.
   */
  contractsAvailable(): boolean {
    return true;
  }

  // ── Tasación (`core/grading`) ──
  /** ¿Se puede tasar con este almacén? (con cuenta, solo si el servidor ya tiene `grade_card`). */
  gradingAvailable(): boolean {
    return true;
  }
  /** Mis tasaciones, las más recientes primero. La nota solo viene si ya está lista. */
  abstract getGradings(): Promise<Grading[]>;
  /** Manda a tasar una copia repetida: cobra el polvo y la saca de la colección normal. */
  abstract startGrading(input: GradingInput): Promise<{ wallet: Wallet; grading: Grading }>;
  /** Acabar ya con Exprés (cobra otra vez el precio normal). */
  abstract rushGrading(id: string): Promise<{ wallet: Wallet; grading: Grading }>;
  /** Marca como revelada (después de la revelación). */
  abstract revealGrading(id: string): Promise<Grading>;
  abstract tradeUp(consume: readonly ContractInput[], output: CardToAdd, rarities: ContractRarities, float?: number): Promise<CollectionEntry[]>;
  /** Mejor desgaste de las armas sacadas en contratos (no están en el histórico de sobres). */
  abstract getContractFloats(): Promise<Record<string, number>>;

  // ── Tienda de sobres ──
  /** Sobres comprados sin abrir, por clave (`shopKey`: tipo, o tipo@juego/expansión si su precio depende de ella). */
  abstract getShopInventory(): Promise<Record<string, number>>;
  /** Compra un sobre (descuenta el polvo). Lanza `InsufficientDustError` si no llega. */
  abstract buyShopPack(kind: string, cost: number, target?: ShopTarget | null): Promise<Wallet>;
  /** Compra `qty` sobres del mismo tipo por `cost` en total (con descuento por cantidad; con cuenta, el precio es el del servidor). */
  abstract buyShopPacks(kind: string, qty: number, cost: number, target?: ShopTarget | null): Promise<Wallet>;
  /** Gasta un sobre del inventario (`target`: el de esa expansión). false si no quedaba. */
  abstract useShopPack(kind: string, target?: ShopTarget | null): Promise<boolean>;

  // ── Pase Élite ──
  /** Si has comprado el Pase Élite de esa temporada. */
  abstract getSeasonElite(season: string): Promise<boolean>;
  /** Compra el Pase Élite (descuenta el polvo; con cuenta, el precio es el del servidor). Lanza `InsufficientDustError`. */
  abstract buySeasonElite(season: string, price: number): Promise<Wallet>;

  // ── Cartas doradas ──
  /** Cartas fundidas: id → estrellas (1-3). */
  abstract getGolden(): Promise<Record<string, number>>;
  /** Sube un nivel de estrellas (se gastan todas las copias que pide el nivel menos una, normales primero). */
  abstract fuseGolden(cardId: string): Promise<CollectionEntry>;

  // ── Ruleta (Gambling) ──
  /** Lo tuyo: últimas 20 tiradas, días con tirada (racha), gratis de hoy gastada y niveles del pase ganados desde `sinceMs`. */
  abstract gambleSummary(sinceMs: number): Promise<GambleSummary>;
  /** Tira (`qty` 1 o 5). Cobra y entrega los premios. Lanza `InsufficientDustError` si no llega el polvo. */
  abstract gambleSpin(mode: GambleMode, qty: 1 | 5): Promise<{ spins: GambleSpin[]; dust: number }>;
  /** Premios gordos de otros jugadores (sin cuenta, ninguno). */
  gambleFeed(): Promise<GambleFeedItem[]> {
    return Promise.resolve([]);
  }
}

export interface GambleSummary {
  /** Día de Madrid del servidor. */
  day: string;
  freeUsed: boolean;
  /** Días (Madrid) con alguna tirada en las dos últimas semanas. */
  days: string[];
  levels: number;
  recent: GambleSpin[];
}

/** Ya has usado la tirada gratis de hoy. */
export class FreeSpinUsedError extends Error {
  constructor() {
    super('Ya has usado la tirada gratis de hoy.');
  }
}

/** Copias que hacen falta para la dorada (se gastan todas menos una: la carta sigue en la colección). */
export const GOLDEN_COPIES = 10;
/** Rareza mínima para fundir una carta en dorada (especial = la «blanca»; y la hiper). Solo lo comprueba el cliente. */
export const GOLDEN_MIN_TIER: RarityTier = 'special';
/**
 * Copias para cada nivel de estrellas (★ fundida, ★★ forjada, ★★★ ascendida); se gastan todas menos una.
 * OJO: duplicado en SQL (`golden_star_cost`, migración *_golden_stars.sql): cambia los dos.
 */
export const GOLDEN_STAR_COSTS = [10, 16, 26] as const;
export const GOLDEN_MAX_STARS = GOLDEN_STAR_COSTS.length;
export const GOLDEN_LEVEL_NAMES = ['Normal', 'Fundida', 'Forjada', 'Ascendida'] as const;
/** Copias que pide el siguiente nivel (null si ya está al máximo). */
export function nextStarCost(stars: number): number | null {
  return stars >= GOLDEN_MAX_STARS ? null : GOLDEN_STAR_COSTS[stars];
}

export class InsufficientDustError extends Error {
  constructor() {
    super('No tienes polvo suficiente.');
  }
}
