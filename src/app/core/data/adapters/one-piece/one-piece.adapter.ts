import { Injectable } from '@angular/core';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';

/**
 * TODO(one-piece): implementar.
 * Fuente prevista: https://optcgapi.com (sets + cartas). Pasos:
 *  1. Implementar `scripts/ingest/sources/one-piece.source.ts` para generar
 *     src/assets/data/one-piece/sets.json y cards/{setId}.json con el mismo formato.
 *  2. Mapear rarezas: C, UC, R, SR, SEC, L, SP, TR → RarityTier.
 *  3. Crear one-piece.pack-configs.json (12 cartas: 7 C, 3 UC, 1 R, 1 hueco SR/SEC/L/SP...).
 *  4. Poner `enabled: true` en GAMES.
 */
@Injectable({ providedIn: 'root' })
export class OnePieceAdapter implements GameDataAdapter {
  readonly gameId = 'one-piece' as const;
  readonly packConfigs: PackConfigFile = {
    gameId: 'one-piece',
    default: { id: 'one-piece-generic', name: 'One Piece (genérico)', slots: [] },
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
      SR: 'ultra',
      L: 'holo',
      SEC: 'special',
      SP: 'illustration',
      TR: 'hyper',
    };
    return map[rarity] ?? 'common';
  }
}
