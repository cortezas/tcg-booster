import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/comics.pack-configs.json';
import { COMICS_RARITY_TIERS } from './comics-rarities';

/**
 * Cómics · Marvel y DC (`scripts/ingest-comics.ts`): una carta por número de las series clásicas, con la portada de
 * Comic Vine (uso no comercial y con enlace a Comic Vine en la ficha). Las portadas no tienen forma de carta: se
 * enseñan enteras (`fit: 'contain'`). Misma estructura de datos que los juegos de TCGCSV.
 */
@Injectable({ providedIn: 'root' })
export class ComicsAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'comics' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = COMICS_RARITY_TIERS;
}
