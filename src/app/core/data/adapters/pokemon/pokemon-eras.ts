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

/** Lo mismo para los ids de serie de TCGdex (tcgdex.dev). */
const TCGDEX_SERIE_TO_ERA: Record<string, string> = {
  base: 'WOTC',
  gym: 'WOTC',
  neo: 'WOTC',
  lc: 'WOTC',
  ecard: 'WOTC',
  ex: 'EX',
  pop: 'EX',
  dp: 'DP',
  pl: 'DP',
  hgss: 'DP',
  col: 'DP',
  bw: 'BW',
  xy: 'XY',
  sm: 'SM',
  swsh: 'SWSH',
  sv: 'SV',
  me: 'MEG',
};

export function pokemonEraForTcgdexSerie(serieId: string): string | undefined {
  return TCGDEX_SERIE_TO_ERA[serieId];
}
