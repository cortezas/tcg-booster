import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { Card, Expansion, GameId, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import { autoRarityTier } from './auto-tier-overrides';

/** Juego generado por `scripts/ingest-auto.ts` (todo lo que necesita la app, en datos). */
export interface AutoGameDef {
  id: GameId;
  name: string;
  accent: string;
  tiers: Record<string, RarityTier>;
  packConfigs: PackConfigFile;
  showcase: { id: string; name: string; rarity: string; imageSmall: string; imageLarge: string }[][];
}

/** Adaptador común de los juegos automáticos: lee `assets/data/<juego>/` como el resto. */
export class AutoGameAdapter implements GameDataAdapter {
  readonly gameId: GameId;
  readonly packConfigs: PackConfigFile;

  constructor(
    private readonly http: HttpClient,
    private readonly def: AutoGameDef,
  ) {
    this.gameId = def.id;
    this.packConfigs = def.packConfigs;
  }

  async loadExpansions(): Promise<Expansion[]> {
    const sets = await firstValueFrom(this.http.get<Expansion[]>(`assets/data/${this.gameId}/sets.json`));
    return [...sets].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  loadCards(expansionId: string): Promise<Card[]> {
    return firstValueFrom(this.http.get<Card[]>(`assets/data/${this.gameId}/cards/${encodeURIComponent(expansionId)}.json`));
  }

  rarityTier(rarity: string): RarityTier {
    return autoRarityTier(this.gameId, this.def.tiers, rarity);
  }
}
