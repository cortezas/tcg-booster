import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/cs2.pack-configs.json';
import { CS2_RARITY_TIERS } from './cs2-rarities';

/**
 * Cajas de armas (CS2, `scripts/ingest-cs2.ts`): cada caja es una expansión y da UN objeto con las probabilidades del
 * juego. Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class Cs2Adapter extends TcgcsvGameAdapter {
  readonly gameId = 'cs2' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = CS2_RARITY_TIERS;
}
