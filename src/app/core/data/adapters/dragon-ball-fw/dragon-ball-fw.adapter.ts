import { Injectable } from '@angular/core';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';

/**
 * TODO(dragon-ball-fw): implementar Dragon Ball Super Card Game Fusion World.
 * No hay API pública estable: la idea es un script de ingest que lea la lista
 * oficial de cartas y genere src/assets/data/dragon-ball-fw/ con el formato común.
 * Rarezas: C, UC, R, SR, SCR, L, SPR → RarityTier.
 */
@Injectable({ providedIn: 'root' })
export class DragonBallFwAdapter implements GameDataAdapter {
  readonly gameId = 'dragon-ball-fw' as const;
  readonly packConfigs: PackConfigFile = {
    gameId: 'dragon-ball-fw',
    default: { id: 'dbfw-generic', name: 'Fusion World (genérico)', slots: [] },
    eras: {},
  };

  async loadExpansions(): Promise<Expansion[]> {
    return [];
  }

  async loadCards(_expansionId: string): Promise<Card[]> {
    return [];
  }

  rarityTier(rarity: string): RarityTier {
    const map: Record<string, RarityTier> = {
      C: 'common',
      UC: 'uncommon',
      R: 'rare',
      L: 'holo',
      SR: 'ultra',
      SPR: 'illustration',
      SCR: 'special',
    };
    return map[rarity] ?? 'common';
  }
}
