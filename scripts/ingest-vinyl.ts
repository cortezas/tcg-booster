/**
 * Vinilos (prototipo): discos de artistas famosos desde la API pública de Deezer (sin clave; https://developers.deezer.com).
 *   npx tsx scripts/ingest-vinyl.ts
 * Las respuestas se guardan en `scripts/.cache/deezer` (fuera del repo): volver a ejecutarlo no gasta peticiones.
 *
 * Cada género es una expansión (GENRES) con sus artistas y los ALBUMS_PER_ARTIST discos más escuchados de cada uno;
 * ARTISTS guarda la lista de discos con el año original de los que la tienen. De Deezer salen la portada, canciones,
 * sello y fans. Los acabados de vinilo son las rarezas y van por fans en el género (`vinylEditions`): los 12 primeros
 * en negro y transparente (y los de arriba con dibujo, de oro y firmado), del 13 al 36 de color y el resto en negro.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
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
  { slug: 'the-beatles', name: 'The Beatles', albums: [['Please Please Me', 1963], ['With the Beatles', 1963], ["A Hard Day's Night", 1964], ['Help!', 1965], ['Rubber Soul', 1965], ['Revolver', 1966], ["Sgt. Pepper's Lonely Hearts Club Band", 1967], ['Magical Mystery Tour', 1967], ['The Beatles', 1968], ['Abbey Road', 1969], ['Let It Be', 1970]] },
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
  // 07-12-2026: más artistas.
  { slug: 'mecano', name: 'Mecano', albums: [['Mecano', 1982], ['¿Dónde Está el País de las Hadas?', 1983], ['Ya Viene el Sol', 1984], ['Entre el Cielo y el Suelo', 1986], ['Descanso Dominical', 1988], ['Aidalai', 1991]] },
  { slug: 'estopa', name: 'Estopa', albums: [['Estopa', 1999], ['Destrangis', 2001], ['¿La Calle Es Tuya?', 2004], ['Voces de Ultrarrumba', 2005], ['Allenrok', 2008], ['Estopa 2.0', 2011], ['Rumba a lo Desconocido', 2015], ['Fuego', 2019]] },
  { slug: 'rihanna', name: 'Rihanna', albums: [['Music of the Sun', 2005], ['A Girl Like Me', 2006], ['Good Girl Gone Bad', 2007], ['Rated R', 2009], ['Loud', 2010], ['Talk That Talk', 2011], ['Unapologetic', 2012], ['ANTI', 2016]] },
  { slug: 'lady-gaga', name: 'Lady Gaga', albums: [['The Fame', 2008], ['The Fame Monster', 2009], ['Born This Way', 2011], ['ARTPOP', 2013], ['Joanne', 2016], ['Chromatica', 2020], ['MAYHEM', 2025]] },
  { slug: 'bruno-mars', name: 'Bruno Mars', albums: [['Doo-Wops & Hooligans', 2010], ['Unorthodox Jukebox', 2012], ['24K Magic', 2016]] },
  { slug: 'linkin-park', name: 'Linkin Park', albums: [['Hybrid Theory', 2000], ['Meteora', 2003], ['Minutes to Midnight', 2007], ['A Thousand Suns', 2010], ['Living Things', 2012], ['The Hunting Party', 2014], ['One More Light', 2017], ['From Zero', 2024]] },
  { slug: 'arctic-monkeys', name: 'Arctic Monkeys', albums: [["Whatever People Say I Am, That's What I'm Not", 2006], ['Favourite Worst Nightmare', 2007], ['Humbug', 2009], ['Suck It and See', 2011], ['AM', 2013], ['Tranquility Base Hotel & Casino', 2018], ['The Car', 2022]] },
  { slug: 'u2', name: 'U2', albums: [['Boy', 1980], ['War', 1983], ['The Unforgettable Fire', 1984], ['The Joshua Tree', 1987], ['Achtung Baby', 1991], ['Zooropa', 1993], ["All That You Can't Leave Behind", 2000], ['How To Dismantle An Atomic Bomb', 2004]] },
  { slug: 'karol-g', name: 'KAROL G', albums: [['Unstoppable', 2017], ['Ocean', 2019], ['KG0516', 2021], ['MAÑANA SERÁ BONITO', 2023], ['Tropicoqueta', 2025]] },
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
type ItunesSong = { artistName: string; trackName: string; collectionName?: string; previewUrl?: string };

async function itunesSearch(term: string): Promise<{ results: ItunesSong[] }> {
  const file = join(itunesCache, createHash('sha1').update(term).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  let json: { results: ItunesSong[] } | undefined;
  for (let attempt = 0; ; attempt++) {
    await sleep(3200);
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=25`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.ok) {
      json = (await res.json()) as { results: ItunesSong[] };
      break;
    }
    if (attempt >= 4) return { results: [] };
    await sleep(30000); // 403/429: demasiadas búsquedas.
  }
  mkdirSync(itunesCache, { recursive: true });
  writeFileSync(file, JSON.stringify(json));
  return json;
}

/**
 * Fragmento de la canción estrella. Si iTunes no la encuentra por «artista canción», se busca por «artista disco» y se
 * coge esa canción del disco o, si no está, otra del disco (08-12-2026: 34 discos se quedaban sin canción).
 */
async function itunesPreview(artist: string, track: string, album?: string): Promise<{ track: string; preview: string } | undefined> {
  // Sin tildes ni diéresis: en iTunes JAY-Z sale como «JAŸ-Z».
  const norm = (t: string) => baseTitle(t.normalize('NFD').replace(/[̀-ͯ]/g, '')).replace(/\s+/g, '');
  // Mismo criterio que antes del 08-12 para no cambiar las canciones que ya estaban bien.
  const a = norm(artist).slice(0, 6);
  const byArtist = (r: ItunesSong) => !!r.previewUrl && norm(r.artistName).includes(a);
  const pick = (list: ItunesSong[]) => list.find((r) => norm(r.trackName) === norm(track)) ?? list.find((r) => norm(r.trackName).startsWith(norm(track)));
  const out = (r: ItunesSong | undefined, name = track) => (r?.previewUrl ? { track: name, preview: r.previewUrl } : undefined);
  const first = (await itunesSearch(`${artist} ${track}`)).results.filter(byArtist);
  if (first.length || !album) return out(pick(first) ?? first[0]);
  const fromAlbum = (await itunesSearch(`${artist} ${album}`)).results.filter(byArtist);
  const sameAlbum = fromAlbum.filter((r) => r.collectionName && norm(r.collectionName).startsWith(norm(album).slice(0, 8)));
  const hit = pick(sameAlbum) ?? pick(fromAlbum);
  if (hit) return out(hit);
  // Otra canción del mismo disco: se enseña su nombre (no la que dijo Deezer).
  const other = sameAlbum[0];
  if (other) return out(other, other.trackName.replace(/\s*[([].*$/, '').replace(/\s+-\s+.*$/, ''));
  return out(first[0]);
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

type Chosen = DzAlbum & { year: number; artistName: string; artistSlug: string; iconic: boolean; track?: string; preview?: string };

/**
 * Discos imprescindibles: entran siempre en el género de su artista y se ordenan por delante en las rarezas (los fans
 * de Deezer premian a veces reediciones y discos recientes por encima de los clásicos).
 */
const ICONIC: Record<string, string[]> = {
  'Michael Jackson': ['Thriller', 'Bad'],
  Madonna: ['Like a Prayer'],
  'Taylor Swift': ['1989'],
  Adele: ['21'],
  'Whitney Houston': ['Whitney'],
  Queen: ['A Night at the Opera'],
  'The Beatles': ['Abbey Road', "Sgt. Pepper's Lonely Hearts Club Band", 'Revolver'],
  'The Rolling Stones': ['Sticky Fingers'],
  'Led Zeppelin': ['Led Zeppelin IV'],
  'Pink Floyd': ['The Dark Side of the Moon', 'The Wall'],
  'David Bowie': ['The Rise and Fall of Ziggy Stardust and the Spiders from Mars'],
  'AC/DC': ['Back In Black'],
  'Fleetwood Mac': ['Rumours'],
  Nirvana: ['Nevermind'],
  Radiohead: ['OK Computer'],
  Oasis: ["(What's the Story) Morning Glory?"],
  Metallica: ['Metallica', 'Master of Puppets'],
  'Iron Maiden': ['The Number of the Beast'],
  'Black Sabbath': ['Paranoid'],
  Eminem: ['The Marshall Mathers LP'],
  'Kendrick Lamar': ['good kid, m.A.A.d city'],
  'Dr. Dre': ['2001'],
  'Bad Bunny': ['Un Verano Sin Ti'],
  Shakira: ['Pies Descalzos', '¿Dónde Están los Ladrones?'],
  'Daddy Yankee': ['Barrio Fino'],
  'ROSALÍA': ['El Mal Querer'],
  'Héroes Del Silencio': ['Senderos de traición'],
  'Alejandro Sanz': ['Más'],
  Mecano: ['Entre el cielo y el suelo'],
  'Daft Punk': ['Discovery', 'Random Access Memories'],
  'Amy Winehouse': ['Back To Black'],
  'Marvin Gaye': ["What's Going On"],
  'Stevie Wonder': ['Songs in the Key of Life'],
  'Miles Davis': ['Kind of Blue'],
  'John Coltrane': ['A Love Supreme'],
  'Bob Marley & The Wailers': ['Legend', 'Exodus'],
};
const isIconic = (artist: string, title: string) =>
  (ICONIC[artist] ?? []).some((t) => baseTitle(t) === baseTitle(title));
/** Orden de fama dentro del género: primero los imprescindibles, luego por fans. */
const byFame = (a: Chosen, b: Chosen) => Number(b.iconic) - Number(a.iconic) || b.fans - a.fans;

/**
 * Colecciones por género (07-12-2026; antes, una por artista con pocos discos y cada uno en 4-6 acabados con la misma
 * portada). Cada género junta a sus artistas con sus ALBUMS_PER_ARTIST discos más escuchados en Deezer. Los artistas
 * de ARTISTS usan su lista con el año original; el resto, sus álbumes de estudio (sin directos ni recopilatorios) y el
 * año más antiguo entre las versiones del disco (Deezer suele dar el de la reedición).
 */
const GENRES: { slug: string; name: string; artists: string[]; eps?: boolean }[] = [
  {
    slug: 'pop',
    name: 'Pop',
    artists: ['Michael Jackson', 'Madonna', 'Taylor Swift', 'Lady Gaga', 'Rihanna', 'Beyoncé', 'Dua Lipa', 'The Weeknd', 'Billie Eilish', 'Bruno Mars', 'Adele', 'Whitney Houston', 'ABBA', 'Ed Sheeran', 'Harry Styles', 'Ariana Grande', 'Katy Perry', 'Britney Spears', 'Justin Bieber', 'Sabrina Carpenter', 'Olivia Rodrigo', 'Elton John', 'Lana Del Rey', 'Miley Cyrus', 'Doja Cat', 'Lorde', 'Sia', 'George Michael', 'Robbie Williams', 'Charli xcx'],
  },
  {
    slug: 'rock-clasico',
    name: 'Rock clásico',
    artists: ['Queen', 'The Beatles', 'The Rolling Stones', 'Led Zeppelin', 'Pink Floyd', 'David Bowie', 'AC/DC', 'Fleetwood Mac', 'The Doors', 'Jimi Hendrix', 'Bruce Springsteen', 'Eagles', 'Dire Straits', 'Bon Jovi', "Guns N' Roses", 'U2', 'The Who', 'Elvis Presley', 'Prince', 'The Police', 'Aerosmith', 'Deep Purple', 'Lynyrd Skynyrd', 'The Beach Boys', 'KISS', 'Santana', 'Van Halen'],
  },
  {
    slug: 'rock-alternativo',
    name: 'Rock alternativo e indie',
    artists: ['Nirvana', 'Radiohead', 'Oasis', 'Coldplay', 'Arctic Monkeys', 'Linkin Park', 'Red Hot Chili Peppers', 'Foo Fighters', 'Pearl Jam', 'The Killers', 'Muse', 'Green Day', 'The Strokes', 'Imagine Dragons', 'Blur', 'The Cure', 'R.E.M.', 'Tame Impala', 'Kings of Leon', 'The Smiths', 'Depeche Mode', 'Pixies', 'Florence + The Machine', 'Twenty One Pilots', 'Franz Ferdinand', 'Gorillaz'],
  },
  {
    slug: 'metal',
    name: 'Metal',
    artists: ['Metallica', 'Iron Maiden', 'Black Sabbath', 'Slipknot', 'System Of A Down', 'Megadeth', 'Judas Priest', 'Rammstein', 'Avenged Sevenfold', 'Pantera', 'Ghost', 'Gojira', 'Motörhead', 'Korn', 'Bring Me The Horizon', 'Slayer', 'Dream Theater', 'Tool', 'Deftones', 'Lamb of God', 'Mastodon', 'Sepultura', 'Dio'],
  },
  {
    slug: 'hip-hop',
    name: 'Hip-hop y rap',
    artists: ['Eminem', 'Kendrick Lamar', 'Drake', 'Kanye West', 'Travis Scott', 'JAY-Z', '2Pac', 'The Notorious B.I.G.', 'Nas', 'Snoop Dogg', '50 Cent', 'Dr. Dre', 'OutKast', 'J. Cole', 'Tyler, The Creator', 'Post Malone', 'Mac Miller', 'A Tribe Called Quest', 'Wu-Tang Clan', 'Lil Wayne', 'Nicki Minaj', 'Cardi B', 'Run-DMC', 'Beastie Boys', 'Missy Elliott'],
  },
  {
    slug: 'latino',
    name: 'Latino y reguetón',
    artists: ['Bad Bunny', 'KAROL G', 'Shakira', 'J Balvin', 'Daddy Yankee', 'Rauw Alejandro', 'Ozuna', 'Feid', 'Anuel AA', 'Myke Towers', 'Peso Pluma', 'Maluma', 'Romeo Santos', 'Ricky Martin', 'Juanes', 'Marc Anthony', 'Don Omar', 'Wisin & Yandel', 'Juan Luis Guerra', 'Carlos Vives', 'Luis Fonsi', 'Nicky Jam', 'Sech', 'Becky G', 'Camilo', 'Selena', 'Arcángel', 'De La Ghetto', 'Tito El Bambino', 'Farruko', 'Zion & Lennox', 'Plan B', 'Jhayco', 'Manuel Turizo', 'Lunay', 'Lenny Tavárez', 'Bryant Myers', 'Jowell & Randy', 'Yandel', 'Tego Calderón', 'Ivy Queen', 'Natti Natasha', 'Anitta', 'Ñengo Flow', 'Blessd', 'Ryan Castro', 'Young Miko', 'Wisin', 'Eladio Carrión', 'Jay Wheeler'],
  },
  {
    slug: 'espanola',
    name: 'Música española',
    artists: ['ROSALÍA', 'Alejandro Sanz', 'Héroes Del Silencio', 'Mecano', 'Estopa', 'Extremoduro', 'Fito & Fitipaldis', 'La Oreja de Van Gogh', 'Melendi', 'Joaquín Sabina', 'Vetusta Morla', 'Aitana', 'C. Tangana', 'Pablo Alborán', 'Quevedo', 'El Canto del Loco', 'Amaral', 'Leiva', 'Raphael', 'Love of Lesbian', 'Manolo García', 'Bunbury', 'Dani Martín', 'Antonio Orozco', 'David Bisbal', 'Malú', 'Pereza', 'Izal'],
  },
  {
    slug: 'electronica',
    name: 'Electrónica',
    artists: ['Daft Punk', 'Avicii', 'Calvin Harris', 'David Guetta', 'The Chemical Brothers', 'deadmau5', 'Skrillex', 'Swedish House Mafia', 'Martin Garrix', 'Justice', 'Disclosure', 'Kygo', 'Fred again..', 'The Prodigy', 'Moby', 'Aphex Twin', 'Massive Attack', 'Kraftwerk', 'Jean-Michel Jarre', 'Fatboy Slim', 'Zedd', 'Marshmello', 'Tiësto', 'Underworld', 'Röyksopp'],
  },
  {
    slug: 'rnb-soul',
    name: 'R&B y soul',
    artists: ['Amy Winehouse', 'Stevie Wonder', 'Marvin Gaye', 'Aretha Franklin', 'Frank Ocean', 'SZA', 'Alicia Keys', 'Usher', 'Earth, Wind & Fire', 'James Brown', 'Lauryn Hill', 'Erykah Badu', 'Childish Gambino', 'Daniel Caesar', 'Mariah Carey', 'Janet Jackson', 'Otis Redding', 'Sade', 'Al Green', 'Bill Withers', 'H.E.R.', 'Brandy', 'TLC', "Destiny's Child"],
  },
  {
    slug: 'jazz-blues-reggae',
    name: 'Jazz, blues y reggae',
    artists: ['Miles Davis', 'John Coltrane', 'Frank Sinatra', 'Nina Simone', 'Ella Fitzgerald', 'Louis Armstrong', 'B.B. King', 'Bob Marley & The Wailers', 'Ray Charles', 'Billie Holiday', 'Norah Jones', 'Chet Baker', 'Etta James', 'Dave Brubeck', 'Peter Tosh', 'Duke Ellington', 'Herbie Hancock', 'Thelonious Monk', 'Muddy Waters', 'Stevie Ray Vaughan', 'Jimmy Cliff', 'Toots & The Maytals', 'Diana Krall'],
  },
  // 08-12-2026: géneros nuevos (al final, para no mover las rarezas de los que ya había).
  {
    slug: 'movida',
    name: 'La Movida y pop-rock español',
    artists: ['Hombres G', 'Radio Futura', 'Nacha Pop', 'Los Secretos', 'Loquillo', 'Siniestro Total', 'Gabinete Caligari', 'Duncan Dhu', 'Alaska y Dinarama', 'El Último de la Fila', 'Los Rodríguez', 'Celtas Cortos', 'Barricada', 'Rosendo', 'Los Suaves', 'Platero y Tú', 'Ilegales', 'La Unión', 'Burning', 'Golpes Bajos', 'Danza Invisible', 'Los Ronaldos', 'Los Planetas', 'La Guardia', 'Tequila', 'Mikel Erentxun'],
  },
  {
    slug: 'flamenco-rumba',
    name: 'Flamenco y rumba',
    artists: ['Camarón de la Isla', 'Paco de Lucía', 'Lola Flores', 'Rocío Jurado', 'Isabel Pantoja', 'Niña Pastori', 'Ketama', 'Los Chichos', 'Las Grecas', 'Diego El Cigala', 'Estrella Morente', 'Enrique Morente', 'Kiko Veneno', 'Rosario', 'Los Delinqüentes', 'Pata Negra', 'Remedios Amaya', 'Tomatito', 'Peret', 'Gipsy Kings', 'El Barrio', 'Raimundo Amador', 'Vicente Amigo', 'Chambao', 'Miguel Poveda', 'Ojos de Brujo'],
  },
  {
    slug: 'urbano-espanol',
    name: 'Urbano español',
    artists: ['Rels B', 'Bad Gyal', 'Lola Indigo', 'Saiko', 'Morad', 'Recycled J', 'Natos y Waor', 'Kidd Keo', 'Yung Beef', 'Dellafuente', 'Cruz Cafuné', 'Delaossa', 'Mora', 'Hens', 'Ana Mena', 'Mala Rodríguez', 'Bejo', 'SFDK', 'Omar Montes', 'Ayax y Prok', 'Kase.O', 'Nathy Peluso', 'Rojuu', 'Dano', 'Juancho Marqués', 'Rayden', 'Violadores del Verso', 'Nach', 'ToteKing', 'Hard GZ', 'Foyone', 'Arkano', 'Porta', 'El Chojin', 'Haze', 'Shotta', 'Sho-Hai', 'Falsalarma', 'Cecilio G', 'Al Safir', 'Beny Jr', 'Ergo Pro', 'Xhelazz', 'Lírico', 'Zatu', 'Juaninacka'],
  },
  {
    slug: 'kpop',
    name: 'K-pop',
    eps: true,
    artists: ['BTS', 'BLACKPINK', 'TWICE', 'Stray Kids', 'SEVENTEEN', 'EXO', 'BIGBANG', 'NewJeans', 'aespa', 'IVE', 'LE SSERAFIM', 'ATEEZ', 'ENHYPEN', 'TOMORROW X TOGETHER', 'Red Velvet', 'ITZY', 'NCT 127', 'Jung Kook', 'BABYMONSTER', '(G)I-DLE', 'MAMAMOO', 'SHINee', "Girls' Generation", 'ZEROBASEONE', 'RIIZE', 'Jimin'],
  },
  {
    slug: 'disco-funk',
    name: 'Disco y funk',
    artists: ['Bee Gees', 'Donna Summer', 'CHIC', 'Kool & The Gang', 'Gloria Gaynor', 'Boney M.', 'Village People', 'Diana Ross', 'Barry White', 'Parliament', 'Sly & The Family Stone', 'Chaka Khan', 'Jamiroquai', 'The Jackson 5', 'Commodores', 'Rick James', 'Kylie Minogue', 'Earth, Wind & Fire', 'The Trammps', 'KC and The Sunshine Band', 'Sister Sledge', 'Cerrone', 'Giorgio Moroder', 'Lionel Richie', 'George Clinton', 'Zapp'],
  },
  {
    slug: 'country-folk',
    name: 'Country y folk',
    artists: ['Johnny Cash', 'Dolly Parton', 'Willie Nelson', 'Bob Dylan', 'Simon & Garfunkel', 'Neil Young', 'Joni Mitchell', 'Shania Twain', 'Garth Brooks', 'Luke Combs', 'Morgan Wallen', 'Chris Stapleton', 'Zach Bryan', 'Kacey Musgraves', 'Leonard Cohen', 'Cat Stevens', 'Creedence Clearwater Revival', 'Mumford & Sons', 'Kenny Rogers', 'Tim McGraw', 'Carrie Underwood', 'Alan Jackson', 'Emmylou Harris', 'John Denver', 'Tracy Chapman', 'Bon Iver'],
  },
  {
    slug: 'punk',
    name: 'Punk y pop punk',
    artists: ['Ramones', 'Sex Pistols', 'The Clash', 'blink-182', 'The Offspring', 'Sum 41', 'My Chemical Romance', 'Paramore', 'Fall Out Boy', 'Bad Religion', 'Rancid', 'NOFX', 'Simple Plan', 'Avril Lavigne', 'Misfits', 'Dead Kennedys', 'Social Distortion', 'Good Charlotte', 'Iggy Pop', 'The Stooges', 'Buzzcocks', 'Descendents', 'Pennywise', 'Anti-Flag', 'Yellowcard', 'Jimmy Eat World'],
  },
];

/** Discos de cada artista (sus más escuchados). */
/** 10-12-2026: de 5 a 8 (y 8 artistas más por género). Lo que ya había se queda igual (ver `main`). */
const ALBUMS_PER_ARTIST = 8;

/**
 * Acabados (rarezas) de un disco según su puesto de fans en el género (0 = el que más):
 *   puestos 1-12: negro + transparente (1-8 también con dibujo; 1-3 disco de oro; 1 firmado)
 *   puestos 13-36: de color
 *   resto: negro
 */
export function vinylEditions(rank: number, albumId: number): [string, VinylInfo][] {
  if (rank >= 36) return [['Vinilo negro', { finish: 'black' }]];
  if (rank >= 12) return [['Vinilo de color', { finish: 'color', color: vinylColor(albumId) }]];
  const out: [string, VinylInfo][] = [
    ['Vinilo negro', { finish: 'black' }],
    ['Vinilo transparente', { finish: 'clear' }],
  ];
  if (rank < 8) out.push(['Con dibujo', { finish: 'picture' }]);
  if (rank < 3) out.push(['Disco de oro', { finish: 'gold' }]);
  if (rank === 0) out.push(['Firmado', { finish: 'signed' }]);
  return out;
}

/** Huella de la portada (el md5 de su URL en Deezer): dos versiones con la misma portada son el mismo disco. */
function coverKey(a: { cover_big: string }): string {
  return /\/cover\/([0-9a-f]+)\//.exec(a.cover_big)?.[1] ?? a.cover_big;
}

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Directos, recopilatorios y demás: no son discos de estudio. */
const NOT_STUDIO = /karaoke|\blive\b|en directo|en vivo|ao vivo|remix|instrumental|tribute|greatest hits|best of|\bhits\b|collection|essential|anthology|the very best|lo mejor|grandes [eé]xitos|unplugged|acoustic|sessions|b-sides|rarities|soundtrack|edici[oó]n especial gira|track by track|commentary|\bultimate\b/i;

function vinylCards(genreSlug: string, albums: Chosen[], offset = 0): Card[] {
  const rank = new Map([...albums].sort(byFame).map((a, i) => [a.id, i]));
  const cards: Card[] = [];
  albums.forEach((a, j) => {
    const i = offset + j;
    const year = String(a.year);
    for (const [rarity, finish] of vinylEditions(rank.get(a.id)!, a.id)) {
      const vinyl: VinylInfo = { ...finish, ...(a.preview ? { track: a.track, preview: a.preview } : {}) };
      cards.push({
        id: `vin-${a.id}-${vinyl.finish}`,
        expansionId: genreSlug,
        number: `${String(i + 1).padStart(3, '0')}-${FINISH_CODE[vinyl.finish]}`,
        name: a.title,
        rarity,
        imageSmall: a.cover_big,
        imageLarge: a.cover_xl,
        supertype: 'Álbum',
        subtypes: [year],
        typeLine: a.artistName,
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

/** Artista de Deezer por nombre: el de nombre exacto con más fans (o el primero). */
async function findArtist(name: string): Promise<DzArtist> {
  const found = await get<{ data: DzArtist[] }>(`/search/artist?q=${encodeURIComponent(name)}&limit=10`);
  const exact = found.data.filter((a) => a.name.toLowerCase() === name.toLowerCase()).sort((a, b) => b.nb_fan - a.nb_fan);
  return exact[0] ?? found.data[0];
}

async function allAlbums(artistId: number): Promise<DzAlbumLite[]> {
  const own: DzAlbumLite[] = [];
  for (let index = 0; ; index += 100) {
    const page = await get<{ data: DzAlbumLite[]; next?: string }>(`/artist/${artistId}/albums?limit=100&index=${index}`);
    own.push(...page.data);
    if (!page.next) break;
  }
  return own;
}

/** Canción estrella del disco (la más escuchada, o la elegida a mano en HIT) y su fragmento de iTunes. */
async function star(artistSlug: string, artistName: string, title: string, full: DzAlbum): Promise<{ track?: string; preview?: string }> {
  const top = [...(full.tracks?.data ?? [])].sort((x, y) => y.rank - x.rank)[0];
  const track = HIT[`${artistSlug}/${title}`] ?? (top ? (top.title_short || top.title).replace(/\s*[([].*$/, '').replace(/\s+-\s+.*$/, '') : undefined);
  const found = track ? await itunesPreview(artistName, track, title) : undefined;
  if (track && !found) console.warn(`  ${artistName}: sin fragmento de «${track}» (${title})`);
  return found ?? { track };
}

/** Los discos de un artista para su género. */
async function artistAlbums(name: string, usedIds: Set<number>, usedCovers: Set<string>, eps = false, have: Map<string, number> = new Map()): Promise<Chosen[]> {
  const artist = await findArtist(name);
  if (!artist) {
    console.warn(`  no encuentro a ${name}`);
    return [];
  }
  const known = ARTISTS.find((a) => a.name.toLowerCase() === name.toLowerCase());
  const artistSlug = known?.slug ?? slugOf(name);
  const own = (await allAlbums(artist.id)).filter((a) => !usedIds.has(a.id));
  const studio = own.filter((a) => (a.record_type === 'album' || (eps && a.record_type === 'ep')) && !NOT_STUDIO.test(a.title));
  const firstYear = (lite: DzAlbumLite) => {
    const want = baseTitle(lite.title);
    const years = own.filter((a) => baseTitle(a.title) === want && coverKey(a) === coverKey(lite)).map((a) => Number(a.release_date?.slice(0, 4))).filter((y) => y > 1900);
    return years.length ? Math.min(...years) : 0;
  };

  // Candidatos: los de su lista (con año) o sus álbumes de estudio, una versión por título (la de nombre más corto).
  const cands: { lite: DzAlbumLite; title: string; year: number }[] = [];
  const titles = new Set<string>();
  if (known) {
    for (const [title, year] of known.albums) {
      const want = baseTitle(title);
      const hit =
        studio.filter((a) => baseTitle(a.title) === want).sort((a, b) => a.title.length - b.title.length)[0] ??
        own.filter((a) => baseTitle(a.title) === want).sort((a, b) => a.title.length - b.title.length)[0];
      if (hit && !titles.has(want)) (titles.add(want), cands.push({ lite: hit, title, year }));
    }
  } else {
    for (const a of [...studio].sort((x, y) => x.title.length - y.title.length)) {
      const want = baseTitle(a.title);
      if (!want || titles.has(want)) continue;
      titles.add(want);
      cands.push({ lite: a, title: a.title.replace(/\s*[([][^)\]]*(deluxe|remaster|edition|version|expanded|anniversary|explicit)[^)\]]*[)\]]/gi, '').replace(/\s+-?\s*deluxe( edition)?$/i, '').trim(), year: firstYear(a) });
    }
  }
  // Los imprescindibles, primero (si no, el corte de 16 candidatos podría dejarlos fuera).
  cands.sort((a, b) => Number(isIconic(name, b.title)) - Number(isIconic(name, a.title)));
  const full: (DzAlbum & { title2: string; year: number })[] = [];
  for (const c of cands.slice(0, 24)) {
    const f = await get<DzAlbum>(`/album/${c.lite.id}`);
    if (!c.year || usedCovers.has(coverKey(f))) continue;
    full.push({ ...f, title2: c.title, year: c.year });
  }
  const iconic = (f: { title2: string }) => isIconic(artist.name, f.title2) || isIconic(name, f.title2);
  full.sort((a, b) => Number(iconic(b)) - Number(iconic(a)) || b.fans - a.fans);
  const out: Chosen[] = [];
  const limit = Math.max(0, ALBUMS_PER_ARTIST - (have.get(artist.name.toLowerCase()) ?? 0));
  for (const f of full.slice(0, limit)) {
    const s = await star(artistSlug, artist.name, f.title2, f);
    out.push({ ...f, title: f.title2, year: f.year, artistName: artist.name, artistSlug, iconic: iconic(f), ...s });
    usedIds.add(f.id);
    usedCovers.add(coverKey(f));
  }
  return out;
}

/** Vinilos que ya hay de un género (vacío si es nuevo). */
function existingCards(slug: string): Card[] {
  const file = join(outDir, 'cards', `${slug}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Card[]) : [];
}
const albumOfCard = (c: Card) => Number(c.id.split('-')[1]);

/**
 * ESTABLE (10-12-2026): los discos que ya hay se quedan con sus vinilos tal cual (acabados, número y género: la gente ya
 * los tiene). Los nuevos (más discos por artista y artistas nuevos) se añaden detrás, numerados a continuación, y
 * reparten sus propios acabados por fama entre ellos (`vinylEditions`).
 */
async function main(): Promise<void> {
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  const before = new Map(GENRES.map((g) => [g.slug, existingCards(g.slug)]));
  const usedIds = new Set<number>([...before.values()].flat().map(albumOfCard));
  const usedCovers = new Set<string>([...before.values()].flat().map((c) => coverKey({ cover_big: c.imageSmall })));
  const setsFile = join(outDir, 'sets.json');
  const sets0 = new Map((existsSync(setsFile) ? (JSON.parse(readFileSync(setsFile, 'utf8')) as Expansion[]) : []).map((e) => [e.id, e]));
  for (const genre of GENRES) {
    const old = before.get(genre.slug)!;
    const oldAlbums = new Map<number, string>();
    for (const c of old) oldAlbums.set(albumOfCard(c), (c.typeLine ?? '').toLowerCase());
    const have = new Map<string, number>();
    for (const artist of oldAlbums.values()) have.set(artist, (have.get(artist) ?? 0) + 1);
    const chosen: Chosen[] = [];
    for (const name of genre.artists) {
      const albums = await artistAlbums(name, usedIds, usedCovers, genre.eps, have);
      chosen.push(...albums);
    }
    chosen.sort((a, b) => a.year - b.year || a.artistName.localeCompare(b.artistName));
    const cards = [...old, ...vinylCards(genre.slug, chosen, oldAlbums.size)];
    writeFileSync(join(outDir, 'cards', `${genre.slug}.json`), JSON.stringify(cards));
    const top = [...chosen].sort(byFame)[0];
    const prev = sets0.get(genre.slug);
    expansions.push({
      id: genre.slug,
      gameId: 'vinilos',
      name: genre.name,
      series: 'Géneros',
      era: 'MAIN',
      releaseDate: prev?.releaseDate ?? '2026-12-07',
      logoUrl: '',
      symbolUrl: '',
      coverUrl: prev?.coverUrl || (top?.cover_xl ?? ''),
      totalCards: cards.length,
    });
    console.log(`${genre.name}: ${oldAlbums.size} + ${chosen.length} discos (nuevos de ${new Set(chosen.map((a) => a.artistName)).size} artistas), ${cards.length} vinilos`);
  }
  // Las colecciones antiguas (una por artista) se borran.
  const keep = new Set(GENRES.map((g) => `${g.slug}.json`));
  for (const f of readdirSync(join(outDir, 'cards'))) if (!keep.has(f)) unlinkSync(join(outDir, 'cards', f));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
