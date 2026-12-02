import { RarityTier } from '../../../core/models';

/** Una carta en el modo cambio (fase 13): para `pick-card`, `mesa-row`, `trade-mesa` y `trade-tray`. */
export interface TradeItem {
  id: string;
  name: string;
  imageSmall: string;
  tier: RarityTier;
  rarity: string;
  /** Valor en polvo (`CRAFT_COST`, el mismo del balance). */
  value: number;
  /** Copias de quien la da. */
  count?: number;
}
