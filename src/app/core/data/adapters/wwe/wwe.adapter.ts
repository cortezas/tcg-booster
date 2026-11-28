import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import { CardImagesService } from '../../card-images.service';
import wwePackConfigs from '../../../pack/configs/wwe.pack-configs.json';
import { wweCardArt } from './wwe-card-art';
import { wweRarityTier } from './wwe-rarities';

const DATA_ROOT = 'assets/data/wwe';

/**
 * WWE (Topps Chrome). Datos copiados a mano de la lista oficial (`scripts/build-wwe.ts`), sin imágenes:
 * cada carta usa la foto que haya subido el admin y, si no hay, un diseño propio (`wweCardArt`).
 */
@Injectable({ providedIn: 'root' })
export class WweAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);
  private readonly images = inject(CardImagesService);

  readonly gameId = 'wwe' as const;
  readonly packConfigs = wwePackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return sets.map((s) => ({
      ...s,
      coverUrl: s.coverUrl || wweCardArt({ name: 'Alternate Persona', number: '', rarity: 'Alternate Persona', supertype: 'Legend' }),
    }));
  }

  async loadCards(expansionId: string): Promise<Card[]> {
    const [cards, uploaded] = await Promise.all([
      firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`)),
      this.images.imagesFor(this.gameId, expansionId),
    ]);
    return cards.map((c) => {
      const url = uploaded.get(c.id) || c.imageSmall || wweCardArt(c);
      return { ...c, imageSmall: url, imageLarge: url };
    });
  }

  rarityTier(rarity: string): RarityTier {
    return wweRarityTier(rarity);
  }
}
