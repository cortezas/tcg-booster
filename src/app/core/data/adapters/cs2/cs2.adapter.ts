import { Injectable } from '@angular/core';

import { Card, PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/cs2.pack-configs.json';
import { CS2_RARITY_TIERS } from './cs2-rarities';

/**
 * Cajas de armas (CS2, `scripts/ingest-cs2.ts`): cada caja es una expansión y da UN objeto con las probabilidades del
 * juego. Misma estructura de datos que los juegos de TCGCSV, por eso reutiliza su adaptador base.
 */
@Injectable({ providedIn: 'root' })
export class Cs2Adapter extends TcgcsvGameAdapter {
  readonly gameId = 'cs2' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = CS2_RARITY_TIERS;

  /**
   * Las armas son imágenes apaisadas (4:3): donde se pintan como carta (`<app-holo-card>`: buscador, ficha, mercadillo,
   * perfil de un amigo) van enteras sobre fondo difuminado en vez de recortadas.
   */
  override async loadCards(expansionId: string): Promise<Card[]> {
    const cards = await super.loadCards(expansionId);
    return cards.map((c) => (c.fit ? c : { ...c, fit: 'contain' as const }));
  }
}
