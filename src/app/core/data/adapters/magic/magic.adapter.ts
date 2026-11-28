import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import magicPackConfigs from '../../../pack/configs/magic.pack-configs.json';
import { magicRarityTier } from './magic-rarities';

const DATA_ROOT = 'assets/data/magic';

/**
 * Magic: The Gathering. Lee los JSON de `npx tsx scripts/ingest-magic.ts` (Scryfall).
 * Imágenes enlazadas a cards.scryfall.io (CORS permitido). Nombres en inglés.
 */
@Injectable({ providedIn: 'root' })
export class MagicAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  readonly gameId = 'magic' as const;
  readonly packConfigs = magicPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return magicRarityTier(rarity);
  }
}
