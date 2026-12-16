import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/fortnite.pack-configs.json';
import { FORTNITE_RARITY_TIERS } from './fortnite-rarities';

/**
 * Fortnite (`scripts/ingest-fortnite.ts`): una carta por traje, imagen de Fortnite-API sobre el color de su rareza.
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class FortniteAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'fortnite' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = FORTNITE_RARITY_TIERS;
}
