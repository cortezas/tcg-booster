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
import { vinylColor } from '../src/app/core/data/vinyl';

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
  { slug: 'taylor-swift', name: 'Taylor Swift', albums: [['Taylor Swift', 2006], ['Fearless', 2008], ['Speak Now', 2010], ['Red', 2012], ['1989', 2014], ['reputation', 2017], ['Lover', 2019], ['folklore', 2020], ['evermore', 2020], ['Midnights', 2022], ['The Tortured Poets Department', 2024], ['The Life of a Showgirl', 2025]] },
  { slug: 'rosalia', name: 'ROSALÍA', albums: [['Los Ángeles', 2017], ['El Mal Querer', 2018], ['MOTOMAMI', 2022], ['LUX', 2025]] },
  { slug: 'daft-punk', name: 'Daft Punk', albums: [['Homework', 1997], ['Discovery', 2001], ['Human After All', 2005], ['TRON: Legacy', 2010], ['Random Access Memories', 2013]] },
  { slug: 'nirvana', name: 'Nirvana', albums: [['Bleach', 1989], ['Nevermind', 1991], ['Incesticide', 1992], ['In Utero', 1993], ['MTV Unplugged In New York', 1994]] },
  { slug: 'pink-floyd', name: 'Pink Floyd', albums: [['The Piper at the Gates of Dawn', 1967], ['Atom Heart Mother', 1970], ['Meddle', 1971], ['The Dark Side of the Moon', 1973], ['Wish You Were Here', 1975], ['Animals', 1977], ['The Wall', 1979], ['The Division Bell', 1994]] },
  { slug: 'david-bowie', name: 'David Bowie', albums: [['Space Oddity', 1969], ['Hunky Dory', 1971], ['The Rise and Fall of Ziggy Stardust and the Spiders from Mars', 1972], ['Aladdin Sane', 1973], ['Station to Station', 1976], ['Low', 1977], ['"Heroes"', 1977], ['Scary Monsters', 1980], ["Let's Dance", 1983]] },
  { slug: 'shakira', name: 'Shakira', albums: [['Pies Descalzos', 1995], ['¿Dónde Están los Ladrones?', 1998], ['Laundry Service', 2001], ['Fijación Oral, Vol. 1', 2005], ['Oral Fixation, Vol. 2', 2005], ['She Wolf', 2009], ['Sale el Sol', 2010], ['El Dorado', 2017], ['Las Mujeres Ya No Lloran', 2024]] },
  { slug: 'eminem', name: 'Eminem', albums: [['The Slim Shady LP', 1999], ['The Marshall Mathers LP', 2000], ['The Eminem Show', 2002], ['Encore', 2004], ['Relapse', 2009], ['Recovery', 2010], ['The Marshall Mathers LP2', 2013], ['Kamikaze', 2018], ['Music To Be Murdered By', 2020]] },
  { slug: 'prince', name: 'Prince', albums: [['Dirty Mind', 1980], ['1999', 1982], ['Purple Rain', 1984], ['Around the World in a Day', 1985], ['Sign O The Times', 1987], ['Lovesexy', 1988]] },
  { slug: 'whitney-houston', name: 'Whitney Houston', albums: [['Whitney Houston', 1985], ['Whitney', 1987], ["I'm Your Baby Tonight", 1990], ['The Bodyguard', 1992], ['My Love Is Your Love', 1998]] },
  { slug: 'adele', name: 'Adele', albums: [['19', 2008], ['21', 2011], ['25', 2015], ['30', 2021]] },
  { slug: 'coldplay', name: 'Coldplay', albums: [['Parachutes', 2000], ['A Rush of Blood to the Head', 2002], ['X&Y', 2005], ['Viva La Vida or Death and All His Friends', 2008], ['Mylo Xyloto', 2011], ['Ghost Stories', 2014], ['A Head Full of Dreams', 2015], ['Everyday Life', 2019], ['Music Of The Spheres', 2021], ['Moon Music', 2024]] },
  { slug: 'the-rolling-stones', name: 'The Rolling Stones', albums: [['Aftermath', 1966], ['Beggars Banquet', 1968], ['Let It Bleed', 1969], ['Sticky Fingers', 1971], ['Exile On Main St.', 1972], ['Some Girls', 1978], ['Tattoo You', 1981], ['Hackney Diamonds', 2023]] },
  { slug: 'led-zeppelin', name: 'Led Zeppelin', albums: [['Led Zeppelin', 1969], ['Led Zeppelin II', 1969], ['Led Zeppelin III', 1970], ['Led Zeppelin IV', 1971], ['Houses of the Holy', 1973], ['Physical Graffiti', 1975]] },
  { slug: 'ac-dc', name: 'AC/DC', albums: [['High Voltage', 1976], ['Let There Be Rock', 1977], ['Highway to Hell', 1979], ['Back In Black', 1980], ['For Those About to Rock', 1981], ['The Razors Edge', 1990], ['Power Up', 2020]] },
  { slug: 'beyonce', name: 'Beyoncé', albums: [['Dangerously In Love', 2003], ["B'Day", 2006], ['I Am...Sasha Fierce', 2008], ['4', 2011], ['BEYONCÉ', 2013], ['Lemonade', 2016], ['RENAISSANCE', 2022], ['COWBOY CARTER', 2024]] },
  { slug: 'amy-winehouse', name: 'Amy Winehouse', albums: [['Frank', 2003], ['Back To Black', 2006], ['Lioness: Hidden Treasures', 2011]] },
  { slug: 'bob-marley', name: 'Bob Marley & The Wailers', albums: [['Catch A Fire', 1973], ["Burnin'", 1973], ['Natty Dread', 1974], ['Rastaman Vibration', 1976], ['Exodus', 1977], ['Kaya', 1978], ['Survival', 1979], ['Uprising', 1980], ['Legend', 1984]] },
  { slug: 'dua-lipa', name: 'Dua Lipa', albums: [['Dua Lipa', 2017], ['Future Nostalgia', 2020], ['Radical Optimism', 2024]] },
  { slug: 'the-weeknd', name: 'The Weeknd', albums: [['Kiss Land', 2013], ['Beauty Behind The Madness', 2015], ['Starboy', 2016], ['After Hours', 2020], ['Dawn FM', 2022], ['Hurry Up Tomorrow', 2025]] },
  { slug: 'billie-eilish', name: 'Billie Eilish', albums: [['dont smile at me', 2017], ['WHEN WE ALL FALL ASLEEP, WHERE DO WE GO?', 2019], ['Happier Than Ever', 2021], ['HIT ME HARD AND SOFT', 2024]] },
  { slug: 'fleetwood-mac', name: 'Fleetwood Mac', albums: [['Fleetwood Mac', 1975], ['Rumours', 1977], ['Tusk', 1979], ['Mirage', 1982], ['Tango In the Night', 1987]] },
  { slug: 'metallica', name: 'Metallica', albums: [["Kill 'Em All", 1983], ['Ride The Lightning', 1984], ['Master Of Puppets', 1986], ['...And Justice for All', 1988], ['Metallica', 1991], ['Load', 1996], ['Hardwired…To Self-Destruct', 2016], ['72 Seasons', 2023]] },
  { slug: 'elvis-presley', name: 'Elvis Presley', albums: [['Elvis Presley', 1956], ['Elvis', 1956], ['Elvis Is Back!', 1960], ['From Elvis in Memphis', 1969]] },
  { slug: 'oasis', name: 'Oasis', albums: [['Definitely Maybe', 1994], ["(What's The Story) Morning Glory?", 1995], ['Be Here Now', 1997], ['Standing on the Shoulder of Giants', 2000], ['Heathen Chemistry', 2002], ["Don't Believe the Truth", 2005]] },
  { slug: 'radiohead', name: 'Radiohead', albums: [['Pablo Honey', 1993], ['The Bends', 1995], ['OK Computer', 1997], ['Kid A', 2000], ['Amnesiac', 2001], ['Hail To the Thief', 2003], ['In Rainbows', 2007]] },
  { slug: 'alejandro-sanz', name: 'Alejandro Sanz', albums: [['Viviendo Deprisa', 1991], ['3', 1995], ['Más', 1997], ['El Alma al Aire', 2000], ['No Es Lo Mismo', 2003], ['Paraíso Express', 2009]] },
  { slug: 'heroes-del-silencio', name: 'Héroes Del Silencio', albums: [['El Mar No Cesa', 1988], ['Senderos De Traición', 1990], ['El Espíritu Del Vino', 1993], ['Avalancha', 1995]] },
];



/** Canción estrella elegida a mano donde la más escuchada en Deezer no es el éxito del disco («artista/disco»). */
const HIT: Record<string, string> = {
  'michael-jackson/Thriller': 'Billie Jean',
  'michael-jackson/Bad': 'Bad',
  'michael-jackson/Dangerous': 'Black or White',
  'michael-jackson/Invincible': 'You Rock My World',
  'queen/A Kind of Magic': 'A Kind of Magic',
  'the-beatles/Help!': 'Help!',
  "the-beatles/A Hard Day's Night": "A Hard Day's Night",
  'abba/Ring Ring': 'Ring Ring',
  'abba/Waterloo': 'Waterloo',
  'abba/ABBA': 'Mamma Mia',
  'abba/Arrival': 'Dancing Queen',
  'abba/The Album': 'Take a Chance on Me',
  'abba/Super Trouper': 'The Winner Takes It All',
  'taylor-swift/reputation': 'Look What You Made Me Do',
  'nirvana/Bleach': 'About a Girl',
  'nirvana/Nevermind': 'Smells Like Teen Spirit',
  'pink-floyd/The Dark Side of the Moon': 'Money',
  'shakira/Pies Descalzos': 'Estoy Aquí',
  'eminem/The Marshall Mathers LP': 'The Real Slim Shady',
  'eminem/The Eminem Show': 'Without Me',
  'eminem/Encore': 'Mockingbird',
  "whitney-houston/I'm Your Baby Tonight": "I'm Your Baby Tonight",
  'adele/19': 'Chasing Pavements',
  'adele/25': 'Hello',
  'adele/30': 'Easy On Me',
  'beyonce/I Am...Sasha Fierce': 'Halo',
  'beyonce/BEYONCÉ': 'Drunk in Love',
  'beyonce/Lemonade': 'Formation',
  'amy-winehouse/Frank': 'Stronger Than Me',
  'amy-winehouse/Back To Black': 'Back to Black',
  'the-weeknd/After Hours': 'Blinding Lights',
  'fleetwood-mac/Mirage': 'Gypsy',
  'oasis/Definitely Maybe': 'Live Forever',
  'oasis/Standing on the Shoulder of Giants': 'Go Let It Out',
  'radiohead/OK Computer': 'Karma Police',
};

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
interface DzAlbum extends DzAlbumLite {
  fans: number;
  nb_tracks: number;
  label: string;
  genres?: { data: { name: string }[] };
  artist: { id: number };
  tracks?: { data: { title: string; title_short?: string; rank: number }[] };
}

const itunesCache = join(root, 'scripts/.cache/itunes');
/**
 * Fragmento de 30 s de una canción en la búsqueda de iTunes (sin clave; sus enlaces no caducan, los de Deezer sí).
 * Unas 20 búsquedas por minuto: se espera entre una y otra y se guarda la respuesta.
 */
async function itunesPreview(artist: string, track: string): Promise<string | undefined> {
  const term = `${artist} ${track}`;
  const file = join(itunesCache, createHash('sha1').update(term).digest('hex') + '.json');
  let json: { results: { artistName: string; trackName: string; previewUrl?: string }[] };
  if (existsSync(file)) json = JSON.parse(readFileSync(file, 'utf8'));
  else {
    for (let attempt = 0; ; attempt++) {
      await sleep(3200);
      const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=10`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (res.ok) {
        json = (await res.json()) as typeof json;
        break;
      }
      if (attempt >= 4) return undefined;
      await sleep(30000); // 403/429: demasiadas búsquedas.
    }
    mkdirSync(itunesCache, { recursive: true });
    writeFileSync(file, JSON.stringify(json));
  }
  const norm = (t: string) => baseTitle(t).replace(/\s+/g, '');
  const a = norm(artist).slice(0, 6);
  const ok = json.results.filter((r) => r.previewUrl && norm(r.artistName).includes(a));
  return (ok.find((r) => norm(r.trackName) === norm(track)) ?? ok.find((r) => norm(r.trackName).startsWith(norm(track))) ?? ok[0])?.previewUrl;
}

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

type Chosen = DzAlbum & { year: number; track?: string; preview?: string };

function vinylCards(artistSlug: string, artistName: string, albums: Chosen[]): Card[] {
  const byFans = [...albums].sort((a, b) => b.fans - a.fans);
  const gold = new Set(byFans.slice(0, 3).map((a) => a.id));
  const signed = byFans[0]?.id;
  const cards: Card[] = [];
  albums.forEach((a, i) => {
    const year = String(a.year);
    const editions: [string, VinylInfo][] = [
      ['Vinilo negro', { finish: 'black' }],
      ['Vinilo de color', { finish: 'color', color: vinylColor(a.id) }],
      ['Vinilo transparente', { finish: 'clear' }],
      ['Con dibujo', { finish: 'picture' }],
    ];
    if (gold.has(a.id)) editions.push(['Disco de oro', { finish: 'gold' }]);
    if (a.id === signed) editions.push(['Firmado', { finish: 'signed' }]);
    for (const [rarity, finish] of editions) {
      const vinyl: VinylInfo = { ...finish, ...(a.preview ? { track: a.track, preview: a.preview } : {}) };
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
          ...(a.track ? [{ label: 'Canción estrella', value: a.track }] : []),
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
    const chosen: Chosen[] = [];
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
      // La canción más escuchada del disco y su fragmento.
      const top = [...(full.tracks?.data ?? [])].sort((x, y) => y.rank - x.rank)[0];
      const track = HIT[`${def.slug}/${title}`] ?? (top ? (top.title_short || top.title).replace(/\s*[([].*$/, '').replace(/\s+-\s+.*$/, '') : undefined);
      const preview = track ? await itunesPreview(def.name, track) : undefined;
      if (track && !preview) console.warn(`  ${def.name}: sin fragmento de «${track}»`);
      chosen.push({ ...full, title, year, track, preview });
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
