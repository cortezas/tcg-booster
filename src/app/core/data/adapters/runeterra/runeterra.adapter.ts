import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/runeterra.pack-configs.json';
import { RUNETERRA_RARITY_TIERS } from './runeterra-rarities';

/**
 * Legends of Runeterra (`scripts/ingest-runeterra.ts`): cartas coleccionables y campeones de nivel 2 (Data Dragon de Riot).
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class RuneterraAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'runeterra' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = RUNETERRA_RARITY_TIERS;
}
