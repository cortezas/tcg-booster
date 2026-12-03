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
 *
 * Extras (`scripts/data/comics-extras.ts`):
 *   - Personajes Marvel / DC: los 500 personajes de más apariciones de cada editorial, con su retrato. Rareza por
 *     puesto: Icono (1-10) · Leyenda (11-40) · Estrella (41-100) · Protagonista (101-200) · Secundario (201-350) · Reparto.
 *   - Sagas: los números de cada arco argumental (`story_arc`), en orden de publicación. Rareza: debuts como arriba,
 *     Primer capítulo, Desenlace (el último) y Capítulo.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion } from '../src/app/core/models';
import { COMIC_SETS, ComicVolume } from './data/comics-sets';
import { CHARACTER_SETS, COMIC_ARCS } from './data/comics-extras';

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
interface CvCharacterFull extends CvCharacter {
  real_name: string | null;
  publisher: { name: string } | null;
  image: CvImage | null;
}
interface CvIssueFull extends CvIssue {
  volume: { id: number; name: string } | null;
}
interface CvArc {
  id: number;
  name: string;
  publisher: { name: string } | null;
  count_of_isssue_appearances?: number;
}

const isPublisher = (publisher: 'Marvel' | 'DC', name: string | undefined) =>
  (publisher === 'DC' ? /^(DC|National|Vertigo|All-American)/i : /^(Marvel|Timely|Atlas)/i).test(name ?? '');

/** Números por id, de 100 en 100 (`filter=id:1|2|3`). */
async function issuesById(ids: number[]): Promise<Map<number, CvIssueFull>> {
  const out = new Map<number, CvIssueFull>();
  const uniq = [...new Set(ids)].sort((a, b) => a - b);
  for (let i = 0; i < uniq.length; i += 100) {
    const page = await cv<CvIssueFull>('issues', {
      filter: `id:${uniq.slice(i, i + 100).join('|')}`,
      field_list: 'id,issue_number,name,cover_date,image,volume',
      limit: '100',
    });
    for (const x of page.results) out.set(x.id, x);
  }
  return out;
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
  // Sagas
  'Primer capítulo': 150,
  Desenlace: 250,
  // Personajes
  Protagonista: 250,
  Estrella: 1500,
  Leyenda: 6000,
  Icono: 25000,
};

/** Huecos normales del sobre: qué rarezas salen (con su peso) y cuál rellena el resto del hit. */
interface PackBase {
  base: Record<string, number>;
  rest: string;
  reverse: string[];
}
const ISSUE_PACK: PackBase = { base: { Número: 1 }, rest: 'Número', reverse: ['Número', 'Primeros números'] };
const CHARACTER_PACK: PackBase = { base: { Reparto: 3, Secundario: 1 }, rest: 'Reparto', reverse: ['Reparto', 'Secundario'] };
const ARC_PACK: PackBase = { base: { Capítulo: 1 }, rest: 'Capítulo', reverse: ['Capítulo'] };

/** Sobre de 6: 4 normales, 1 foil y el hit (el resto de su probabilidad, una normal). */
function packConfigFor(cards: Card[], kind: PackBase = ISSUE_PACK): unknown {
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
  if (count[kind.rest]) hit[kind.rest] = Math.round(Math.max(0.05, 1 - used) * 1e6) / 1e4;
  const base = Object.fromEntries(Object.entries(kind.base).filter(([r]) => count[r]));
  const fallback = [...Object.keys(kind.base), ...kind.reverse.filter((r) => !(r in kind.base))];
  return {
    id: 'comics-sobre',
    name: 'Sobre de cómics (6)',
    slots: [
      { label: 'Normales', count: 4, weights: base, fallback },
      { label: 'Foil (holo inverso)', count: 1, weights: { [kind.rest]: 1 }, reverseFor: kind.reverse, fallback },
      { label: 'Hit (% por sobre, calculado por scripts/ingest-comics.ts)', count: 1, weights: hit, fallback },
    ],
  };
}

/** Preferencia para la portada del sobre de cada expansión. */
const COVER_ORDER = ['Icono', 'Debut legendario', 'Número 1', 'Leyenda', 'Debut estelar', 'Estrella', 'Debut', 'Primer capítulo', 'Primer número', 'Primera aparición', 'Protagonista', 'Centenario', 'Desenlace', 'Aniversario', 'Primeros números', 'Secundario', 'Número', 'Capítulo', 'Reparto'];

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
  const add = (set: { id: string; publisher: string }, name: string, series: string, cards: Card[], kind: PackBase, dates: string[]) => {
    writeFileSync(join(outDir, 'cards', `${set.id}.json`), JSON.stringify(cards));
    packConfigs[set.id] = packConfigFor(cards, kind);
    const best = [...cards].filter((c) => c.imageSmall).sort((a, b) => COVER_ORDER.indexOf(a.rarity) - COVER_ORDER.indexOf(b.rarity))[0];
    dates.sort();
    expansions.push({
      id: set.id,
      gameId: 'comics',
      name,
      series,
      releaseDate: dates[0] ?? '1939-01-01',
      logoUrl: '',
      symbolUrl: '',
      coverUrl: best?.imageSmall,
      totalCards: cards.length,
    });
    const tally: Record<string, number> = {};
    for (const c of cards) tally[c.rarity] = (tally[c.rarity] ?? 0) + 1;
    console.log(`${set.id}: ${cards.length} cartas`, JSON.stringify(tally));
  };
  const issueLabel = (i: CvIssueFull | undefined) =>
    i ? `${i.volume?.name ?? ''} #${i.issue_number}${i.cover_date ? ` (${i.cover_date.slice(0, 4)})` : ''}`.trim() : '';

  // ── Personajes ──
  const people = await all<CvCharacterFull>(
    'characters',
    { sort: 'count_of_issue_appearances:desc', field_list: 'id,name,real_name,publisher,image,first_appeared_in_issue,count_of_issue_appearances' },
    4000,
  );
  people.sort((a, b) => b.count_of_issue_appearances - a.count_of_issue_appearances);
  const chosen = CHARACTER_SETS.map((set) => ({
    set,
    list: people.filter((c) => isPublisher(set.publisher, c.publisher?.name) && hasCover(c.image)).slice(0, set.size),
  }));
  const firsts = await issuesById(chosen.flatMap((x) => x.list.map((c) => c.first_appeared_in_issue?.id).filter((id): id is number => !!id)));
  for (const { set, list } of chosen) {
    const rarityAt = (i: number) => (i < 10 ? 'Icono' : i < 40 ? 'Leyenda' : i < 100 ? 'Estrella' : i < 200 ? 'Protagonista' : i < 350 ? 'Secundario' : 'Reparto');
    const dates: string[] = [];
    const cards: Card[] = list.map((c, i) => {
      const first = firsts.get(c.first_appeared_in_issue?.id ?? -1);
      if (first?.cover_date) dates.push(first.cover_date);
      const facts = [
        ...(c.real_name && c.real_name !== c.name ? [{ label: 'Nombre real', value: c.real_name }] : []),
        ...(first ? [{ label: 'Primera aparición', value: issueLabel(first) }] : []),
        { label: 'Apariciones', value: `${c.count_of_issue_appearances.toLocaleString('es-ES')} números` },
      ];
      return {
        id: `comics-${set.id}-${c.id}`,
        expansionId: set.id,
        number: String(i + 1),
        name: c.name,
        rarity: rarityAt(i),
        imageSmall: c.image!.medium_url,
        imageLarge: c.image!.super_url ?? c.image!.medium_url,
        supertype: set.publisher,
        facts,
        fit: 'contain',
      };
    });
    add(set, set.name, `${set.publisher} · Personajes`, cards, CHARACTER_PACK, dates);
  }

  // ── Sagas ──
  for (const arc of COMIC_ARCS) {
    let arcId = arc.cvId;
    if (!arcId) {
      const found = await all<CvArc>('story_arcs', { filter: `name:${arc.search}`, field_list: 'id,name,publisher,count_of_isssue_appearances' }, 300);
      const ok = found.filter((x) => isPublisher(arc.publisher, x.publisher?.name));
      const exact = ok.filter((x) => normName(x.name) === normName(arc.search));
      const pool = exact.length ? exact : ok;
      const best = pool.sort((a, b) => (b.count_of_isssue_appearances ?? 0) - (a.count_of_isssue_appearances ?? 0))[0];
      if (!best) {
        missing.push(`${arc.id}: arco «${arc.search}» (encontrados: ${found.slice(0, 5).map((x) => `${x.name}/${x.publisher?.name}`).join(' · ') || 'ninguno'})`);
        continue;
      }
      arcId = best.id;
      if (!exact.length) console.warn(`  ~ ${arc.id}: «${arc.search}» → «${best.name}» (${best.id})`);
    }
    const detail = (await cv<never>(`story_arc/4045-${arcId}`, { field_list: 'id,name,issues' })) as unknown as { results: { issues: { id: number }[] } };
    const ids = (detail.results.issues ?? []).map((x) => x.id);
    const byId = await issuesById(ids);
    const sorted = [...byId.values()]
      .filter((i) => hasCover(i.image) && !!i.cover_date)
      .sort((a, b) => (a.cover_date ?? '').localeCompare(b.cover_date ?? '') || a.id - b.id);
    // Comic Vine mete en el arco reediciones y números de aniversario muy posteriores (Civil War salía 2006-2026):
    // solo los números de los 3 años siguientes al primero, que es donde transcurre la saga.
    const firstYear = Number(sorted[0]?.cover_date?.slice(0, 4));
    const issues = sorted.filter((i) => Number(i.cover_date!.slice(0, 4)) <= firstYear + 3).slice(0, 150);
    if (issues.length < 4) {
      missing.push(`${arc.id}: solo ${issues.length} números con portada (arco ${arcId})`);
      continue;
    }
    const cards: Card[] = issues.map((i, k) => {
      const deb = (debuts.get(i.id) ?? []).sort((a, b) => a.rank - b.rank);
      const r = deb[0]?.rank;
      const rarity =
        r !== undefined
          ? r < 15 ? 'Debut legendario' : r < 100 ? 'Debut estelar' : r < 400 ? 'Debut' : 'Primera aparición'
          : k === 0 ? 'Primer capítulo' : k === issues.length - 1 ? 'Desenlace' : 'Capítulo';
      return {
        id: `comics-${arc.id}-${i.id}`,
        expansionId: arc.id,
        number: String(k + 1),
        name: `${i.volume?.name ?? arc.name} #${i.issue_number}`,
        rarity,
        imageSmall: i.image!.medium_url,
        imageLarge: i.image!.super_url ?? i.image!.medium_url,
        supertype: arc.publisher,
        ...(deb.length ? { typeLine: `1.ª aparición: ${deb.slice(0, 3).map((d) => d.name).join(', ')}` } : i.name ? { typeLine: i.name } : {}),
        ...(i.cover_date ? { subtypes: [coverDate(i.cover_date)] } : {}),
        fit: 'contain',
      };
    });
    const dates = issues.map((i) => i.cover_date).filter((d): d is string => !!d);
    const years = [dates[0], dates[dates.length - 1]].map((d) => d?.slice(0, 4) ?? '?').sort();
    const span = years[0] === years[1] ? years[0] : `${years[0]}-${years[1]}`;
    // «Secret Wars (1984)» ya lleva su año: no se repite.
    add(arc, arc.name.includes('(') ? arc.name : `${arc.name} (${span})`, `${arc.publisher} · Sagas`, cards, ARC_PACK, dates);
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
