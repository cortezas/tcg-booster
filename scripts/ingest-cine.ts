/**
 * Cine (prototipo, solo admin): películas famosas en expansiones temáticas, cada una como una caja de Blu-ray en 3D.
 * `npx tsx scripts/ingest-cine.ts`. Respuestas en `scripts/.cache/wiki` (fuera del repo).
 *
 * - Wikidata (SPARQL, sin clave): las películas de cada tema ordenadas por nº de Wikipedias que las tienen (fama);
 *   año, director, géneros, duración, reparto, notas (Rotten Tomatoes / Metacritic), Óscar y logo del título (Commons).
 * - Wikipedia: el póster de la ficha inglesa (la imagen del cuadro) y el resumen de la española («De qué va»; si no hay,
 *   el de la inglesa). Título de la ficha española (el de España casi siempre).
 * Cada película sale en ediciones según su fama en la expansión (`cineEditions`): Blu-ray, Edición especial, 4K Ultra
 * HD, Arte completo, Steelbook y coleccionista. Se dibuja con `<app-game-card>` (`videogame.kind = 'movie'`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion, VideoGameInfo } from '../src/app/core/models';

const root = process.cwd();
const outDir = join(root, 'src/assets/data/cine');
const cacheDir = join(root, 'scripts/.cache/wiki');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const H = { headers: { 'User-Agent': 'card-ingest/1.0 (personal non-commercial collection app)' } };
const FILMS_PER_EXPANSION = 60;
/** Fuera a mano (fichas inglesas): famosas en Wikipedia pero no las que uno pondría en su estantería. */
const SKIP = new Set([
  // Animación: recopilatorios y secuelas directas a vídeo.
  'Saludos Amigos', 'The Three Caballeros', 'Fun and Fancy Free', 'Melody Time', 'Make Mine Music', 'Bad Cat', 'Rock Dog',
  "Charlotte's Web 2: Wilbur's Great Adventure", 'Bambi II', 'The Fox and the Hound 2', 'Open Season',
  // Wikidata les pone un género que no es el suyo (terror, superhéroes, acción…).
  'Apocalypse Now', 'The Name of the Rose', 'Blue Velvet', 'Death Becomes Her', 'Kill Bill: Volume 1', 'John Wick: Chapter 2',
  'The Suicide Squad', 'Doctor Strange in the Multiverse of Madness', 'Deadpool & Wolverine', 'Memento', 'Mulholland Drive',
  'Eraserhead', 'Scary Movie', 'Obsession', 'Taxi Driver', 'Home Alone', 'Barbie', 'Twilight', 'Midnight in Paris',
  'Masters of the Universe', 'The Mask of Zorro', 'The Legend of Zorro', 'The Last Airbender', 'Pacific Rim', 'Power Rangers',
  'I Am Number Four', 'Blade', 'Rambo', 'The Girl with the Dragon Tattoo', 'Perfume: The Story of a Murderer',
  'Requiem for a Dream', 'Superhero Movie', 'The Matrix Reloaded', 'The Matrix Revolutions', 'The Matrix Resurrections', 'Sky High',
  // Cine español: producciones extranjeras rodadas aquí.
  "Lee Cronin's The Mummy", 'The Cold Light of Day', 'Transsiberian', 'Quarantine', "Assassin's Creed", "L'Auberge espagnole",
]);
/** «Titanic (1997 film)» → «Titanic» (para comparar con `SKIP`). */
const bare = (en: string) => en.replace(/\s*\([^)]*\)$/, '');

/** Filtro SPARQL de cada expansión (sobre `?f`, una película). En este orden se reparten las que encajan en varias. */
const EXPANSIONS: { id: string; name: string; date: string; where: string }[] = [
  { id: 'oscar', name: 'Ganadoras del Óscar', date: '2026-12-09', where: '?f wdt:P166 wd:Q102427.' },
  { id: 'animacion', name: 'Animación', date: '2026-12-09', where: 'VALUES ?at { wd:Q202866 wd:Q29168811 wd:Q28968511 wd:Q20650540 } ?f wdt:P31 ?at.' },
  // Matrix sale como superhéroes en Wikidata: aquí va a ciencia ficción.
  { id: 'ciencia-ficcion', name: 'Ciencia ficción', date: '2026-12-09', where: '?f wdt:P136/wdt:P279* wd:Q471839. FILTER(?f = wd:Q83495 || NOT EXISTS { ?f wdt:P136 wd:Q1535153 })' },
  { id: 'superheroes', name: 'Superhéroes', date: '2026-12-09', where: '?f wdt:P136 wd:Q1535153.' },
  { id: 'terror', name: 'Noches de terror', date: '2026-12-09', where: '?f wdt:P136 ?hg. ?hg wdt:P279? wd:Q200092.' },
  { id: 'accion', name: 'Acción y aventura', date: '2026-12-09', where: '{ ?f wdt:P136 wd:Q188473 } UNION { ?f wdt:P136 wd:Q319221 } FILTER NOT EXISTS { ?f wdt:P136 wd:Q1535153 }' },
  { id: 'cine-espanol', name: 'Cine español', date: '2026-12-09', where: '?f wdt:P495 wd:Q29. { ?f wdt:P364 wd:Q1321 } UNION { ?f wdt:P364 wd:Q7026 } FILTER NOT EXISTS { ?f wdt:P364 wd:Q1860 }' },
  // Clásicos: nominadas a mejor película antes de 1975 (las ganadoras ya están en «Ganadoras del Óscar»).
  { id: 'clasicos', name: 'Clásicos de Hollywood', date: '2026-12-09', where: '?f wdt:P1411 wd:Q102427; wdt:P577 ?y0. FILTER(YEAR(?y0) < 1975)' },
];

/** Ediciones (rarezas) según el puesto de fama de la película en su expansión (0 = la más famosa). */
type Finish = VideoGameInfo['finish'];
function cineEditions(rank: number): [rarity: string, finish: Finish][] {
  if (rank >= 25) return [['Blu-ray', 'standard']];
  if (rank >= 8) return [['Edición especial', 'preorder']];
  const out: [string, Finish][] = [
    ['Blu-ray', 'standard'],
    ['4K Ultra HD', 'deluxe'],
  ];
  if (rank < 5) out.push(['Arte completo', 'fullart']);
  if (rank < 2) out.push(['Steelbook', 'steelbook']);
  if (rank === 0) out.push(['Edición coleccionista', 'collector']);
  return out;
}

const FINISH_CODE: Record<Finish, string> = { standard: 'B', preorder: 'E', deluxe: 'K', fullart: 'A', steelbook: 'S', collector: 'C' };

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const file = join(cacheDir, createHash('sha1').update(key).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as T;
  const value = await load();
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
}

async function getJson<T>(url: string, init: RequestInit = H): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    // Alguna respuesta de Wikidata trae caracteres de control sueltos que rompen JSON.parse.
    if (res.ok) return JSON.parse((await res.text()).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')) as T;
    if (attempt >= 6) throw new Error(`${res.status} ${url.slice(0, 120)}`);
    await sleep(res.status === 429 ? 30000 : 5000);
  }
}

type Row = Record<string, { value: string } | undefined>;
async function sparql(query: string): Promise<Row[]> {
  return cached(`sparql/${query}`, async () => {
    await sleep(1500);
    const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`;
    const json = await getJson<{ results: { bindings: Row[] } }>(url, { headers: { ...H.headers, Accept: 'application/sparql-results+json' } });
    return json.results.bindings;
  });
}

const qidOf = (uri: string) => uri.split('/').pop()!;
const titleOf = (url: string | undefined) => (url ? decodeURIComponent(url.split('/wiki/')[1]).replace(/_/g, ' ') : undefined);

interface Candidate {
  qid: string;
  sitelinks: number;
  en: string;
  es?: string;
  year: string;
  logo?: string;
  series?: string;
}

/** `allowAnimated`: solo Animación y Óscar; en las demás, las de dibujos se colaban por género (Up en aventura). */
async function candidates(where: string, allowAnimated: boolean): Promise<Candidate[]> {
  const rows = await sparql(`
    SELECT ?f ?sl ?en ?es (MIN(?date) AS ?d) (SAMPLE(?logo) AS ?lg) (SAMPLE(?ser) AS ?se) WHERE {
      VALUES ?ft { wd:Q11424 wd:Q24869 wd:Q202866 wd:Q29168811 wd:Q28968511 wd:Q20650540 }
      ?f wdt:P31 ?ft; wikibase:sitelinks ?sl.
      FILTER(?sl > 20)
      ${where}
      ${allowAnimated ? '' : 'FILTER NOT EXISTS { VALUES ?nat { wd:Q202866 wd:Q29168811 wd:Q28968511 wd:Q20650540 } ?f wdt:P31 ?nat. }'}
      ?en schema:about ?f; schema:isPartOf <https://en.wikipedia.org/>.
      OPTIONAL { ?es schema:about ?f; schema:isPartOf <https://es.wikipedia.org/>. }
      OPTIONAL { ?f wdt:P577 ?date. }
      OPTIONAL { ?f wdt:P154 ?logo. }
      OPTIONAL { ?f wdt:P179 ?ser. }
    } GROUP BY ?f ?sl ?en ?es ORDER BY DESC(?sl) LIMIT 260`);
  return rows.map((r) => ({
    qid: qidOf(r['f']!.value),
    sitelinks: Number(r['sl']!.value),
    en: titleOf(r['en']?.value)!,
    es: titleOf(r['es']?.value),
    year: (r['d']?.value ?? '').slice(0, 4),
    logo: r['lg'] ? decodeURIComponent(r['lg'].value.split('/').pop()!) : undefined,
    series: r['se'] ? qidOf(r['se'].value) : undefined,
  }));
}

interface Details {
  director?: string;
  genres: string[];
  minutes?: number;
  cast: string[];
  rt?: number;
  mc?: number;
  oscars: number;
  bestPicture: boolean;
}

/** Director, géneros, duración, reparto, notas y Óscar, de 40 en 40. */
async function details(qids: string[]): Promise<Map<string, Details>> {
  const out = new Map<string, Details>();
  for (let i = 0; i < qids.length; i += 40) {
    const values = qids.slice(i, i + 40).map((q) => `wd:${q}`).join(' ');
    const rows = await sparql(`
      SELECT ?f (SAMPLE(?dirL) AS ?dir) (GROUP_CONCAT(DISTINCT ?genL; separator="|") AS ?gens) (MAX(?dur) AS ?mins)
             (GROUP_CONCAT(DISTINCT ?rtv; separator="|") AS ?rts) (GROUP_CONCAT(DISTINCT ?mcv; separator="|") AS ?mcs) WHERE {
        VALUES ?f { ${values} }
        OPTIONAL { ?f wdt:P57 ?dr. ?dr rdfs:label ?dirL. FILTER(LANG(?dirL) = "es") }
        OPTIONAL { ?f wdt:P136 ?gn. ?gn rdfs:label ?genL. FILTER(LANG(?genL) = "es") }
        OPTIONAL { ?f wdt:P2047 ?dur. }
        OPTIONAL { ?f p:P444 ?s1. ?s1 ps:P444 ?rtv; pq:P447 wd:Q105584. }
        OPTIONAL { ?f p:P444 ?s2. ?s2 ps:P444 ?mcv; pq:P447 wd:Q150248. }
      } GROUP BY ?f`);
    const awards = await sparql(`
      SELECT ?f (COUNT(DISTINCT ?a) AS ?n) (MAX(IF(?a = wd:Q102427, 1, 0)) AS ?bp) WHERE {
        VALUES ?f { ${values} }
        ?f wdt:P166 ?a. ?a wdt:P31 wd:Q19020.
      } GROUP BY ?f`);
    // Reparto: los 3 actores más famosos (por nº de Wikipedias).
    const cast = await sparql(`
      SELECT ?f ?aL ?asl WHERE {
        VALUES ?f { ${values} }
        ?f wdt:P161 ?a. ?a wikibase:sitelinks ?asl; rdfs:label ?aL. FILTER(LANG(?aL) = "es")
      }`);
    const castBy = new Map<string, [string, number][]>();
    for (const r of cast) {
      const q = qidOf(r['f']!.value);
      castBy.set(q, [...(castBy.get(q) ?? []), [r['aL']!.value, Number(r['asl']!.value)]]);
    }
    const awardBy = new Map(awards.map((r) => [qidOf(r['f']!.value), { n: Number(r['n']!.value), bp: r['bp']?.value === '1' }]));
    const pct = (s: string | undefined, re: RegExp) =>
      (s ?? '')
        .split('|')
        .map((v) => Number(re.exec(v.trim())?.[1]))
        .filter((n) => n > 0 && n <= 100);
    for (const r of rows) {
      const q = qidOf(r['f']!.value);
      const rts = pct(r['rts']?.value, /^(\d{1,3}) ?%$/);
      const mcs = pct(r['mcs']?.value, /^(\d{1,3})(?:\/100)?$/);
      const a = awardBy.get(q);
      out.set(q, {
        director: r['dir']?.value,
        genres: (r['gens']?.value ?? '').split('|').filter(Boolean),
        minutes: r['mins'] ? Math.round(Number(r['mins'].value)) || undefined : undefined,
        cast: (castBy.get(q) ?? []).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([n]) => n),
        ...(rts.length ? { rt: Math.max(...rts) } : {}),
        ...(mcs.length ? { mc: Math.max(...mcs) } : {}),
        oscars: a?.n ?? 0,
        bestPicture: a?.bp ?? false,
      });
    }
  }
  return out;
}

type WikiQuery<P> = { query?: { pages?: Record<string, P>; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } };
function aliases(json: WikiQuery<unknown>): (title: string) => string[] {
  const steps = [...(json.query?.normalized ?? []), ...(json.query?.redirects ?? [])];
  return (title) => {
    const found = new Set([title]);
    for (let changed = true; changed; ) {
      changed = false;
      for (const s of steps) if (found.has(s.to) && !found.has(s.from)) (found.add(s.from), (changed = true));
    }
    return [...found];
  };
}

/** Póster (imagen de la ficha de la Wikipedia inglesa), de 50 en 50. */
async function posters(titles: string[]): Promise<Map<string, { url: string; w: number; h: number; file: string }>> {
  const out = new Map<string, { url: string; w: number; h: number; file: string }>();
  for (let i = 0; i < titles.length; i += 50) {
    const chunk = titles.slice(i, i + 50);
    const json = await cached(`pageimages/${chunk.join('|')}`, async () => {
      await sleep(2500);
      return getJson<WikiQuery<{ title: string; pageimage?: string; thumbnail?: { source: string; width: number; height: number } }>>(
        `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail|name&pithumbsize=600&pilicense=any&redirects=1&format=json&titles=${encodeURIComponent(chunk.join('|'))}`,
      );
    });
    const back = aliases(json);
    for (const p of Object.values(json.query?.pages ?? {})) {
      if (!p.thumbnail) continue;
      const v = { url: p.thumbnail.source.replace(/\?.*$/, ''), w: p.thumbnail.width, h: p.thumbnail.height, file: p.pageimage ?? '' };
      for (const t of back(p.title)) out.set(t, v);
    }
  }
  return out;
}

/** Título en España dentro del paréntesis de la primera frase: «The Silence of the Lambs (titulada El silencio de los corderos en España…)». */
const spainTitles = new Map<string, string>();
function spainTitle(extract: string): string | undefined {
  const paren = /^[^(]{0,160}\(([^)]*)\)/.exec(extract)?.[1];
  const at = paren?.search(/\s+en\s+España\b/) ?? -1;
  if (!paren || at < 0) return undefined;
  const clean = (t: string) =>
    t
      .replace(/^[\s,:]*(?:(?:y|e|como|también|en español)\b[\s,:]*)*/gi, '')
      .replace(/[«»"“”​]/g, '')
      .trim();
  // «… X en España»: lo de justo antes.
  let title = clean(
    paren
      .slice(0, at)
      .split(/;|(?:sub)?(?:titulad[ao]s?|conocid[ao]s?|estrenad[ao]s?|traducid[ao]s?|llamad[ao]s?)\b|\ben\s+(?:Hispanoamérica|Latinoamérica|América Latina|México|Argentina|Chile|Venezuela|Perú|Colombia)\b/i)
      .pop()!,
  );
  // «… en España (como) X»: lo de justo después.
  if (!title || /\s(?:y|e)$/.test(title) || title.endsWith(':')) {
    title = clean(paren.slice(at).replace(/^\s+en\s+España\s*/i, '').split(/[,;]|\s+(?:y|e)\s+en\s|\s+en\s+(?:Hispanoamérica|Latinoamérica)/i)[0]);
  }
  // «Terminator y conocida en Hispanoamérica como…»: solo lo primero.
  title = title.split(/\s+(?:y|e)\s+(?:conocid|titulad|estrenad|traducid|llamad)|,?\s+en\s+(?:algunos|Hispanoamérica|Latinoamérica)/i)[0].trim();
  if (!title || /t[ií]tulo original|mismo t[ií]tulo|^(?:y|e)$/i.test(title) || /\s(?:y|e)$/.test(title)) return undefined;
  return title.length > 1 && title.length < 80 ? title : undefined;
}

async function extracts(lang: 'es' | 'en', titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < titles.length; i += 20) {
    const chunk = titles.slice(i, i + 20);
    const json = await cached(`extracts/${lang}/${chunk.join('|')}`, async () => {
      await sleep(2500);
      return getJson<WikiQuery<{ title: string; extract?: string }>>(
        `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=3&exlimit=20&redirects=1&format=json&titles=${encodeURIComponent(chunk.join('|'))}`,
      );
    });
    const back = aliases(json);
    for (const p of Object.values(json.query?.pages ?? {})) {
      const es = lang === 'es' ? spainTitle(p.extract ?? '') : undefined;
      if (es) for (const t of back(p.title)) spainTitles.set(t, es);
      const text = (p.extract ?? '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (text) for (const t of back(p.title)) out.set(t, text);
    }
  }
  return out;
}

function commonsThumb(file: string, width = 500): string {
  const name = file.replace(/ /g, '_');
  const md5 = createHash('md5').update(name).digest('hex');
  const enc = encodeURIComponent(name);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${md5[0]}/${md5.slice(0, 2)}/${enc}/${width}px-${enc}${/\.svg$/i.test(name) ? '.png' : ''}`;
}

/** «Titanic (película de 1997)» → «Titanic». */
function displayName(title: string): string {
  return title.replace(/\s*\((?:película|film|pel[ií]cula de|\d{4} film)[^)]*\)$/i, '').replace(/\s*\(\d{4}[^)]*\)$/, '').trim();
}

/** Títulos de España que las fichas no dan (las dejan en el original o en otra transliteración). */
const NAME_FIX: Record<string, string> = {
  'Wò hǔ cáng lóng': 'Tigre y dragón',
  'Howl no Ugoku Shiro': 'El castillo ambulante',
  'Kimi no Na wa.': 'Your Name',
  'Per qualche dollaro in più': 'La muerte tenía un precio',
  "C'era una volta il West": 'Hasta que llegó su hora',
  'Star Wars: Episode VI - Return of the Jedi': 'Star Wars: Episodio VI - El retorno del Jedi',
  'Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb': '¿Teléfono rojo? Volamos hacia Moscú',
  'It Happened One Night': 'Sucedió una noche',
  'All About Eve': 'Eva al desnudo',
  'On the Waterfront': 'La ley del silencio',
  'The Apartment': 'El apartamento',
  'The Deer Hunter': 'El cazador',
  'Unforgiven': 'Sin perdón',
  'The Departed': 'Infiltrados',
};

/** Nombre de la película: el de España si la ficha lo dice; si no, el de la ficha española (o la inglesa). */
function filmName(c: Candidate): string {
  let name = ((c.es && spainTitles.get(c.es)) || displayName(c.es ?? c.en)).replace(/[​‎]/g, '').trim();
  name = name.replace(/^(?:y|e)\s+/i, '').replace(/[,;:]$/, '').replace(/\s{2,}/g, ' ').trim();
  name = name.replace(/^(?:nombrad|titulad|conocid)[ao]s? (?:como )?/i, '');
  // «con excepción de Ecuador, Solo ante el peligro»: lo que va tras la última coma.
  if (/^\p{Ll}/u.test(name) && name.includes(', ')) name = name.slice(name.lastIndexOf(', ') + 2);
  name = NAME_FIX[name] ?? name;
  // «Marte (The Martian»: paréntesis sin cerrar.
  if ((name.match(/\(/g)?.length ?? 0) > (name.match(/\)/g)?.length ?? 0)) name = name.replace(/\s*\([^)]*$/, '');
  return name;
}

async function main(): Promise<void> {
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const used = new Set<string>();
  const sets: Expansion[] = [];

  for (const exp of EXPANSIONS) {
    const pool = (await candidates(exp.where, exp.id === 'animacion' || exp.id === 'oscar')).filter((c) => !used.has(c.qid) && c.year);
    const art = await posters(pool.map((c) => c.en));
    const picked: Candidate[] = [];
    const perSeries = new Map<string, number>();
    for (const c of pool) {
      if (picked.length >= FILMS_PER_EXPANSION) break;
      if (SKIP.has(bare(c.en))) continue;
      // Máx. 3 de cada saga (si no, Superhéroes serían solo Vengadores).
      if (c.series && (perSeries.get(c.series) ?? 0) >= 3) continue;
      const p = art.get(c.en);
      // Un póster de verdad: vertical, no un fotograma ni un logo.
      if (!p || p.w < 150 || p.h / p.w < 1.2 || p.h / p.w > 1.75) continue;
      if (/logo|screenshot|still|\.svg$/i.test(p.file)) continue;
      picked.push(c);
      used.add(c.qid);
      if (c.series) perSeries.set(c.series, (perSeries.get(c.series) ?? 0) + 1);
    }
    const info = await details(picked.map((c) => c.qid));
    const esText = await extracts('es', picked.filter((c) => c.es).map((c) => c.es!));
    const enText = await extracts('en', picked.filter((c) => !c.es || !esText.has(c.es)).map((c) => c.en));

    // Fama: Wikipedias, con un plus por los Óscar (que cuentan para las ediciones especiales).
    const fame = (c: Candidate) => c.sitelinks * (1 + Math.min(0.5, (info.get(c.qid)?.oscars ?? 0) * 0.05));
    const byFame = [...picked].sort((a, b) => fame(b) - fame(a));
    const rank = new Map(byFame.map((c, i) => [c.qid, i]));
    // En la expansión, por año (como una estantería).
    const ordered = [...picked].sort((a, b) => a.year.localeCompare(b.year) || b.sitelinks - a.sitelinks);
    const cards: Card[] = [];
    ordered.forEach((c, i) => {
      const d = info.get(c.qid) ?? { genres: [], cast: [], oscars: 0, bestPicture: false };
      const poster = art.get(c.en)!;
      const about = (c.es && esText.get(c.es)) || enText.get(c.en) || '';
      const genres = d.genres
        .filter((g) => !/^cine |^película$/i.test(g))
        .slice(0, 2)
        .map((g) => g.replace(/^(película|cine) (de )?/i, ''))
        .map((g) => g[0].toUpperCase() + g.slice(1))
        .join(', ');
      const score = d.rt ?? d.mc;
      for (const [rarity, finish] of cineEditions(rank.get(c.qid)!)) {
        cards.push({
          id: `cine-${c.qid.toLowerCase()}-${finish}`,
          expansionId: exp.id,
          number: `${String(i + 1).padStart(2, '0')}-${FINISH_CODE[finish]}`,
          name: filmName(c),
          rarity,
          imageSmall: poster.url,
          imageLarge: poster.url,
          supertype: 'Película',
          subtypes: [c.year],
          typeLine: d.director ?? '',
          facts: [
            { label: 'Año', value: c.year },
            ...(d.director ? [{ label: 'Director', value: d.director }] : []),
            ...(d.cast.length ? [{ label: 'Reparto', value: d.cast.join(', ') }] : []),
            ...(genres ? [{ label: 'Género', value: genres }] : []),
            ...(d.minutes ? [{ label: 'Duración', value: `${d.minutes} min` }] : []),
            ...(d.rt ? [{ label: 'Rotten Tomatoes', value: `${d.rt} %` }] : d.mc ? [{ label: 'Metacritic', value: String(d.mc) }] : []),
            ...(d.oscars ? [{ label: 'Óscar', value: d.bestPicture ? `${d.oscars} (mejor película)` : String(d.oscars) }] : []),
            ...(about ? [{ label: 'De qué va', value: about }] : []),
          ],
          videogame: {
            kind: 'movie',
            finish,
            platform: finish === 'deluxe' || finish === 'fullart' ? 'uhd' : 'bluray',
            ...(c.logo ? { logo: commonsThumb(c.logo) } : {}),
            ...(score ? { score } : {}),
            ...(d.oscars ? { oscars: d.oscars } : {}),
            ...(d.minutes ? { minutes: d.minutes } : {}),
          },
        });
      }
    });
    writeFileSync(join(outDir, 'cards', `${exp.id}.json`), JSON.stringify(cards));
    sets.push({
      id: exp.id,
      gameId: 'cine',
      name: exp.name,
      series: 'Cine',
      era: 'MAIN',
      releaseDate: exp.date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: byFame[0] ? art.get(byFame[0].en)!.url : '',
      totalCards: cards.length,
    });
    console.log(`${exp.name}: ${picked.length} películas, ${cards.length} cartas · ${byFame.slice(0, 12).map((c) => filmName(c)).join(' | ')}`);
  }
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(sets));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
