import { GameId } from './game.model';
import { RarityTier } from './rarity.model';

/** Una carta en la colección del usuario. */
export interface CollectionEntry {
  cardId: string;
  gameId: GameId;
  expansionId: string;
  count: number;
  /** Cuántas de esas copias son holo inverso (0..count). Sin dato = 0. */
  reverseCount?: number;
  /** epoch ms */
  firstObtainedAt: number;
}

/** Carta obtenida en un sobre, tal y como se guarda en el histórico. */
export interface PulledCardRecord {
  cardId: string;
  name: string;
  rarity: string;
  tier: RarityTier;
  reverse: boolean;
  isNew: boolean;
  imageSmall: string;
  /** Numerada (n/10). */
  serial?: number;
  /** Armas de CS2: desgaste (float 0-1, ver `core/pack/cs2-wear.ts`). */
  float?: number;
}

export interface PackOpening {
  id?: number;
  gameId: GameId;
  expansionId: string;
  expansionName: string;
  /** epoch ms */
  openedAt: number;
  seed: string;
  cards: PulledCardRecord[];
  /** Sobre dios. */
  god?: boolean;
  /** Tipo: sobre del día, de una caja o de un duelo (sin dato = normal). */
  kind?: 'daily' | 'box' | 'duel';
  /** Sobre del día: fecha local "AAAA-MM-DD" (uno por día). */
  dailyDay?: string;
}
