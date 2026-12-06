/**
 * Vinilos (prototipo): discos de artistas famosos desde la API pública de Deezer (sin clave; https://developers.deezer.com).
 *   npx tsx scripts/ingest-vinyl.ts
 * Las respuestas se guardan en `scripts/.cache/deezer` (fuera del repo): volver a ejecutarlo no gasta peticiones.
 *
 * Cada artista es una expansión con su lista de discos clave (ARTISTS, con el año original); de Deezer salen la
 * portada, canciones, sello y fans. Cada disco sale en varias ediciones de vinilo, que son las rarezas:
 *   Vinilo negro · Vinilo de color · Vinilo transparente · Con dibujo (portada impresa) en todos;
 *   Disco de oro en los 3 con más fans; Firmado en el que más.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion, VinylInfo } from '../src/app/core/models';

const API = 'https://api.deezer.com';
const root = process.cwd();
const outDir = join(root, 'src/assets/data/vinilos');
const cacheDir = join(root, 'scripts/.cache/deezer');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Artistas del prototipo y sus discos de estudio clave, con el año ORIGINAL (Deezer da el de la reedición). */
const ARTISTS: { slug: string; name: string; albums: [string, number][] }[] = [
  { slug: 'michael-jackson', name: 'Michael Jackson', albums: [['Got to Be There', 1972], ['Ben', 1972], ['Off the Wall', 1979], ['Thriller', 1982], ['Bad', 1987], ['Dangerous', 1991], ['HIStory', 1995], ['Blood on the Dance Floor', 1997], ['Invincible', 2001], ['Michael', 2010], ['Xscape', 2014]] },
  { slug: 'queen', name: 'Queen', albums: [['Queen', 1973], ['Queen II', 1974], ['Sheer Heart Attack', 1974], ['A Night at the Opera', 1975], ['A Day at the Races', 1976], ['News of the World', 1977], ['Jazz', 1978], ['The Game', 1980], ['Hot Space', 1982], ['The Works', 1984], ['A Kind of Magic', 1986], ['The Miracle', 1989], ['Innuendo', 1991]] },
  { slug: 'the-beatles', name: 'The Beatles', albums: [['Please Please Me', 1963], ['With the Beatles', 1963], ["A Hard Day's Night", 1964], ['Help!', 1965], ['Rubber Soul', 1965], ['Revolver', 1966], ["Sgt. Pepper's Lonely Hearts Club Band", 1967], ['Magical Mystery Tour', 1967], ['The Beatles', 1968], ['Abbey Road', 1969], ['Let It Be', 1970], ['1', 2000]] },
  { slug: 'madonna', name: 'Madonna', albums: [['Madonna', 1983], ['Like a Virgin', 1984], ['True Blue', 1986], ['Like a Prayer', 1989], ['Erotica', 1992], ['Bedtime Stories', 1994], ['Ray of Light', 1998], ['Music', 2000], ['American Life', 2003], ['Confessions on a Dance Floor', 2005], ['Hard Candy', 2008], ['MDNA', 2012]] },
  { slug: 'abba', name: 'ABBA', albums: [['Ring Ring', 1973], ['Waterloo', 1974], ['ABBA', 1975], ['Arrival', 1976], ['The Album', 1977], ['Voulez-Vous', 1979], ['Super Trouper', 1980], ['The Visitors', 1981], ['Voyage', 2021]] },
  { slug: 'bad-bunny', name: 'Bad Bunny', albums: [['X 100PRE', 2018], ['YHLQMDLG', 2020], ['Las que no iban a salir', 2020], ['El Último Tour del Mundo', 2020], ['Un Verano Sin Ti', 2022], ['Nadie sabe lo que va a pasar mañana', 2023], ['Debí tirar más fotos', 2025]] },
];

/** Colores de los vinilos de color (uno por disco, fijo según su id). */
const COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#9b5de5', '#f15bb5', '#00bbf9', '#fee440', '#8ac926', '#ff7b00'];

/** Letra de cada edición en el número (01-N, 01-C…). */
const FINISH_CODE: Record<VinylInfo['finish'], string> = { black: 'N', color: 'C', clear: 'T', picture: 'D', gold: 'O', signed: 'F' };

export const VINYL_RARITIES = ['Vinilo negro', 'Vinilo de color', 'Vinilo transparente', 'Con dibujo', 'Disco de oro', 'Firmado'] as const;

async function get<T>(path: string): Promise<T> {
  const file = join(cacheDir, createHash('sha1').update(path).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as T;
  for (let attempt = 0; ; attempt++) {
    await sleep(150); // Deezer: 50 peticiones cada 5 s.
    const res = await fetch(API + path);
    const json = (await res.json()) as T & { error?: { code: number; message: string } };
    if (json.error) {
      if (json.error.code === 4 && attempt < 5) {
        await sleep(5000);
        continue; // Cuota superada: esperar y repetir.
      }
      throw new Error(`Deezer ${path}: ${json.error.message}`);
    }
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(file, JSON.stringify(json));
    return json;
  }
}

interface DzArtist { id: number; name: string; picture_xl: string; nb_fan: number }
interface DzAlbumLite { id: number; title: string; record_type: string; release_date: string; cover_big: string; cover_xl: string; explicit_lyrics: boolean }
interface DzAlbum extends DzAlbumLite { fans: number; nb_tracks: number; label: string; genres?: { data: { name: string }[] }; artist: { id: number } }

/** Título base para quitar repetidos ("Thriller 25 (Deluxe)" → "thriller"). */
export function baseTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\s*[([][^)\]]*[)\]]/g, '')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\b(25|40|50)(th)?\b|\b(deluxe|remaster(ed)?|expanded|anniversary|edition|special|super)\b/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function vinylCards(artistSlug: string, artistName: string, albums: (DzAlbum & { year: number })[]): Card[] {
  const byFans = [...albums].sort((a, b) => b.fans - a.fans);
  const gold = new Set(byFans.slice(0, 3).map((a) => a.id));
  const signed = byFans[0]?.id;
  const cards: Card[] = [];
  albums.forEach((a, i) => {
    const year = String(a.year);
    const editions: [string, VinylInfo][] = [
      ['Vinilo negro', { finish: 'black' }],
      ['Vinilo de color', { finish: 'color', color: COLORS[a.id % COLORS.length] }],
      ['Vinilo transparente', { finish: 'clear' }],
      ['Con dibujo', { finish: 'picture' }],
    ];
    if (gold.has(a.id)) editions.push(['Disco de oro', { finish: 'gold' }]);
    if (a.id === signed) editions.push(['Firmado', { finish: 'signed' }]);
    for (const [rarity, vinyl] of editions) {
      cards.push({
        id: `vin-${a.id}-${vinyl.finish}`,
        expansionId: artistSlug,
        number: `${String(i + 1).padStart(2, '0')}-${FINISH_CODE[vinyl.finish]}`,
        name: a.title,
        rarity,
        imageSmall: a.cover_big,
        imageLarge: a.cover_xl,
        supertype: 'Álbum',
        subtypes: [year],
        typeLine: artistName,
        facts: [
          { label: 'Año', value: year },
          { label: 'Canciones', value: String(a.nb_tracks) },
          ...(a.label ? [{ label: 'Sello', value: a.label }] : []),
          ...(a.genres?.data[0] ? [{ label: 'Género', value: a.genres.data.map((g) => g.name).slice(0, 2).join(', ') }] : []),
        ],
        vinyl,
      });
    }
  });
  return cards;
}

async function main(): Promise<void> {
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const def of ARTISTS) {
    const found = await get<{ data: DzArtist[] }>(`/search/artist?q=${encodeURIComponent(def.name)}&limit=5`);
    const artist = found.data.find((a) => a.name.toLowerCase() === def.name.toLowerCase()) ?? found.data[0];
    const chosen: (DzAlbum & { year: number })[] = [];
    // Todos sus discos en Deezer (paginado); si no está en la lista, se busca.
    const own: DzAlbumLite[] = [];
    for (let index = 0; ; index += 100) {
      const page = await get<{ data: DzAlbumLite[]; next?: string }>(`/artist/${artist.id}/albums?limit=100&index=${index}`);
      own.push(...page.data);
      if (!page.next) break;
    }
    const clean = (list: DzAlbumLite[]) => list.filter((a) => !/karaoke|live|remix|instrumental|tribute/i.test(a.title));
    for (const [title, year] of def.albums) {
      const want = baseTitle(title);
      const pick = (list: DzAlbumLite[]): DzAlbumLite | undefined =>
        clean(list).filter((a) => baseTitle(a.title) === want).sort((a, b) => (a.record_type === 'album' ? -1 : 0) - (b.record_type === 'album' ? -1 : 0))[0];
      let hit = pick(own);
      // Títulos más largos o más cortos en Deezer («Blood on the Dance Floor / HIStory in the Mix», «Gold»).
      hit ??= clean(own).find((a) => { const b = baseTitle(a.title); return b.startsWith(want + ' ') || want.startsWith(b + ' '); });
      if (!hit) {
        const q = `artist:"${def.name}" album:"${title}"`;
        const res = await get<{ data: (DzAlbumLite & { artist: { id: number } })[] }>(`/search/album?q=${encodeURIComponent(q)}&limit=25`);
        hit = pick(res.data.filter((a) => a.artist.id === artist.id));
      }
      if (!hit) {
        console.warn(`  ${def.name}: no encuentro «${title}»`);
        continue;
      }
      const full = await get<DzAlbum>(`/album/${hit.id}`);
      // Nombre limpio (sin «Remastered 2009», «Deluxe»…): el de la lista.
      chosen.push({ ...full, title, year });
    }
    chosen.sort((a, b) => a.year - b.year);
    const cards = vinylCards(def.slug, artist.name, chosen);
    writeFileSync(join(outDir, 'cards', `${def.slug}.json`), JSON.stringify(cards));
    expansions.push({
      id: def.slug,
      gameId: 'vinilos',
      name: artist.name,
      series: 'Artistas',
      era: 'MAIN',
      releaseDate: `${Math.max(...chosen.map((a) => a.year))}-01-01`,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: artist.picture_xl,
      totalCards: cards.length,
    });
    console.log(`${artist.name}: ${chosen.length}/${def.albums.length} discos, ${cards.length} vinilos`);
  }
  expansions.sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
