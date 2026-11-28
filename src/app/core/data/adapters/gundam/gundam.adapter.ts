import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/gundam.pack-configs.json';
import { GUNDAM_RARITY_TIERS } from './gundam-rarities';

/** Gundam Card Game: datos de `npx tsx scripts/ingest-tcgcsv.ts --game=gundam` (TCGCSV / TCGplayer). */
@Injectable({ providedIn: 'root' })
export class GundamAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'gundam' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = GUNDAM_RARITY_TIERS;
}
