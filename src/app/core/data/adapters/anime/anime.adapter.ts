import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/anime.pack-configs.json';
import { ANIME_RARITY_TIERS } from './anime-rarities';

/**
 * Anime (`scripts/ingest-anime.ts`): portadas de series y películas y personajes, de AniList (API pública, uso no
 * comercial; crédito en la ficha). Misma estructura de datos que los juegos de TCGCSV.
 */
@Injectable({ providedIn: 'root' })
export class AnimeAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'anime' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = ANIME_RARITY_TIERS;
}
