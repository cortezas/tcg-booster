import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import pokemonPackConfigs from '../../../pack/configs/pokemon.pack-configs.json';
import { pokemonRarityTier } from './pokemon-rarities';

const DATA_ROOT = 'assets/data/pokemon';

/**
 * Lee los JSON normalizados que genera `scripts/ingest-pokemon.ts`
 * (o `scripts/generate-sample-data.ts` si no hay acceso a la API).
 */
@Injectable({ providedIn: 'root' })
export class PokemonAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  readonly gameId = 'pokemon' as const;
  readonly packConfigs = pokemonPackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(
      this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`),
    );
  }

  rarityTier(rarity: string): RarityTier {
    return pokemonRarityTier(rarity);
  }
}
