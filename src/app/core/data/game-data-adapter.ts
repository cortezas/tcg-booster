import { Card, Expansion, GameId, PackConfigFile, RarityTier } from '../models';

/**
 * Interfaz común que implementa cada juego (Pokémon, One Piece, Dragon Ball FW...).
 * El resto de la app solo habla con esta interfaz a través de CatalogService.
 */
export interface GameDataAdapter {
  readonly gameId: GameId;
  /** Lista de expansiones, de la más reciente a la más antigua. */
  loadExpansions(): Promise<Expansion[]>;
  /** Todas las cartas de una expansión. */
  loadCards(expansionId: string): Promise<Card[]>;
  /** Traduce una rareza propia del juego a un nivel visual común. */
  rarityTier(rarity: string): RarityTier;
  /** Configuración de sobres (por defecto, por era y por expansión). */
  readonly packConfigs: PackConfigFile;
}
