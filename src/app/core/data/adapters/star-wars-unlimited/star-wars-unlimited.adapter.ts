import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/star-wars-unlimited.pack-configs.json';
import { SWU_RARITY_TIERS } from './star-wars-unlimited-rarities';

/** Star Wars: Unlimited: datos de `npx tsx scripts/ingest-tcgcsv.ts --game=star-wars-unlimited` (TCGCSV / TCGplayer). */
@Injectable({ providedIn: 'root' })
export class StarWarsUnlimitedAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'star-wars-unlimited' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = SWU_RARITY_TIERS;
}
