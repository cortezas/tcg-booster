/**
 * Traducción de la "series" de pokemontcg.io a la era usada por los PackConfig.
 * Lo usan tanto la app como scripts/ingest-pokemon.ts.
 */
const SERIES_TO_ERA: Record<string, string> = {
  Base: 'WOTC',
  Gym: 'WOTC',
  Neo: 'WOTC',
  'E-Card': 'WOTC',
  EX: 'EX',
  POP: 'EX',
  'Diamond & Pearl': 'DP',
  Platinum: 'DP',
  'HeartGold & SoulSilver': 'DP',
  'Black & White': 'BW',
  XY: 'XY',
  'Sun & Moon': 'SM',
  'Sword & Shield': 'SWSH',
  'Scarlet & Violet': 'SV',
  'Mega Evolution': 'MEG',
};

export function pokemonEraForSeries(series: string): string | undefined {
  return SERIES_TO_ERA[series];
}
