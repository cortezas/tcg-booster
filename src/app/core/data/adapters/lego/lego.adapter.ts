import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/lego.pack-configs.json';
import { LEGO_RARITY_TIERS } from './lego-rarities';

/**
 * LEGO (08-12-2026, `scripts/generate-bloques.ts`): las «cartas» son las bolsas de cada set. Con todas las bolsas
 * de un set se puede montar en 3D (`/montar/<set>`). Modelos de LDraw.org (CC BY 2.0).
 */
@Injectable({ providedIn: 'root' })
export class LegoAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'lego' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = LEGO_RARITY_TIERS;
}
