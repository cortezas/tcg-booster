import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import dragonBallPackConfigs from '../../../pack/configs/dragon-ball-fw.pack-configs.json';
import { dragonBallRarityTier } from './dragon-ball-rarities';

const DATA_ROOT = 'assets/data/dragon-ball-fw';

/**
 * Dragon Ball Super Card Game Fusion World. Lee los JSON de `npx tsx scripts/ingest-dragon-ball.ts` (TCGCSV,
 * catálogo público de TCGplayer). Imágenes de tcgplayer-cdn por el proxy /tcgp-img/. Textos en inglés.
 */
@Injectable({ providedIn: 'root' })
export class DragonBallFwAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  readonly gameId = 'dragon-ball-fw' as const;
  readonly packConfigs = dragonBallPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return dragonBallRarityTier(rarity);
  }
}
