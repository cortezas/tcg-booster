import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/football.pack-configs.json';
import { FOOTBALL_RARITY_TIERS } from './football-rarities';

/**
 * Fútbol (ligas de Europa por temporada): plantillas de Wikidata y fotos libres de Wikimedia Commons (`scripts/ingest-sports.ts`).
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class FootballAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'football' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = FOOTBALL_RARITY_TIERS;
}
