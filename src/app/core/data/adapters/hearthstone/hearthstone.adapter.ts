import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/hearthstone.pack-configs.json';
import { HEARTHSTONE_RARITY_TIERS } from './hearthstone-rarities';

/**
 * Hearthstone (`scripts/ingest-hearthstone.ts`): una carta por carta coleccionable, imagen de HearthstoneJSON.
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class HearthstoneAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'hearthstone' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = HEARTHSTONE_RARITY_TIERS;
}
