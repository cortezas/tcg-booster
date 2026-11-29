import { TOPPS_NBA_RARITY_LABELS_ES } from '../../core/data/adapters/topps-nba/topps-nba-rarities';
import { Pipe, PipeTransform } from '@angular/core';

import { ONE_PIECE_RARITY_LABELS_ES } from '../../core/data/adapters/one-piece/one-piece-rarities';
import { DRAGON_BALL_RARITY_LABELS_ES } from '../../core/data/adapters/dragon-ball-fw/dragon-ball-rarities';
import { SWU_RARITY_LABELS_ES } from '../../core/data/adapters/star-wars-unlimited/star-wars-unlimited-rarities';
import { LORCANA_RARITY_LABELS_ES } from '../../core/data/adapters/lorcana/lorcana-rarities';
import { GUNDAM_RARITY_LABELS_ES } from '../../core/data/adapters/gundam/gundam-rarities';
import { RIFTBOUND_RARITY_LABELS_ES } from '../../core/data/adapters/riftbound/riftbound-rarities';
import { YUGIOH_RARITY_LABELS_ES } from '../../core/data/adapters/yugioh/yugioh-rarities';
import { DIGIMON_RARITY_LABELS_ES } from '../../core/data/adapters/digimon/digimon-rarities';
import { MAGIC_RARITY_LABELS_ES } from '../../core/data/adapters/magic/magic-rarities';
import { WWE_RARITY_LABELS_ES } from '../../core/data/adapters/wwe/wwe-rarities';
import { POKEMON_RARITY_LABELS_ES } from '../../core/data/adapters/pokemon/pokemon-rarities';

/**
 * Traduce el nombre original de una rareza (tal como viene de la fuente) al español.
 * Si no está en la tabla (rareza nueva u otro juego) se muestra tal cual.
 */
@Pipe({ name: 'rarityLabel' })
export class RarityLabelPipe implements PipeTransform {
  transform(rarity: string | null | undefined): string {
    if (!rarity) return '';
    return POKEMON_RARITY_LABELS_ES[rarity] ?? ONE_PIECE_RARITY_LABELS_ES[rarity] ?? MAGIC_RARITY_LABELS_ES[rarity] ?? WWE_RARITY_LABELS_ES[rarity] ?? DRAGON_BALL_RARITY_LABELS_ES[rarity] ?? DIGIMON_RARITY_LABELS_ES[rarity] ?? YUGIOH_RARITY_LABELS_ES[rarity] ?? RIFTBOUND_RARITY_LABELS_ES[rarity] ?? SWU_RARITY_LABELS_ES[rarity] ?? LORCANA_RARITY_LABELS_ES[rarity] ?? GUNDAM_RARITY_LABELS_ES[rarity] ?? TOPPS_NBA_RARITY_LABELS_ES[rarity] ?? rarity;
  }
}
