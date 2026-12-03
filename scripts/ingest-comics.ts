/**
 * Cómics · Marvel y DC: una carta por número de las series clásicas, con la portada de Comic Vine.
 *   npx tsx scripts/ingest-comics.ts            (clave en .env.local: COMICVINE_API_KEY=…)
 *
 * Condiciones de Comic Vine (https://comicvine.gamespot.com/api/): uso no comercial, enlace a Comic Vine donde se
 * enseñen sus datos (la ficha de carta lo lleva), sin usar su marca para promocionarse y como mucho 200 peticiones por
 * recurso y hora. Se guardan las respuestas en caché (`scripts/.cache/comicvine`, fuera del repo) para no repetirlas:
 * volver a ejecutar el script no gasta peticiones salvo que se borre la caché.
 *
 * Expansiones: `scripts/data/comics-sets.ts` (series, tramos de numeración, orígenes y eventos). Rareza (de más a menos):
 *   Número 1 · Debut legendario (1.ª aparición de uno de los 15 personajes con más apariciones) ·
 *   Debut estelar (1.ª aparición de uno de los 100 personajes con más apariciones) · Debut (101-400) ·
 *   Primera aparición (401-2000) · Primer número (#1 en expansiones de varios títulos) · Centenario (#100, #200…) ·
 *   Aniversario (#25, #50…) · Primeros números (#2-#20, solo series de un título) · Número
 * Las apariciones salen de /characters ordenado por número de apariciones (20 peticiones para los 2000 primeros).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion } from '../src/app/core/models';
import { COMIC_SETS, ComicVolume } from './data/comics-sets';

const API = 'https://comicvine.gamespot.com/api';
const UA = 'TCGBoosterIngest/1.0 (fan app, non-commercial)';
const root = process.cwd();
const outDir = join(root, 'src/assets/data/comics');
const cacheDir = join(root, 'scripts/.cache/comicvine');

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
    const limited = res.status === 420 || res.status === 429;
    if (res.ok) {
      const body = (await res.json()) as CvPage<T>;
      if (body.status_code === 107) {
        console.log(`Límite de Comic Vine en ${resource}: espero 10 min…`);
        await sleep(600_000);
        continue;
      }
      if (body.status_code !== 1) throw new Error(`Comic Vine: ${body.error} (${resource})`);
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(file, JSON.stringify(body));
      return body;
    }
    if (limited && attempt < 12) {
      console.log(`Límite de Comic Vine (${res.status}) en ${resource}: espero 10 min…`);
      await sleep(600_000);
      continue;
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

const normName = (n: string) => n.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');

/** Id del volumen: mismo nombre (sin "The" ni signos), año ±1 y editorial; si hay varios, el de más números. */
async function volumeId(v: ComicVolume, publisher: string): Promise<CvVolume | null> {
  if (v.id) return { id: v.id, name: v.name, start_year: String(v.year), count_of_issues: 0, publisher: { name: publisher } };
  const found = await all<CvVolume>('volumes', { filter: `name:${v.name}`, field_list: 'id,name,start_year,count_of_issues,publisher' }, 300);
  const pub = publisher === 'DC' ? /^(DC|National|Vertigo|All-American)/i : /^(Marvel|Timely|Atlas)/i;
  const ok = (x: CvVolume, dy: number) => normName(x.name) === normName(v.name) && Math.abs(Number(x.start_year) - v.year) <= dy && pub.test(x.publisher?.name ?? '');
  const pick = (dy: number) => found.filter((x) => ok(x, dy)).sort((a, b) => Math.abs(Number(a.start_year) - v.year) - Math.abs(Number(b.start_year) - v.year) || b.count_of_issues - a.count_of_issues)[0];
  const best = pick(0) ?? pick(1);
  if (!best) {
    const near = found.filter((x) => pub.test(x.publisher?.name ?? '')).sort((a, b) => b.count_of_issues - a.count_of_issues).slice(0, 5);
    console.warn(`  ⚠ No encuentro «${v.name}» (${v.year}). Parecidos: ${near.map((x) => `${x.name} (${x.start_year}, ${x.count_of_issues})`).join(' · ') || 'ninguno'}`);
    return null;
  }
  return best;
}

/** Comic Vine marca las portadas que faltan con una imagen genérica. */
const hasCover = (img: CvImage | null): img is CvImage => !!img?.medium_url && !/\/(6373148-blank|default)/i.test(img.original_url);

/**
 * Cada cuántos sobres sale UNA carta concreta de cada rareza (objetivo). El sobre de cada expansión se calcula con
 * estos números y las cartas que tiene de cada rareza (`packConfigFor`): así, cuanto más rara la rareza, más difícil
 * cada carta, tenga la expansión 1 o 30 de esa rareza (con pesos fijos, una «Primera aparición» única salía más que
 * cada uno de los tres «Centenario» y costaba menos polvo).
 */
const PACKS_PER_CARD: Record<string, number> = {
  'Primeros números': 80,
  Aniversario: 120,
  'Primer número': 200,
  Centenario: 300,
  'Primera aparición': 600,
  Debut: 2000,
  'Debut estelar': 6000,
  'Número 1': 20000,
  'Debut legendario': 25000,
};

/** Sobre de 6: 4 números, 1 foil y el hit (el resto de su probabilidad, un número normal). */
function packConfigFor(cards: Card[]): unknown {
  const count: Record<string, number> = {};
  for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
  const hit: Record<string, number> = {};
  let used = 0;
  for (const [rarity, n] of Object.entries(count)) {
    const every = PACKS_PER_CARD[rarity];
    if (!every) continue;
    const p = n / every;
    hit[rarity] = Math.round(p * 1e6) / 1e4; // en %
    used += p;
  }
  if (count['Número']) hit['Número'] = Math.round(Math.max(0.05, 1 - used) * 1e6) / 1e4;
  return {
    id: 'comics-sobre',
    name: 'Sobre de cómics (6)',
    slots: [
      { label: 'Números', count: 4, weights: { Número: 1 }, fallback: ['Número', 'Primeros números'] },
      { label: 'Foil (holo inverso)', count: 1, weights: { Número: 1 }, reverseFor: ['Número', 'Primeros números'], fallback: ['Número', 'Primeros números'] },
      { label: 'Hit (% por sobre, calculado por scripts/ingest-comics.ts)', count: 1, weights: hit, fallback: ['Número', 'Primeros números'] },
    ],
  };
}

/** Preferencia para la portada del sobre de cada expansión. */
const COVER_ORDER = ['Debut legendario', 'Número 1', 'Debut estelar', 'Debut', 'Primer número', 'Primera aparición', 'Centenario', 'Aniversario', 'Primeros números', 'Número'];

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "1977-12-01" → "diciembre de 1977". */
const coverDate = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''} de ${d.slice(0, 4)}`.trim();

/** `multi`: expansión con varios títulos (sus #1 son «Primer número», no la gran carta de la serie). */
function rarityOf(n: number, debutRank: number | undefined, multi: boolean): string {
  if (n === 1 && !multi) return 'Número 1';
  if (debutRank !== undefined && debutRank < 15) return 'Debut legendario';
  if (debutRank !== undefined) return debutRank < 100 ? 'Debut estelar' : debutRank < 400 ? 'Debut' : 'Primera aparición';
  if (n % 100 === 0) return 'Centenario';
  if (n === 1) return 'Primer número';
  if (n % 25 === 0) return 'Aniversario';
  if (n <= 20 && !multi) return 'Primeros números';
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
  const packConfigs: Record<string, unknown> = {};
  const missing: string[] = [];
  for (const set of COMIC_SETS) {
    const multi = set.volumes.some((v) => v.code);
    const picked: { v: ComicVolume; n: number; i: CvIssue }[] = [];
    for (const v of set.volumes) {
      const vol = await volumeId(v, set.publisher);
      if (!vol) {
        missing.push(`${set.id}: ${v.name} (${v.year})`);
        continue;
      }
      const issues = await all<CvIssue>('issues', { filter: `volume:${vol.id}`, field_list: 'id,issue_number,name,cover_date,image' });
      const seen = new Set<number>();
      for (const i of issues.sort((a, b) => a.id - b.id)) {
        const n = Number(i.issue_number);
        if (!Number.isInteger(n) || n < (v.from ?? 1) || n > (v.to ?? 300) || seen.has(n)) continue;
        if (v.only && !v.only.includes(n)) continue;
        // Sin código, la numeración es una sola: la del volumen anterior manda.
        if (!v.code && picked.some((p) => !p.v.code && p.n === n)) continue;
        seen.add(n);
        picked.push({ v, n, i });
      }
    }
    if (!picked.length) {
      console.warn(`  ⚠ ${set.id}: sin números`);
      continue;
    }
    // Orden: por volumen (en el orden de la lista) y número.
    picked.sort((a, b) => set.volumes.indexOf(a.v) - set.volumes.indexOf(b.v) || a.n - b.n);
    if (!multi) picked.sort((a, b) => a.n - b.n);
    let withCover = 0;
    const cards: Card[] = picked.map(({ v, n, i }) => {
      const deb = (debuts.get(i.id) ?? []).sort((a, b) => a.rank - b.rank);
      const img = hasCover(i.image) ? i.image : null;
      if (img) withCover++;
      const title = v.code ? (v.title ?? v.name) : (set.title ?? v.name);
      return {
        id: v.code ? `comics-${set.id}-${v.code.toLowerCase()}-${n}` : `comics-${set.id}-${n}`,
        expansionId: set.id,
        number: v.code ? `${v.code}-${n}` : String(n),
        name: `${title} #${n}`,
        rarity: rarityOf(n, deb[0]?.rank, multi),
        imageSmall: img?.medium_url ?? '',
        imageLarge: img?.super_url ?? img?.medium_url ?? '',
        supertype: set.publisher,
        ...(deb.length ? { typeLine: `1.ª aparición: ${deb.slice(0, 3).map((d) => d.name).join(', ')}` } : i.name ? { typeLine: i.name } : {}),
        ...(i.cover_date ? { subtypes: [coverDate(i.cover_date)] } : {}),
        fit: 'contain',
      };
    });
    writeFileSync(join(outDir, 'cards', `${set.id}.json`), JSON.stringify(cards));
    packConfigs[set.id] = packConfigFor(cards);
    const dates = picked.map((p) => p.i.cover_date).filter((d): d is string => !!d).sort();
    const years = [dates[0], dates[dates.length - 1]].map((d) => d?.slice(0, 4) ?? '?');
    const span = years[0] === years[1] ? years[0] : `${years[0]}-${years[1]}`;
    const name = set.name ? (set.name.includes('(') ? set.name : `${set.name} (${span})`) : `${set.title} (${span})`;
    // Portada del sobre: la mejor carta con portada.
    const best = [...cards].filter((c) => c.imageSmall).sort((a, b) => COVER_ORDER.indexOf(a.rarity) - COVER_ORDER.indexOf(b.rarity))[0];
    expansions.push({
      id: set.id,
      gameId: 'comics',
      name,
      series: set.publisher,
      releaseDate: dates[0] ?? `${set.volumes[0].year}-01-01`,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: best?.imageSmall,
      totalCards: cards.length,
    });
    const tally: Record<string, number> = {};
    for (const c of cards) tally[c.rarity] = (tally[c.rarity] ?? 0) + 1;
    console.log(`${set.id}: ${cards.length} números, ${withCover} con portada`, JSON.stringify(tally));
  }
  if (missing.length) console.warn(`Volúmenes sin encontrar:\n  ${missing.join('\n  ')}`);
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions, null, 1) + '\n');
  // Sobre de cada expansión (el `default` del JSON queda para lo que no esté aquí).
  const cfgFile = join(root, 'src/app/core/pack/configs/comics.pack-configs.json');
  const cfg = JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>;
  cfg['expansions'] = packConfigs;
  writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');
  console.log(`Hecho (${calls} peticiones a Comic Vine; el resto, de la caché).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
