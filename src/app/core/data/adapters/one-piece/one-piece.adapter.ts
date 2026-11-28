import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import onePiecePackConfigs from '../../../pack/configs/one-piece.pack-configs.json';
import { onePieceRarityTier } from './one-piece-rarities';

const DATA_ROOT = 'assets/data/one-piece';

/**
 * One Piece Card Game. Lee los JSON que genera `npm run ingest:one-piece` (optcgapi.com).
 * Los textos y nombres vienen en inglés (no hay fuente en español).
 */
@Injectable({ providedIn: 'root' })
export class OnePieceAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  readonly gameId = 'one-piece' as const;
  readonly packConfigs = onePiecePackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return onePieceRarityTier(rarity);
  }
}
