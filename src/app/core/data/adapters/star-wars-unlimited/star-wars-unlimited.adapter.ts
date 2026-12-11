import { Injectable } from '@angular/core';

import { Card, PackConfigFile } from '../../../models';
import { TcgcsvGameAdapter } from '../tcgcsv-game.adapter';
import packConfigs from '../../../pack/configs/star-wars-unlimited.pack-configs.json';
import { SWU_RARITY_TIERS } from './star-wars-unlimited-rarities';

/**
 * Líderes y Bases son cartas horizontales: con `landscape` se ven apaisadas en la ficha y al abrir sobres, y giradas
 * en las rejillas (como las fotos horizontales de WWE). Comprobado con las 1.061 imágenes (11-12-2026): todas
 * apaisadas salvo estas, que TCGplayer trae en vertical.
 */
const PORTRAIT = new Set(['swu-688997', 'swu-621982', 'swu-656849', 'swu-540407', 'swu-589499']);

export function swuLandscape(card: Pick<Card, 'id' | 'supertype'>): boolean {
  return (card.supertype === 'Leader' || card.supertype === 'Base') && !PORTRAIT.has(card.id);
}

/** Star Wars: Unlimited: datos de `npx tsx scripts/ingest-tcgcsv.ts --game=star-wars-unlimited` (TCGCSV / TCGplayer). */
@Injectable({ providedIn: 'root' })
export class StarWarsUnlimitedAdapter extends TcgcsvGameAdapter {
  readonly gameId = 'star-wars-unlimited' as const;
  readonly packConfigs = packConfigs as unknown as PackConfigFile;
  protected readonly tiers = SWU_RARITY_TIERS;

  override async loadCards(expansionId: string): Promise<Card[]> {
    const cards = await super.loadCards(expansionId);
    return cards.map((c) => (swuLandscape(c) ? { ...c, landscape: true } : c));
  }
}
