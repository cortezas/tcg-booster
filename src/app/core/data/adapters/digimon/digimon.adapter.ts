import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import digimonPackConfigs from '../../../pack/configs/digimon.pack-configs.json';
import { digimonRarityTier } from './digimon-rarities';

const DATA_ROOT = 'assets/data/digimon';

/**
 * Digimon Card Game. Lee los JSON de `npx tsx scripts/ingest-digimon.ts` (TCGCSV, catálogo público de
 * TCGplayer). Imágenes de tcgplayer-cdn por el proxy /tcgp-img/. Textos en inglés.
 */
@Injectable({ providedIn: 'root' })
export class DigimonAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  readonly gameId = 'digimon' as const;
  readonly packConfigs = digimonPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return digimonRarityTier(rarity);
  }
}
