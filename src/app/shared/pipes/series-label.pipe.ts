import { Pipe, PipeTransform } from '@angular/core';

/** Nombres en español de las series/eras (Pokémon desde TCGdex/pokemontcg.io y los tipos de sobre del resto). */
export const POKEMON_SERIES_LABELS_ES: Record<string, string> = {
  'Diamond & Pearl': 'Diamante y Perla',
  Platinum: 'Platino',
  'HeartGold & SoulSilver': 'HeartGold y SoulSilver',
  'HeartGold SoulSilver': 'HeartGold y SoulSilver',
  'Black & White': 'Negro y Blanco',
  'Sun & Moon': 'Sol y Luna',
  'Sword & Shield': 'Espada y Escudo',
  'Scarlet & Violet': 'Escarlata y Púrpura',
  'Mega Evolution': 'Megaevolución',
  'E-Card': 'e-Card',
  // Otros juegos (One Piece, Dragon Ball, Digimon, WWE).
  Booster: 'Sobres de expansión',
  'Extra Booster': 'Sobres extra',
  'Premium Booster': 'Sobres premium',
  'Manga Booster': 'Sobres manga',
  'Advanced Booster': 'Sobres avanzados',
  'Topps Chrome': 'Topps Chrome',
};

export function seriesLabel(series: string | null | undefined): string {
  if (!series) return '';
  return POKEMON_SERIES_LABELS_ES[series] ?? series;
}

/** Traduce la serie/era de una expansión al español; si no está en la tabla, la deja tal cual. */
@Pipe({ name: 'seriesLabel' })
export class SeriesLabelPipe implements PipeTransform {
  transform(series: string | null | undefined): string {
    return seriesLabel(series);
  }
}
