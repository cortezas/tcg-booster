import { Pipe, PipeTransform } from '@angular/core';

import { POKEMON_RARITY_LABELS_ES } from '../../core/data/adapters/pokemon/pokemon-rarities';

/**
 * Traduce el nombre original de una rareza (tal como viene de la fuente) al español.
 * Si no está en la tabla (rareza nueva u otro juego) se muestra tal cual.
 */
@Pipe({ name: 'rarityLabel' })
export class RarityLabelPipe implements PipeTransform {
  transform(rarity: string | null | undefined): string {
    if (!rarity) return '';
    return POKEMON_RARITY_LABELS_ES[rarity] ?? rarity;
  }
}
