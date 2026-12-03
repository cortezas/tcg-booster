/**
 * Expansiones de Cómics · Marvel y DC (para `scripts/ingest-comics.ts`).
 *
 * Cada expansión junta uno o varios volúmenes de Comic Vine (por nombre y año de inicio, ±1):
 *   - Un solo título (o la misma numeración repartida en varios volúmenes, como X-Men → Uncanny X-Men): la carta es
 *     "<título> #<n>" y su número, <n>. Sus ids (`comics-<expansión>-<n>`) no cambian aunque se regeneren los datos.
 *   - Varios títulos (orígenes, eventos…): cada volumen lleva `code` y la carta es "<nombre del volumen> #<n>" con
 *     número "<code>-<n>" e id `comics-<expansión>-<code>-<n>`.
 * `from`/`to` recortan la numeración; `only` deja solo esos números.
 */
export interface ComicVolume {
  name: string;
  year: number;
  /** Id de Comic Vine, si el nombre es tan común que la búsqueda no lo encuentra (Batman de 2011). */
  id?: number;
  /** Prefijo del número en expansiones con varios títulos ("AF" → "AF-15"). */
  code?: string;
  /** Título en la carta si no es el nombre del volumen. */
  title?: string;
  from?: number;
  to?: number;
  only?: number[];
}

export interface ComicSet {
  id: string;
  publisher: 'Marvel' | 'DC';
  /** Título de la carta en expansiones de un solo título. */
  title?: string;
  /** Nombre de la expansión (si no, "<título> (<años>)"). */
  name?: string;
  volumes: ComicVolume[];
}

const one = (id: string, publisher: 'Marvel' | 'DC', title: string, year: number, from = 1, to = 300, name?: string, volume = title): ComicSet => ({
  id,
  publisher,
  title,
  ...(name ? { name } : {}),
  volumes: [{ name: volume, year, from, to }],
});

export const COMIC_SETS: ComicSet[] = [
  // ── DC ──
  one('action-comics-1938', 'DC', 'Action Comics', 1938),
  one('action-comics-1938-301', 'DC', 'Action Comics', 1938, 301, 600, 'Action Comics #301-600'),
  one('detective-comics-1937', 'DC', 'Detective Comics', 1937),
  one('detective-comics-1937-301', 'DC', 'Detective Comics', 1937, 301, 600, 'Detective Comics #301-600'),
  one('superman-1939', 'DC', 'Superman', 1939),
  one('superman-1939-301', 'DC', 'Superman', 1939, 301, 423, 'Superman #301-423'),
  one('superman-1987', 'DC', 'Superman', 1987, 1, 226, 'Superman (1987-2006)'),
  one('batman-1940', 'DC', 'Batman', 1940),
  one('batman-1940-301', 'DC', 'Batman', 1940, 301, 500, 'Batman #301-500'),
  one('batman-1940-501', 'DC', 'Batman', 1940, 501, 713, 'Batman #501-713'),
  {
    id: 'batman-moderno',
    publisher: 'DC',
    name: 'Batman moderno (2011-2024)',
    volumes: [
      { name: 'Batman', year: 2011, id: 42721, code: 'N52', title: 'Batman (2011)' },
      { name: 'Batman', year: 2016, id: 91273, code: 'REB', title: 'Batman (2016)', to: 158 },
    ],
  },
  one('wonder-woman-1942', 'DC', 'Wonder Woman', 1942, 1, 329),
  one('justice-league-1960', 'DC', 'Justice League of America', 1960),
  one('flash-1959', 'DC', 'The Flash', 1959, 105, 350),
  one('green-lantern-1960', 'DC', 'Green Lantern', 1960, 1, 224),
  one('aquaman-1962', 'DC', 'Aquaman', 1962, 1, 63),
  one('showcase-1956', 'DC', 'Showcase', 1956, 1, 104),
  one('brave-and-bold-1955', 'DC', 'The Brave and the Bold', 1955, 1, 200),
  {
    id: 'titanes',
    publisher: 'DC',
    name: 'Teen Titans (1966-1988)',
    volumes: [
      { name: 'Teen Titans', year: 1966, code: 'TT' },
      { name: 'The New Teen Titans', year: 1980, code: 'NTT' },
      { name: 'Tales of the Teen Titans', year: 1984, code: 'TTT', from: 41 },
    ],
  },
  {
    id: 'edad-de-oro-dc',
    publisher: 'DC',
    name: 'Edad de Oro DC (1938-1951)',
    volumes: [
      { name: 'All-Star Comics', year: 1940, code: 'ASC' },
      { name: 'Flash Comics', year: 1940, code: 'FC' },
      { name: 'Sensation Comics', year: 1942, code: 'SC' },
      { name: 'All-American Comics', year: 1939, code: 'AAC' },
    ],
  },
  {
    id: 'swamp-thing-1982',
    publisher: 'DC',
    title: 'Swamp Thing',
    volumes: [
      { name: 'The Saga of Swamp Thing', year: 1982 },
      { name: 'Swamp Thing', year: 1986, to: 171 },
    ],
  },
  one('sandman-1989', 'DC', 'The Sandman', 1989, 1, 75),
  one('nightwing-1996', 'DC', 'Nightwing', 1996, 1, 153),
  {
    id: 'clasicos-dc',
    publisher: 'DC',
    name: 'Clásicos y eventos DC',
    volumes: [
      { name: 'Crisis on Infinite Earths', year: 1985, code: 'COIE' },
      { name: 'Watchmen', year: 1986, code: 'WM' },
      { name: 'Batman: The Dark Knight Returns', year: 1986, code: 'DKR' },
      { name: 'Batman: The Killing Joke', year: 1988, code: 'TKJ' },
      { name: 'Batman: The Long Halloween', year: 1996, code: 'TLH' },
      { name: 'Kingdom Come', year: 1996, code: 'KC' },
      { name: 'DC: The New Frontier', year: 2004, code: 'NF' },
      { name: 'Identity Crisis', year: 2004, code: 'IC' },
      { name: 'Infinite Crisis', year: 2005, code: 'INC' },
      { name: 'All Star Superman', year: 2006, code: 'ASS' },
      { name: 'Final Crisis', year: 2008, code: 'FCR' },
      { name: 'Blackest Night', year: 2009, code: 'BN' },
      { name: 'Flashpoint', year: 2011, code: 'FP' },
    ],
  },

  // ── Marvel ──
  {
    id: 'edad-de-oro-marvel',
    publisher: 'Marvel',
    name: 'Edad de Oro Marvel (1939-1949)',
    volumes: [
      { name: 'Marvel Comics', year: 1939, code: 'MC' },
      { name: 'Marvel Mystery Comics', year: 1939, code: 'MMC' },
      { name: 'Captain America Comics', year: 1941, code: 'CAC' },
    ],
  },
  {
    id: 'origenes-marvel',
    publisher: 'Marvel',
    name: 'Orígenes Marvel (1959-1975)',
    volumes: [
      { name: 'Amazing Fantasy', year: 1962, code: 'AF', only: [15] },
      { name: 'Journey into Mystery', year: 1952, code: 'JIM', from: 83, to: 125 },
      { name: 'Tales of Suspense', year: 1959, code: 'TOS', from: 39, to: 99 },
      { name: 'Tales to Astonish', year: 1959, code: 'TTA', from: 27, to: 101 },
      { name: 'Strange Tales', year: 1951, code: 'ST', from: 101, to: 168 },
      { name: 'The Incredible Hulk', year: 1962, code: 'IH' },
      { name: 'Giant-Size X-Men', year: 1975, code: 'GSX' },
    ],
  },
  one('fantastic-four-1961', 'Marvel', 'Fantastic Four', 1961),
  one('fantastic-four-1961-301', 'Marvel', 'Fantastic Four', 1961, 301, 416, 'Fantastic Four #301-416'),
  one('amazing-spider-man-1963', 'Marvel', 'The Amazing Spider-Man', 1963),
  one('amazing-spider-man-1963-301', 'Marvel', 'The Amazing Spider-Man', 1963, 301, 441, 'The Amazing Spider-Man #301-441'),
  one('amazing-spider-man-1963-500', 'Marvel', 'The Amazing Spider-Man', 1963, 500, 700, 'The Amazing Spider-Man #500-700'),
  {
    id: 'spectacular-spider-man-1976',
    publisher: 'Marvel',
    title: 'The Spectacular Spider-Man',
    volumes: [
      { name: 'Peter Parker, the Spectacular Spider-Man', year: 1980 },
      { name: 'The Spectacular Spider-Man', year: 1976, to: 263 },
    ],
  },
  one('web-of-spider-man-1985', 'Marvel', 'Web of Spider-Man', 1985, 1, 129),
  one('spider-man-1990', 'Marvel', 'Spider-Man', 1990, 1, 98),
  one('ultimate-spider-man-2000', 'Marvel', 'Ultimate Spider-Man', 2000, 1, 133),
  one('avengers-1963', 'Marvel', 'The Avengers', 1963),
  one('avengers-1963-301', 'Marvel', 'The Avengers', 1963, 301, 402, 'The Avengers #301-402'),
  one('new-avengers-2004', 'Marvel', 'New Avengers', 2005, 1, 64),
  {
    id: 'x-men-1963',
    publisher: 'Marvel',
    title: 'X-Men',
    volumes: [
      { name: 'The X-Men', year: 1963, to: 141 },
      { name: 'The Uncanny X-Men', year: 1981, from: 142, to: 300 },
    ],
  },
  one('uncanny-x-men-1981-301', 'Marvel', 'The Uncanny X-Men', 1981, 301, 544, 'The Uncanny X-Men #301-544'),
  one('x-men-1991', 'Marvel', 'X-Men', 1991, 1, 113, 'X-Men (1991-2001)'),
  one('new-mutants-1983', 'Marvel', 'The New Mutants', 1983, 1, 100),
  one('x-factor-1986', 'Marvel', 'X-Factor', 1986, 1, 149),
  one('wolverine-1988', 'Marvel', 'Wolverine', 1988, 1, 189),
  one('incredible-hulk-1968', 'Marvel', 'The Incredible Hulk', 1968, 102, 300, 'The Incredible Hulk #102-300'),
  one('incredible-hulk-1968-301', 'Marvel', 'The Incredible Hulk', 1968, 301, 474, 'The Incredible Hulk #301-474'),
  one('thor-1966', 'Marvel', 'Thor', 1966, 126, 300, 'Thor #126-300'),
  {
    id: 'thor-1966-301',
    publisher: 'Marvel',
    title: 'Thor',
    name: 'Thor #301-502',
    volumes: [
      { name: 'Thor', year: 1966, from: 301, to: 502 },
      { name: 'The Mighty Thor', year: 1989, from: 301, to: 502 },
    ],
  },
  one('iron-man-1968', 'Marvel', 'Iron Man', 1968, 1, 332),
  one('captain-america-1968', 'Marvel', 'Captain America', 1968, 100, 300, 'Captain America #100-300'),
  one('captain-america-1968-301', 'Marvel', 'Captain America', 1968, 301, 454, 'Captain America #301-454'),
  one('daredevil-1964', 'Marvel', 'Daredevil', 1964, 1, 191, 'Daredevil #1-191'),
  one('daredevil-1964-192', 'Marvel', 'Daredevil', 1964, 192, 380, 'Daredevil #192-380'),
  {
    id: 'silver-surfer',
    publisher: 'Marvel',
    name: 'Silver Surfer (1968-1998)',
    volumes: [
      { name: 'The Silver Surfer', year: 1968, code: 'SS68' },
      { name: 'Silver Surfer', year: 1987, code: 'SS87' },
    ],
  },
  {
    id: 'ghost-rider',
    publisher: 'Marvel',
    name: 'Ghost Rider (1973-1998)',
    volumes: [
      { name: 'Ghost Rider', year: 1973, code: 'GR73' },
      { name: 'Ghost Rider', year: 1990, code: 'GR90' },
    ],
  },
  one('punisher-1987', 'Marvel', 'The Punisher', 1987, 1, 104),
  one('moon-knight-1980', 'Marvel', 'Moon Knight', 1980, 1, 38),
  {
    id: 'deadpool',
    publisher: 'Marvel',
    name: 'Deadpool (1997-2012)',
    volumes: [
      { name: 'Deadpool', year: 1997, code: 'DP97' },
      { name: 'Deadpool', year: 2008, code: 'DP08' },
    ],
  },
  {
    id: 'eventos-marvel',
    publisher: 'Marvel',
    name: 'Eventos Marvel',
    volumes: [
      { name: 'Marvel Super Heroes Secret Wars', year: 1984, code: 'MSW' },
      { name: 'The Infinity Gauntlet', year: 1991, code: 'IG' },
      { name: 'Marvels', year: 1994, code: 'MVL' },
      { name: 'House of M', year: 2005, code: 'HOM' },
      { name: 'Civil War', year: 2006, code: 'CW' },
      { name: 'Annihilation', year: 2006, code: 'ANN' },
      { name: 'World War Hulk', year: 2007, code: 'WWH' },
      { name: 'Secret Invasion', year: 2008, code: 'SI' },
      { name: 'Avengers vs. X-Men', year: 2012, code: 'AVX' },
      { name: 'Infinity', year: 2013, code: 'INF' },
      { name: 'Secret Wars', year: 2015, code: 'SW' },
    ],
  },
];
