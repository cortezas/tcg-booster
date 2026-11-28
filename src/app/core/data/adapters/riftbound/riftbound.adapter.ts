import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import riftboundPackConfigs from '../../../pack/configs/riftbound.pack-configs.json';
import { riftboundRarityTier } from './riftbound-rarities';

const DATA_ROOT = 'assets/data/riftbound';

/**
 * Riftbound (League of Legends). Lee los JSON de `npx tsx scripts/ingest-riftbound.ts` (TCGCSV, catálogo público de
 * TCGplayer). Imágenes de tcgplayer-cdn por el proxy /tcgp-img/. Textos en inglés.
 */
@Injectable({ providedIn: 'root' })
export class RiftboundAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  readonly gameId = 'riftbound' as const;
  readonly packConfigs = riftboundPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return riftboundRarityTier(rarity);
  }
}
