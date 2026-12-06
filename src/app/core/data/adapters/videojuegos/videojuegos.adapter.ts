import { Injectable } from '@angular/core';

import { PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/videojuegos.pack-configs.json';
import { VIDEOJUEGOS_RARITY_TIERS } from './videojuegos-rarities';

/**
 * Videojuegos (prototipo, `scripts/ingest-videojuegos.ts`): juegos famosos con el arte oficial de Steam, en
 * expansiones temáticas. Cada juego sale en varias ediciones (estándar, reserva, Deluxe, arte completo, Steelbook,
 * coleccionista) y se dibuja con `<app-game-card>`.
 */
@Injectable({ providedIn: 'root' })
export class VideojuegosAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'videojuegos' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = VIDEOJUEGOS_RARITY_TIERS;
}
