import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/marvel-snap.pack-configs.json';
import { MARVEL_SNAP_RARITY_TIERS } from './marvel-snap-rarities';

/**
 * Marvel Snap (`scripts/ingest-marvel-snap.ts`): una carta por personaje y por variante de arte (Marvel Snap Zone).
 * Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class MarvelSnapAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'marvel-snap' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = MARVEL_SNAP_RARITY_TIERS;
}
