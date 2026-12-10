/**
 * Anime: portadas de series y películas, y personajes, desde AniList (API GraphQL pública y gratis para uso no
 * comercial, sin clave; https://docs.anilist.co). Límite: 30 peticiones por minuto (se espera 2,2 s entre peticiones).
 *   npx tsx scripts/ingest-anime.ts
 * Las respuestas se guardan en `scripts/.cache/anilist` (fuera del repo): volver a ejecutarlo no gasta peticiones.
 * Solo obras no adultas (`isAdult: false`).
 *
 * Expansiones (SETS): por épocas (series de TV, cortas, ONA y OVA), películas, Studio Ghibli y personajes.
 * Rareza por popularidad dentro de la expansión (proporcional a su tamaño, para 250 cartas):
 *   Leyenda (top 5) · Fenómeno (6-20) · Éxito (21-50) · Popular (51-100) · Destacado (101-150) · Común;
 *   Joya oculta = fuera del top 100 pero con nota media ≥ 84.
 * Personajes (por favoritos): Icono (1-10) · Ídolo (11-40) · Estrella (41-100) · Protagonista (101-180) ·
 *   Secundario (181-260) · Reparto.
 * El sobre de cada expansión (6 cartas) se calcula con PACKS_PER_CARD, igual que en los cómics.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion } from '../src/app/core/models';

const API = 'https://graphql.anilist.co';
const UA = 'TCGBoosterIngest/1.0 (fan app, non-commercial)';
const root = process.cwd();
const outDir = join(root, 'src/assets/data/anime');
const cacheDir = join(root, 'scripts/.cache/anilist');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let calls = 0;

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const body = JSON.stringify({ query, variables });
  const file = join(cacheDir, createHash('sha1').update(body).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as T;
  for (let attempt = 0; ; attempt++) {
    await sleep(2200);
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': UA }, body });
    calls++;
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after') ?? '60');
      console.log(`Límite de AniList: espero ${wait} s…`);
      await sleep((wait + 2) * 1000);
      continue;
    }
    if (!res.ok) {
      if (attempt >= 4) throw new Error(`AniList ${res.status}: ${await res.text()}`);
      await sleep(5000 * (attempt + 1));
      continue;
    }
    const json = (await res.json()) as { data: T; errors?: unknown };
    if (json.errors) throw new Error(`AniList: ${JSON.stringify(json.errors)}`);
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(file, JSON.stringify(json.data));
    return json.data;
  }
}

interface Media {
  id: number;
  title: { romaji: string | null; english: string | null; native: string | null };
  coverImage: { extraLarge: string | null; large: string | null; color: string | null };
  startDate: { year: number | null; month: number | null };
  season: 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL' | null;
  episodes: number | null;
  format: string | null;
  averageScore: number | null;
  popularity: number;
  genres: string[];
  studios: { nodes: { name: string }[] };
}
interface Character {
  id: number;
  name: { full: string; native: string | null };
  image: { large: string | null };
  favourites: number;
  media: { nodes: { title: { romaji: string | null; english: string | null } }[] };
}

const MEDIA_FIELDS = `id title{romaji english native} coverImage{extraLarge large color} startDate{year month} season episodes
  format averageScore popularity genres studios(isMain:true){nodes{name}}`;

interface SetDef {
  id: string;
  name: string;
  size: number;
  /** Años de estreno (incluidos). */
  from?: number;
  to?: number;
  formats?: string[];
  studio?: number;
  characters?: boolean;
  /** Géneros de AniList (Action, Mecha…): series de TV y películas de ese género que no estén ya en otra expansión. */
  genres?: string[];
  /** Personajes: a partir de este puesto de favoritos (la 2.ª tanda empieza donde acaba la 1.ª). */
  skip?: number;
}

const SERIES = ['TV', 'TV_SHORT', 'ONA', 'OVA'];
const SETS: SetDef[] = [
  { id: 'clasicos-70-80', name: 'Clásicos de los 70 y 80', from: 1960, to: 1989, size: 150, formats: SERIES },
  { id: 'anime-90', name: 'Anime de los 90', from: 1990, to: 1999, size: 200, formats: SERIES },
  { id: 'anime-2000', name: 'Anime de los 2000', from: 2000, to: 2009, size: 250, formats: SERIES },
  { id: 'anime-2010-2014', name: 'Anime 2010-2014', from: 2010, to: 2014, size: 250, formats: SERIES },
  { id: 'anime-2015-2019', name: 'Anime 2015-2019', from: 2015, to: 2019, size: 250, formats: SERIES },
  { id: 'anime-2020', name: 'Anime de los 2020', from: 2020, to: 2026, size: 250, formats: SERIES },
  { id: 'peliculas', name: 'Películas de anime', size: 200, formats: ['MOVIE'] },
  { id: 'studio-ghibli', name: 'Studio Ghibli', size: 40, studio: 21 },
  { id: 'personajes', name: 'Personajes de anime', size: 300, characters: true },
  // 10-12-2026: más anime. Expansiones NUEVAS (las de arriba no se tocan: la rareza va por puesto dentro de cada una).
  { id: 'accion-shonen', name: 'Acción y shōnen', size: 200, genres: ['Action'] },
  { id: 'fantasia-isekai', name: 'Fantasía e isekai', size: 200, genres: ['Fantasy'] },
  { id: 'romance-shojo', name: 'Romance y shōjo', size: 200, genres: ['Romance'] },
  { id: 'vida-cotidiana', name: 'Comedia y vida cotidiana', size: 200, genres: ['Slice of Life', 'Comedy'] },
  { id: 'misterio-terror', name: 'Misterio y terror', size: 150, genres: ['Mystery', 'Horror', 'Psychological'] },
  { id: 'ciencia-ficcion-anime', name: 'Ciencia ficción', size: 150, genres: ['Sci-Fi'] },
  { id: 'mecha', name: 'Mecha', size: 120, genres: ['Mecha'] },
  { id: 'deportes', name: 'Anime de deportes', size: 120, genres: ['Sports'] },
  { id: 'studio-mappa', name: 'MAPPA', size: 40, studio: 569 },
  { id: 'studio-kyoani', name: 'Kyoto Animation', size: 40, studio: 2 },
  { id: 'studio-ufotable', name: 'ufotable', size: 40, studio: 43 },
  { id: 'studio-madhouse', name: 'Madhouse', size: 40, studio: 11 },
  { id: 'personajes-2', name: 'Más personajes de anime', size: 300, characters: true, skip: 300 },
];

const GENRES_ES: Record<string, string> = {
  Action: 'Acción', Adventure: 'Aventura', Comedy: 'Comedia', Drama: 'Drama', Ecchi: 'Ecchi', Fantasy: 'Fantasía',
  Horror: 'Terror', 'Mahou Shoujo': 'Mahō shōjo', Mecha: 'Mecha', Music: 'Música', Mystery: 'Misterio',
  Psychological: 'Psicológico', Romance: 'Romance', 'Sci-Fi': 'Ciencia ficción', 'Slice of Life': 'Costumbrismo',
  Sports: 'Deportes', Supernatural: 'Sobrenatural', Thriller: 'Suspense',
};
const FORMAT_ES: Record<string, string> = {
  TV: 'Serie de TV', TV_SHORT: 'Serie corta', MOVIE: 'Película', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'Especial', MUSIC: 'Videoclip',
};
const SEASON_ES = { WINTER: 'invierno', SPRING: 'primavera', SUMMER: 'verano', FALL: 'otoño' } as const;

const titleOf = (t: { romaji: string | null; english: string | null }) => t.english || t.romaji || '';
const hasImage = (url: string | null | undefined): url is string => !!url && !/\/default\.(jpg|png)$/i.test(url);

/** Cada cuántos sobres sale UNA carta concreta de cada rareza (ver `packConfigFor`). */
const PACKS_PER_CARD: Record<string, number> = {
  Popular: 250,
  Éxito: 1200,
  'Joya oculta': 2500,
  Fenómeno: 6000,
  Leyenda: 25000,
  Protagonista: 250,
  Estrella: 1200,
  Ídolo: 6000,
  Icono: 25000,
};
interface PackBase {
  base: Record<string, number>;
  rest: string;
  reverse: string[];
}
const MEDIA_PACK: PackBase = { base: { Común: 3, Destacado: 1 }, rest: 'Común', reverse: ['Común', 'Destacado'] };
const CHARACTER_PACK: PackBase = { base: { Reparto: 3, Secundario: 1 }, rest: 'Reparto', reverse: ['Reparto', 'Secundario'] };


function packConfigFor(cards: Card[], kind: PackBase): unknown {
  const count: Record<string, number> = {};
  for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
  const hit: Record<string, number> = {};
  let used = 0;
  for (const [rarity, n] of Object.entries(count)) {
    const every = PACKS_PER_CARD[rarity];
    if (!every) continue;
    hit[rarity] = Math.round((n / every) * 1e6) / 1e4; // en %
    used += n / every;
  }
  if (count[kind.rest]) hit[kind.rest] = Math.round(Math.max(0.05, 1 - used) * 1e6) / 1e4;
  const base = Object.fromEntries(Object.entries(kind.base).filter(([r]) => count[r]));
  const fallback = Object.keys(kind.base);
  return {
    id: 'anime-sobre',
    name: 'Sobre de anime (6)',
    slots: [
      { label: 'Normales', count: 4, weights: base, fallback },
      { label: 'Foil (holo inverso)', count: 1, weights: { [kind.rest]: 1 }, reverseFor: kind.reverse, fallback },
      { label: 'Hit (% por sobre, calculado por scripts/ingest-anime.ts)', count: 1, weights: hit, fallback },
    ],
  };
}

/** Rareza por puesto de popularidad (cortes proporcionales al tamaño: 2 %, 8 %, 20 %, 40 %, 60 %). */
function mediaRarity(i: number, size: number, score: number | null): string {
  const cut = (f: number) => Math.max(1, Math.round(size * f));
  if (i < cut(0.02)) return 'Leyenda';
  if (i < cut(0.08)) return 'Fenómeno';
  if (i < cut(0.2)) return 'Éxito';
  if (i >= cut(0.4) && (score ?? 0) >= 84) return 'Joya oculta';
  if (i < cut(0.4)) return 'Popular';
  if (i < cut(0.6)) return 'Destacado';
  return 'Común';
}
const characterRarity = (i: number) =>
  i < 10 ? 'Icono' : i < 40 ? 'Ídolo' : i < 100 ? 'Estrella' : i < 180 ? 'Protagonista' : i < 260 ? 'Secundario' : 'Reparto';

/** Series ya usadas (las expansiones de género no las repiten). */
const usedMedia = new Set<number>();

const COVER_ORDER = ['Leyenda', 'Icono', 'Fenómeno', 'Ídolo', 'Éxito', 'Estrella', 'Joya oculta', 'Popular', 'Protagonista', 'Destacado', 'Secundario', 'Común', 'Reparto'];

async function mediaFor(set: SetDef): Promise<Media[]> {
  const out: Media[] = [];
  if (set.studio) {
    const data = await gql<{ Studio: { media: { nodes: (Media & { type: string; isAdult: boolean })[] } } }>(
      `query($id:Int){ Studio(id:$id){ media(isMain:true, sort:POPULARITY_DESC, perPage:50){ nodes{ type isAdult ${MEDIA_FIELDS} } } } }`,
      { id: set.studio },
    );
    return data.Studio.media.nodes.filter((m) => m.type === 'ANIME' && !m.isAdult && ['MOVIE', 'TV', 'ONA', 'OVA'].includes(m.format ?? '')).slice(0, set.size);
  }
  if (set.genres) {
    // Un género por consulta: con varios en `genre_in` AniList deja de paginar en la 2.ª página.
    const FORMATS = ['TV', 'TV_SHORT', 'ONA', 'OVA', 'MOVIE'];
    const byId = new Map<number, Media>();
    for (const genre of set.genres) {
      let fresh = 0;
      for (let page = 1; fresh < set.size + 20 && page <= 40; page++) {
        const data = await gql<{ Page: { pageInfo: { hasNextPage: boolean }; media: Media[] } }>(
          `query($page:Int,$genres:[String]){ Page(page:$page, perPage:50){
            pageInfo{hasNextPage}
            media(type:ANIME, isAdult:false, sort:POPULARITY_DESC, genre_in:$genres){ ${MEDIA_FIELDS} } } }`,
          { page, genres: [genre] },
        );
        for (const m of data.Page.media) {
          if (usedMedia.has(m.id) || byId.has(m.id) || !FORMATS.includes(m.format ?? '') || m.genres.some((g) => g === 'Ecchi' || g === 'Hentai')) continue;
          byId.set(m.id, m);
          fresh++;
        }
        if (!data.Page.pageInfo.hasNextPage) break;
      }
    }
    return [...byId.values()].sort((a, b) => b.popularity - a.popularity);
  }
  for (let page = 1; out.length < set.size + 20; page++) {
    const data = await gql<{ Page: { pageInfo: { hasNextPage: boolean }; media: Media[] } }>(
      `query($page:Int,$formats:[MediaFormat],$from:FuzzyDateInt,$to:FuzzyDateInt){ Page(page:$page, perPage:50){
        pageInfo{hasNextPage}
        media(type:ANIME, isAdult:false, sort:POPULARITY_DESC, format_in:$formats, startDate_greater:$from, startDate_lesser:$to){ ${MEDIA_FIELDS} } } }`,
      {
        page,
        formats: set.formats,
        ...(set.from ? { from: (set.from - 1) * 10000 + 1231 } : {}),
        ...(set.to ? { to: (set.to + 1) * 10000 + 101 } : {}),
      },
    );
    out.push(...data.Page.media);
    if (!data.Page.pageInfo.hasNextPage) break;
  }
  return out;
}

async function charactersFor(set: SetDef): Promise<Character[]> {
  const out: Character[] = [];
  for (let page = 1; out.length < (set.skip ?? 0) + set.size + 30; page++) {
    const data = await gql<{ Page: { pageInfo: { hasNextPage: boolean }; characters: Character[] } }>(
      `query($page:Int){ Page(page:$page, perPage:50){ pageInfo{hasNextPage}
        characters(sort:FAVOURITES_DESC){ id name{full native} image{large} favourites
          media(sort:POPULARITY_DESC, type:ANIME, perPage:1){ nodes{ title{romaji english} } } } } }`,
      { page },
    );
    out.push(...data.Page.characters);
    if (!data.Page.pageInfo.hasNextPage) break;
  }
  return out;
}

const dateLabel = (m: Media) =>
  m.season && m.startDate.year ? `${SEASON_ES[m.season]} de ${m.startDate.year}` : m.startDate.year ? String(m.startDate.year) : '';

async function main(): Promise<void> {
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  const packConfigs: Record<string, unknown> = {};

  const cfgFile0 = join(root, 'src/app/core/pack/configs/anime.pack-configs.json');
  const cfg0 = existsSync(cfgFile0) ? (JSON.parse(readFileSync(cfgFile0, 'utf8')) as { expansions?: Record<string, unknown> }) : {};
  const sets0 = existsSync(join(outDir, 'sets.json')) ? (JSON.parse(readFileSync(join(outDir, 'sets.json'), 'utf8')) as Expansion[]) : [];
  // ESTABLE (10-12-2026): una expansión que ya existe se queda tal cual (cartas, rarezas y sobre: la gente ya las tiene);
  // solo se generan las nuevas. `--rehacer` las vuelve a generar todas (cambiaría rarezas de cartas que ya tiene alguien).
  const redo = process.argv.includes('--rehacer');
  for (const set of SETS) {
    const file = join(outDir, 'cards', `${set.id}.json`);
    const prev = sets0.find((e) => e.id === set.id);
    if (!redo && existsSync(file) && prev && cfg0.expansions?.[set.id]) {
      const old = JSON.parse(readFileSync(file, 'utf8')) as Card[];
      if (!set.studio && !set.characters) for (const c of old) usedMedia.add(Number(c.id.split('-').pop()));
      packConfigs[set.id] = cfg0.expansions[set.id];
      expansions.push(prev);
      console.log(`${set.id}: se queda como estaba (${old.length} cartas)`);
      continue;
    }
    let cards: Card[];
    let kind: PackBase;
    let dates: string[];
    if (set.characters) {
      const list = (await charactersFor(set)).filter((c) => hasImage(c.image.large)).slice(set.skip ?? 0, (set.skip ?? 0) + set.size);
      kind = CHARACTER_PACK;
      dates = ['2026-01-01'];
      cards = list.map((c, i) => {
        const from = c.media.nodes[0] ? titleOf(c.media.nodes[0].title) : '';
        return {
          id: `anime-${set.id}-${c.id}`,
          expansionId: set.id,
          number: String(i + 1),
          name: c.name.full,
          rarity: characterRarity(i),
          imageSmall: c.image.large!,
          imageLarge: c.image.large!,
          supertype: 'Personaje',
          ...(from ? { typeLine: from } : {}),
          facts: [
            ...(c.name.native ? [{ label: 'Nombre original', value: c.name.native }] : []),
            { label: 'Favoritos en AniList', value: c.favourites.toLocaleString('es-ES') },
          ],
        };
      });
    } else {
      const list = (await mediaFor(set)).filter((m) => hasImage(m.coverImage.extraLarge ?? m.coverImage.large)).slice(0, set.size);
      // Las de género no repiten serie con ninguna otra (las de estudio sí: son su «grandes éxitos»).
      if (!set.studio) for (const m of list) usedMedia.add(m.id);
      kind = MEDIA_PACK;
      dates = list.map((m) => (m.startDate.year ? `${m.startDate.year}-${String(m.startDate.month ?? 1).padStart(2, '0')}-01` : '')).filter(Boolean);
      cards = list.map((m, i) => {
        const studio = m.studios.nodes[0]?.name;
        const original = m.title.native ?? m.title.romaji;
        const genres = m.genres.map((g) => GENRES_ES[g] ?? g).slice(0, 3).join(', ');
        const date = dateLabel(m);
        return {
          id: `anime-${set.id}-${m.id}`,
          expansionId: set.id,
          number: String(i + 1),
          name: titleOf(m.title),
          rarity: mediaRarity(i, list.length, m.averageScore),
          imageSmall: m.coverImage.large ?? m.coverImage.extraLarge!,
          imageLarge: m.coverImage.extraLarge ?? m.coverImage.large!,
          supertype: FORMAT_ES[m.format ?? ''] ?? 'Anime',
          ...(studio ? { typeLine: studio } : {}),
          ...(date ? { subtypes: [date] } : {}),
          facts: [
            ...(original && original !== titleOf(m.title) ? [{ label: 'Título original', value: original }] : []),
            ...(m.episodes && m.format !== 'MOVIE' ? [{ label: 'Episodios', value: String(m.episodes) }] : []),
            ...(genres ? [{ label: 'Géneros', value: genres }] : []),
            ...(m.averageScore ? [{ label: 'Nota media', value: `${m.averageScore}/100` }] : []),
          ],
        };
      });
    }
    writeFileSync(join(outDir, 'cards', `${set.id}.json`), JSON.stringify(cards));
    packConfigs[set.id] = packConfigFor(cards, kind);
    dates.sort();
    const best = [...cards].sort((a, b) => COVER_ORDER.indexOf(a.rarity) - COVER_ORDER.indexOf(b.rarity))[0];
    expansions.push({
      id: set.id,
      gameId: 'anime',
      name: set.name,
      series: set.characters ? 'Personajes' : set.studio ? 'Estudios' : set.genres ? 'Géneros' : set.formats?.includes('MOVIE') ? 'Películas' : 'Series',
      releaseDate: set.to ? `${set.to}-12-31` : (dates[dates.length - 1] ?? '2026-01-01'),
      logoUrl: '',
      symbolUrl: '',
      coverUrl: best?.imageSmall,
      totalCards: cards.length,
    });
    const tally: Record<string, number> = {};
    for (const c of cards) tally[c.rarity] = (tally[c.rarity] ?? 0) + 1;
    console.log(`${set.id}: ${cards.length} cartas`, JSON.stringify(tally));
  }

  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions, null, 1) + '\n');
  const cfgFile = join(root, 'src/app/core/pack/configs/anime.pack-configs.json');
  const cfg = existsSync(cfgFile) ? (JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>) : {};
  cfg['gameId'] = 'anime';
  cfg['godPack'] = {
    chance: 0.0005,
    weights: { Popular: 30, Protagonista: 30, Éxito: 20, Estrella: 20, 'Joya oculta': 12, Fenómeno: 8, Ídolo: 8, Leyenda: 2, Icono: 2 },
    fallback: ['Destacado', 'Secundario'],
  };
  // Por si alguna expansión no tuviera el suyo (todas lo tienen en `expansions`).
  cfg['default'] = {
    id: 'anime-sobre',
    name: 'Sobre de anime (6)',
    slots: [
      { label: 'Normales', count: 4, weights: { Común: 3, Destacado: 1 }, fallback: ['Común'] },
      { label: 'Foil (holo inverso)', count: 1, weights: { Común: 1 }, reverseFor: ['Común', 'Destacado'], fallback: ['Común'] },
      { label: 'Hit', count: 1, weights: { Común: 70, Destacado: 20, Popular: 8, Éxito: 1.5, 'Joya oculta': 0.4, Fenómeno: 0.3, Leyenda: 0.05 }, fallback: ['Común'] },
    ],
  };
  cfg['eras'] = {};
  cfg['expansions'] = packConfigs;
  writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');
  console.log(`Hecho (${calls} peticiones a AniList; el resto, de la caché).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
