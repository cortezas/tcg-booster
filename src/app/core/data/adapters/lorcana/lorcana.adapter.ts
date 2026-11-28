import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/lorcana.pack-configs.json';
import { LORCANA_RARITY_TIERS } from './lorcana-rarities';

/** Disney Lorcana: datos de `npx tsx scripts/ingest-tcgcsv.ts --game=lorcana` (TCGCSV / TCGplayer). */
@Injectable({ providedIn: 'root' })
export class LorcanaAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'lorcana' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = LORCANA_RARITY_TIERS;
}
