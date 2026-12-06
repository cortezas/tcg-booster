import { Pipe, PipeTransform } from '@angular/core';

import { VINYL_FINISH_BY_RARITY } from '../../core/data/vinyl';

/** `rareza | isVinyl`: la carta es un vinilo (se pinta con <app-vinyl> en vez de la imagen). */
@Pipe({ name: 'isVinyl' })
export class IsVinylPipe implements PipeTransform {
  transform(rarity: string | null | undefined): boolean {
    return !!rarity && rarity in VINYL_FINISH_BY_RARITY;
  }
}
