import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/nba.pack-configs.json';
import { FOOTBALL_RARITY_TIERS } from '../football/football-rarities';

/**
 * NBA: plantillas por temporada de Wikidata y fotos libres de Wikimedia Commons (`scripts/ingest-sports.ts --sport=nba`).
 * Mismas rarezas por fama que el fútbol.
 */
@Injectable({ providedIn: 'root' })
export class NbaAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'nba' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = FOOTBALL_RARITY_TIERS;
}
