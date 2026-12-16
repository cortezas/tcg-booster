import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/valorant.pack-configs.json';
import { VALORANT_RARITY_TIERS } from './valorant-rarities';

/**
 * Valorant · Skins (`scripts/ingest-valorant.ts`): una carta por skin de arma, imagen de Valorant-API sobre el color de su edición.
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class ValorantAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'valorant' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = VALORANT_RARITY_TIERS;
}
