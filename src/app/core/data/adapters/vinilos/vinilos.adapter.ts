import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/vinilos.pack-configs.json';
import { VINILOS_RARITY_TIERS } from './vinilos-rarities';

/**
 * Vinilos (prototipo, `scripts/ingest-vinyl.ts`): discos de artistas famosos con portada y datos de Deezer. Cada disco
 * sale en varias ediciones (negro, color, transparente, con dibujo, oro, firmado) y se dibuja con `<app-vinyl>`.
 */
@Injectable({ providedIn: 'root' })
export class VinilosAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'vinilos' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = VINILOS_RARITY_TIERS;
}
