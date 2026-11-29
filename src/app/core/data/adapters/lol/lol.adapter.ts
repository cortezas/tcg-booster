import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/lol.pack-configs.json';
import { LOL_RARITY_TIERS } from './lol-rarities';

/**
 * League of Legends · Skins (`scripts/ingest-lol.ts`): una carta por skin con el arte de Data Dragon (Riot).
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class LolAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'lol' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = LOL_RARITY_TIERS;
}
