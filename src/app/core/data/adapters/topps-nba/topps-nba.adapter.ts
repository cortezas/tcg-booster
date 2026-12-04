import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { CardImagesService, backId, isLandscapeUrl } from '../../card-images.service';
import { GameDataAdapter } from '../../game-data-adapter';
import packConfigs from '../../../pack/configs/topps-nba.pack-configs.json';
import { toppsNbaCardArt } from './topps-nba-card-art';
import { toppsNbaRarityTier } from './topps-nba-rarities';

const DATA_ROOT = 'assets/data/topps-nba';

/**
 * Topps Chrome NBA 2025-26 (solo admin, en pruebas): listado de la colección (`scripts/build-topps-nba.ts`), sin
 * imágenes. Cada carta usa la foto que suba el admin y, si no hay, un diseño propio (`toppsNbaCardArt`).
 */
@Injectable({ providedIn: 'root' })
export class ToppsNbaAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);
  private readonly images = inject(CardImagesService);

  readonly gameId = 'topps-nba' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return sets.map((s) => ({
      ...s,
      coverUrl: s.coverUrl || toppsNbaCardArt({ name: 'Cooper Flagg', number: '251', rarity: 'Case Hit', supertype: 'Dallas Mavericks', typeLine: 'Topps Chrome 2025-26' }),
    }));
  }

  async loadCards(expansionId: string): Promise<Card[]> {
    const [cards, uploaded] = await Promise.all([
      firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`)),
      this.images.imagesFor(this.gameId, expansionId),
    ]);
    return cards.map((c) => {
      const url = uploaded.get(c.id) || c.imageSmall || toppsNbaCardArt(c);
      const back = uploaded.get(backId(c.id));
      return { ...c, imageSmall: url, imageLarge: url, photo: true, ...(isLandscapeUrl(url) ? { fit: 'contain' as const, landscape: true } : {}), ...(back ? { imageBack: back } : {}) };
    });
  }

  rarityTier(rarity: string): RarityTier {
    return toppsNbaRarityTier(rarity);
  }
}
