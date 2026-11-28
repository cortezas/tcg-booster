import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import { CardLanguageService, CardNamesEs, localizeCards } from '../../card-language';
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
  private readonly lang = inject(CardLanguageService);

  readonly gameId = 'magic' as const;
  readonly packConfigs = magicPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  async loadCards(expansionId: string): Promise<Card[]> {
    const id = encodeURIComponent(expansionId);
    const [cards, es] = await Promise.all([
      firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${id}.json`)),
      this.spanish(`${DATA_ROOT}/es/cards/${id}.json`),
    ]);
    return localizeCards(cards, es);
  }

  /** Nombres, tipos e imágenes de la impresión en español (si el idioma es ES y existe). */
  private async spanish(url: string): Promise<CardNamesEs | null> {
    if (this.lang.language() !== 'es') return null;
    try {
      return await firstValueFrom(this.http.get<CardNamesEs>(url));
    } catch {
      return null;
    }
  }

  rarityTier(rarity: string): RarityTier {
    return magicRarityTier(rarity);
  }
}
