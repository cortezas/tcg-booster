import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import pokemonPackConfigs from '../../../pack/configs/pokemon.pack-configs.json';
import { pokemonRarityTier } from './pokemon-rarities';
import { CardLanguageService, CardNamesEs, localizeCards, localizeExpansions, SetNamesEs } from '../../card-language';

const DATA_ROOT = 'assets/data/pokemon';

/**
 * Lee los JSON normalizados que genera `scripts/ingest-pokemon.ts`
 * (o `scripts/generate-sample-data.ts` si no hay acceso a la API).
 */
@Injectable({ providedIn: 'root' })
export class PokemonAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);
  private readonly lang = inject(CardLanguageService);

  readonly gameId = 'pokemon' as const;
  readonly packConfigs = pokemonPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const [sets, es] = await Promise.all([
      firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`)),
      this.spanish<SetNamesEs>(`${DATA_ROOT}/es/sets.json`),
    ]);
    return localizeExpansions(sets, es).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  async loadCards(expansionId: string): Promise<Card[]> {
    const id = encodeURIComponent(expansionId);
    const [cards, es] = await Promise.all([
      firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${id}.json`)),
      this.spanish<CardNamesEs>(`${DATA_ROOT}/es/cards/${id}.json`),
    ]);
    return localizeCards(cards, es);
  }

  /** Traducción si el idioma es español y existe el archivo (si no, null → inglés). */
  private async spanish<T>(url: string): Promise<T | null> {
    if (this.lang.language() !== 'es') return null;
    try {
      return await firstValueFrom(this.http.get<T>(url));
    } catch {
      return null;
    }
  }

  rarityTier(rarity: string): RarityTier {
    return pokemonRarityTier(rarity);
  }
}
