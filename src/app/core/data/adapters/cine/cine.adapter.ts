import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/cine.pack-configs.json';
import { CINE_RARITY_TIERS } from './cine-rarities';

/**
 * Cine (prototipo, `scripts/ingest-cine.ts`): películas famosas en expansiones temáticas, con el póster de Wikipedia.
 * Cada película sale en varias ediciones (Blu-ray, especial, 4K, arte completo, Steelbook, coleccionista) y se dibuja
 * con `<app-game-card>` como una caja de Blu-ray en 3D (`videogame.kind = 'movie'`).
 */
@Injectable({ providedIn: 'root' })
export class CineAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'cine' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = CINE_RARITY_TIERS;
}
