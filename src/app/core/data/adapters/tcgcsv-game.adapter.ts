import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, GameId, PackConfigFile, RarityTier } from '../../models';
import { GameDataAdapter } from '../game-data-adapter';

/**
 * Base para los juegos que salen de `scripts/ingest-tcgcsv.ts` (TCGCSV / TCGplayer): todos leen
 * `assets/data/<gameId>/sets.json` y `cards/<set>.json`. Cada juego solo aporta su id, sobre y rarezas.
 */
export abstract class TcgcsvGameAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);

  abstract readonly gameId: GameId;
  abstract readonly packConfigs: PackConfigFile;
  protected abstract readonly tiers: Record<string, RarityTier>;

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`assets/data/${this.gameId}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`assets/data/${this.gameId}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return this.tiers[rarity] ?? 'common';
  }
}
