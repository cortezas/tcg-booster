/**
 * Cómics · Marvel y DC: una carta por número de las series clásicas, con la portada de Comic Vine.
 *   npx tsx scripts/ingest-comics.ts            (clave en .env.local: COMICVINE_API_KEY=…)
 *
 * Condiciones de Comic Vine (https://comicvine.gamespot.com/api/): uso no comercial, enlace a Comic Vine donde se
 * enseñen sus datos (la ficha de carta lo lleva), sin usar su marca para promocionarse y como mucho 200 peticiones por
 * recurso y hora. Se guardan las respuestas en caché (`scripts/.cache/comicvine`, fuera del repo) para no repetirlas:
 * volver a ejecutar el script no gasta peticiones salvo que se borre la caché.
 *
 * Expansiones: una por serie clásica (`SETS`), del #1 al `max`. Rareza de cada número (de más a menos):
 *   Número 1 · Debut legendario (1.ª aparición de uno de los 15 personajes con más apariciones) ·
 *   Debut estelar (1.ª aparición de uno de los 100 personajes con más apariciones) · Debut (101-400) ·
 *   Primera aparición (401-2000) · Centenario (#100, #200…) · Aniversario (#25, #50…) · Primeros números (#2-#20) · Número
 * Las apariciones salen de /characters ordenado por número de apariciones (20 peticiones para los 2000 primeros).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion } from '../src/app/core/models';

const API = 'https://comicvine.gamespot.com/api';
const UA = 'TCGBoosterIngest/1.0 (fan app, non-commercial)';
const root = process.cwd();
const outDir = join(root, 'src/assets/data/comics');
const cacheDir = join(root, 'scripts/.cache/comicvine');

interface SetDef {
  id: string;
  publisher: 'Marvel' | 'DC';
  /** Título de la carta ("The Amazing Spider-Man #129"). */
  title: string;
  /** Volúmenes de Comic Vine por nombre y año de inicio (si la numeración sigue en otro, van seguidos). */
  volumes: { name: string; year: number }[];
  max: number;
}

const SETS: SetDef[] = [
  { id: 'action-comics-1938', publisher: 'DC', title: 'Action Comics', volumes: [{ name: 'Action Comics', year: 1938 }], max: 300 },
  { id: 'detective-comics-1937', publisher: 'DC', title: 'Detective Comics', volumes: [{ name: 'Detective Comics', year: 1937 }], max: 300 },
  { id: 'superman-1939', publisher: 'DC', title: 'Superman', volumes: [{ name: 'Superman', year: 1939 }], max: 300 },
  { id: 'batman-1940', publisher: 'DC', title: 'Batman', volumes: [{ name: 'Batman', year: 1940 }], max: 300 },
  { id: 'wonder-woman-1942', publisher: 'DC', title: 'Wonder Woman', volumes: [{ name: 'Wonder Woman', year: 1942 }], max: 300 },
  { id: 'justice-league-1960', publisher: 'DC', title: 'Justice League of America', volumes: [{ name: 'Justice League of America', year: 1960 }], max: 261 },
  { id: 'fantastic-four-1961', publisher: 'Marvel', title: 'Fantastic Four', volumes: [{ name: 'Fantastic Four', year: 1961 }], max: 300 },
  { id: 'amazing-spider-man-1963', publisher: 'Marvel', title: 'The Amazing Spider-Man', volumes: [{ name: 'The Amazing Spider-Man', year: 1963 }], max: 300 },
  { id: 'avengers-1963', publisher: 'Marvel', title: 'The Avengers', volumes: [{ name: 'The Avengers', year: 1963 }], max: 300 },
  {
    id: 'x-men-1963',
    publisher: 'Marvel',
    title: 'X-Men',
    volumes: [
      { name: 'The X-Men', year: 1963 },
      { name: 'The Uncanny X-Men', year: 1981 },
    ],
    max: 300,
  },
];

function apiKey(): string {
  if (process.env['COMICVINE_API_KEY']) return process.env['COMICVINE_API_KEY'];
  const env = join(root, '.env.local');
  const line = existsSync(env) ? readFileSync(env, 'utf8').split(/\r?\n/).find((l) => l.startsWith('COMICVINE_API_KEY=')) : undefined;
  if (!line) throw new Error('Falta COMICVINE_API_KEY (en .env.local o en el entorno)');
  return line.slice('COMICVINE_API_KEY='.length).trim();
}

const KEY = apiKey();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let calls = 0;

interface CvPage<T> {
  status_code: number;
  error: string;
  number_of_total_results: number;
  results: T[];
}

/** GET a la API con caché en disco (la clave no se guarda en el nombre del archivo). */
async function cv<T>(resource: string, params: Record<string, string>): Promise<CvPage<T>> {
  const qs = new URLSearchParams({ ...params, format: 'json' });
  const file = join(cacheDir, createHash('sha1').update(`${resource}?${qs}`).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as CvPage<T>;
  qs.set('api_key', KEY);
  for (let attempt = 0; ; attempt++) {
    await sleep(1100); // sin ráfagas: Comic Vine bloquea un rato si se piden muchas por segundo
    const res = await fetch(`${API}/${resource}/?${qs}`, { headers: { 'User-Agent': UA } });
    calls++;
    if (res.ok) {
      const body = (await res.json()) as CvPage<T>;
      if (body.status_code !== 1) throw new Error(`Comic Vine: ${body.error} (${resource})`);
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(file, JSON.stringify(body));
      return body;
    }
    if (attempt >= 4) throw new Error(`Comic Vine ${res.status} en ${resource}`);
    await sleep(5000 * (attempt + 1));
  }
}

async function all<T>(resource: string, params: Record<string, string>, max = Infinity): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; offset < max; offset += 100) {
    const page = await cv<T>(resource, { ...params, limit: '100', offset: String(offset) });
    out.push(...page.results);
    if (offset + 100 >= page.number_of_total_results) break;
  }
  return out;
}

interface CvVolume {
  id: number;
  name: string;
  start_year: string | null;
  count_of_issues: number;
  publisher: { name: string } | null;
}
interface CvImage {
  medium_url: string;
  super_url: string;
  original_url: string;
}
interface CvIssue {
  id: number;
  issue_number: string;
  name: string | null;
  cover_date: string | null;
  image: CvImage | null;
}
interface CvCharacter {
  id: number;
  name: string;
  count_of_issue_appearances: number;
  first_appeared_in_issue: { id: number } | null;
}

async function volumeId(v: { name: string; year: number }, publisher: string): Promise<number> {
  const found = await all<CvVolume>('volumes', { filter: `name:${v.name}`, field_list: 'id,name,start_year,count_of_issues,publisher' }, 500);
  const pub = publisher === 'DC' ? /^DC/ : /^Marvel/;
  const best = found
    .filter((x) => x.name.toLowerCase() === v.name.toLowerCase() && Number(x.start_year) === v.year && pub.test(x.publisher?.name ?? ''))
    .sort((a, b) => b.count_of_issues - a.count_of_issues)[0];
  if (!best) throw new Error(`No encuentro el volumen ${v.name} (${v.year})`);
  return best.id;
}

/** Comic Vine marca las portadas que faltan con una imagen genérica. */
const hasCover = (img: CvImage | null): img is CvImage => !!img?.medium_url && !/\/(6373148-blank|default)/i.test(img.original_url);

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "1977-12-01" → "diciembre de 1977". */
const coverDate = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''} de ${d.slice(0, 4)}`.trim();

function rarityOf(n: number, debutRank: number | undefined): string {
  if (n === 1) return 'Número 1';
  if (debutRank !== undefined && debutRank < 15) return 'Debut legendario';
  if (debutRank !== undefined) return debutRank < 100 ? 'Debut estelar' : debutRank < 400 ? 'Debut' : 'Primera aparición';
  if (n % 100 === 0) return 'Centenario';
  if (n % 25 === 0) return 'Aniversario';
  if (n <= 20) return 'Primeros números';
  return 'Número';
}

async function main(): Promise<void> {
  // Personajes más conocidos (por apariciones) → en qué número debutan.
  const characters = await all<CvCharacter>(
    'characters',
    { sort: 'count_of_issue_appearances:desc', field_list: 'id,name,count_of_issue_appearances,first_appeared_in_issue' },
    2000,
  );
  // El orden entre páginas no es fiable: se ordena aquí.
  characters.sort((a, b) => b.count_of_issue_appearances - a.count_of_issue_appearances);
  const debuts = new Map<number, { name: string; rank: number }[]>();
  characters.forEach((c, rank) => {
    const issue = c.first_appeared_in_issue?.id;
    if (!issue) return;
    const list = debuts.get(issue) ?? [];
    list.push({ name: c.name, rank });
    debuts.set(issue, list);
  });

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const set of SETS) {
    const byNumber = new Map<number, CvIssue>();
    for (const v of set.volumes) {
      const id = await volumeId(v, set.publisher);
      const issues = await all<CvIssue>('issues', { filter: `volume:${id}`, field_list: 'id,issue_number,name,cover_date,image' });
      for (const i of issues) {
        const n = Number(i.issue_number);
        if (Number.isInteger(n) && n >= 1 && n <= set.max && !byNumber.has(n)) byNumber.set(n, i);
      }
    }
    const numbers = [...byNumber.keys()].sort((a, b) => a - b);
    let withCover = 0;
    const cards: Card[] = numbers.map((n) => {
      const i = byNumber.get(n)!;
      const deb = (debuts.get(i.id) ?? []).sort((a, b) => a.rank - b.rank);
      const img = hasCover(i.image) ? i.image : null;
      if (img) withCover++;
      return {
        id: `comics-${set.id}-${n}`,
        expansionId: set.id,
        number: String(n),
        name: `${set.title} #${n}`,
        rarity: rarityOf(n, deb[0]?.rank),
        imageSmall: img?.medium_url ?? '',
        imageLarge: img?.super_url ?? img?.medium_url ?? '',
        supertype: set.publisher,
        ...(deb.length ? { typeLine: `1.ª aparición: ${deb.slice(0, 3).map((d) => d.name).join(', ')}` } : i.name ? { typeLine: i.name } : {}),
        ...(i.cover_date ? { subtypes: [coverDate(i.cover_date)] } : {}),
        fit: 'contain',
      };
    });
    writeFileSync(join(outDir, 'cards', `${set.id}.json`), JSON.stringify(cards));
    const first = byNumber.get(numbers[0]);
    const years = [first?.cover_date, byNumber.get(numbers[numbers.length - 1])?.cover_date].map((d) => d?.slice(0, 4) ?? '?');
    expansions.push({
      id: set.id,
      gameId: 'comics',
      name: `${set.title} (${years[0]}-${years[1]})`,
      series: set.publisher,
      releaseDate: first?.cover_date ?? `${set.volumes[0].year}-01-01`,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: cards.find((c) => c.imageSmall)?.imageSmall,
      totalCards: cards.length,
    });
    const tally: Record<string, number> = {};
    for (const c of cards) tally[c.rarity] = (tally[c.rarity] ?? 0) + 1;
    console.log(`${set.id}: ${cards.length} números, ${withCover} con portada`, tally);
  }
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions, null, 1) + '\n');
  console.log(`Hecho (${calls} peticiones a Comic Vine; el resto, de la caché).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
