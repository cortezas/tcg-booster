/**
 * Videojuegos de consola (prototipo): una expansión por consola o familia (NES, Game Boy, PlayStation 2, Xbox 360…)
 * con sus juegos más conocidos. `npx tsx scripts/ingest-videojuegos-consolas.ts` (después de `ingest-videojuegos.ts`,
 * que hace las de Steam: no repite sus juegos). Respuestas en `scripts/.cache/wiki` (fuera del repo).
 *
 * - Wikidata (SPARQL, sin clave): juegos de cada consola ordenados por nº de Wikipedias que lo tienen (fama), con un
 *   plus si es exclusivo; fecha, serie (máx. 2 por expansión), estudio, género, nota de Metacritic y logo (Commons).
 *   Solo los que salieron en su vida (año ≥ lanzamiento de la consola: fuera las reediciones de la Consola Virtual) y
 *   no como conversión tardía (llegó a esa consola 2+ años después).
 * - Wikipedia: la carátula de la ficha inglesa (la imagen del cuadro, la caja de verdad con su franja) y el resumen de
 *   la española («De qué va»; si no hay, el de la inglesa). Nombre en español si la ficha existe.
 * Mismas ediciones (rarezas) que las de Steam; la carta guarda su consola (`videogame.platform`) y `boxArt` (la
 * carátula ya trae la franja de la consola).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion, VideoGameInfo } from '../src/app/core/models';
import { PLATFORMS, type BoxPlatform } from '../src/app/core/data/platforms';

const root = process.cwd();
const outDir = join(root, 'src/assets/data/videojuegos');
const cacheDir = join(root, 'scripts/.cache/wiki');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const H = { headers: { 'User-Agent': 'card-ingest/1.0 (personal non-commercial collection app)' } };
const TARGET = 40;

/** Consolas: id de Wikidata y año de su primer lanzamiento (Japón incluido). */
const CONSOLES: Record<Exclude<BoxPlatform, 'pc'>, [qid: string, launch: number]> = {
  nes: ['Q172742', 1983],
  snes: ['Q183259', 1990],
  n64: ['Q184839', 1996],
  gamecube: ['Q182172', 2001],
  wii: ['Q8079', 2006],
  wiiu: ['Q56942', 2012],
  switch: ['Q19610114', 2017],
  gb: ['Q186437', 1989],
  gbc: ['Q203992', 1998],
  gba: ['Q188642', 2001],
  ds: ['Q170323', 2004],
  '3ds': ['Q203597', 2011],
  ps1: ['Q10677', 1994],
  ps2: ['Q10680', 2000],
  ps3: ['Q10683', 2006],
  ps4: ['Q5014725', 2013],
  ps5: ['Q63184502', 2020],
  psp: ['Q170325', 2004],
  vita: ['Q188808', 2011],
  xbox: ['Q132020', 2001],
  x360: ['Q48263', 2005],
  xone: ['Q13361286', 2013],
  xseries: ['Q98973368', 2020],
  sms: ['Q209868', 1985],
  megadrive: ['Q10676', 1988],
  saturn: ['Q200912', 1994],
  dreamcast: ['Q184198', 1998],
};

/** En este orden se reparten los juegos multiplataforma (el primero que lo pide se lo queda). */
const EXPANSIONS: { id: string; name: string; date: string; platforms: Exclude<BoxPlatform, 'pc'>[] }[] = [
  { id: 'nintendo-clasica', name: 'Nintendo Classics', date: '2026-12-07', platforms: ['nes', 'snes'] },
  { id: 'n64-gamecube', name: 'N64 & GameCube', date: '2026-12-07', platforms: ['n64', 'gamecube'] },
  { id: 'game-boy', name: 'Game Boy', date: '2026-12-07', platforms: ['gb', 'gbc', 'gba'] },
  { id: 'nintendo-ds', name: 'Nintendo DS & 3DS', date: '2026-12-07', platforms: ['ds', '3ds'] },
  { id: 'wii-y-wii-u', name: 'Wii & Wii U', date: '2026-12-07', platforms: ['wii', 'wiiu'] },
  { id: 'nintendo-switch', name: 'Nintendo Switch', date: '2026-12-07', platforms: ['switch'] },
  { id: 'sega', name: 'SEGA', date: '2026-12-07', platforms: ['sms', 'megadrive', 'saturn', 'dreamcast'] },
  { id: 'playstation', name: 'PlayStation', date: '2026-12-07', platforms: ['ps1'] },
  { id: 'xbox-clasica', name: 'Xbox & Xbox 360', date: '2026-12-07', platforms: ['xbox', 'x360'] },
  { id: 'playstation-2', name: 'PlayStation 2', date: '2026-12-07', platforms: ['ps2'] },
  { id: 'playstation-3', name: 'PlayStation 3 & PSP', date: '2026-12-07', platforms: ['ps3', 'psp', 'vita'] },
  { id: 'xbox-one-series', name: 'Xbox One & Series', date: '2026-12-07', platforms: ['xone', 'xseries'] },
  { id: 'playstation-4-5', name: 'PlayStation 4 & 5', date: '2026-12-07', platforms: ['ps4', 'ps5'] },
];

/** Fuera a mano (piratas y rarezas que solo son famosas por malas). */
const SKIP = new Set(['Hong Kong 97']);

const FINISH_CODE: Record<VideoGameInfo['finish'], string> = {
  standard: 'E',
  preorder: 'R',
  deluxe: 'D',
  fullart: 'A',
  steelbook: 'S',
  collector: 'C',
};

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const file = join(cacheDir, createHash('sha1').update(key).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as T;
  const value = await load();
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
}

/** GET con reintentos (Wikimedia corta las ráfagas con 429). */
async function getJson<T>(url: string, init: RequestInit = H): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return (await res.json()) as T;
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

interface Candidate {
  qid: string;
  sitelinks: number;
  platforms: number;
  /** También salió en PC (Windows o MS-DOS). */
  pc: boolean;
  en: string;
  es?: string;
  year: string;
  /** Año en esta consola (si Wikidata lo da). */
  consoleYear?: string;
  logo?: string;
  series?: string;
}

/** Juegos de una consola, de más a menos famosos. */
async function candidates(qid: string): Promise<Candidate[]> {
  const rows = await sparql(`
    SELECT ?g ?sl ?en ?es (MIN(?date) AS ?d) (MIN(?cdate) AS ?cd) (COUNT(DISTINCT ?p) AS ?np) (COUNT(DISTINCT ?pc) AS ?npc) (SAMPLE(?logo) AS ?lg) (SAMPLE(?ser) AS ?se) WHERE {
      ?g wdt:P400 wd:${qid}; wikibase:sitelinks ?sl.
      ?g wdt:P31/wdt:P279* wd:Q7889.
      ?g wdt:P400 ?p.
      ?en schema:about ?g; schema:isPartOf <https://en.wikipedia.org/>.
      OPTIONAL { ?es schema:about ?g; schema:isPartOf <https://es.wikipedia.org/>. }
      OPTIONAL { VALUES ?pc { wd:Q1406 wd:Q170434 } ?g wdt:P400 ?pc. }
      OPTIONAL { ?g wdt:P577 ?date. }
      OPTIONAL { ?g p:P577 ?ds. ?ds ps:P577 ?cdate; pq:P400 wd:${qid}. }
      OPTIONAL { ?g wdt:P154 ?logo. }
      OPTIONAL { ?g wdt:P179 ?ser. }
    } GROUP BY ?g ?sl ?en ?es ORDER BY DESC(?sl) LIMIT 300`);
  const title = (url: string | undefined) => (url ? decodeURIComponent(url.split('/wiki/')[1]).replace(/_/g, ' ') : undefined);
  return rows.map((r) => ({
    qid: r['g']!.value.split('/').pop()!,
    sitelinks: Number(r['sl']!.value),
    platforms: Number(r['np']?.value ?? 1),
    pc: Number(r['npc']?.value ?? 0) > 0,
    en: title(r['en']?.value)!,
    es: title(r['es']?.value),
    year: (r['d']?.value ?? '').slice(0, 4),
    consoleYear: r['cd']?.value.slice(0, 4),
    logo: r['lg'] ? decodeURIComponent(r['lg'].value.split('/').pop()!) : undefined,
    series: r['se']?.value.split('/').pop(),
  }));
}

/** Estudio, géneros y nota de Metacritic de varios juegos. */
async function details(qids: string[]): Promise<Map<string, { studio?: string; genres: string[]; score?: number }>> {
  const out = new Map<string, { studio?: string; genres: string[]; score?: number }>();
  for (let i = 0; i < qids.length; i += 60) {
    const rows = await sparql(`
      SELECT ?g (SAMPLE(?devL) AS ?dev) (GROUP_CONCAT(DISTINCT ?genL; separator="|") AS ?gens) (GROUP_CONCAT(DISTINCT ?mc; separator="|") AS ?mcs) WHERE {
        VALUES ?g { ${qids.slice(i, i + 60).map((q) => `wd:${q}`).join(' ')} }
        OPTIONAL { ?g wdt:P178 ?dv. ?dv rdfs:label ?devL. FILTER(LANG(?devL) = "en") }
        OPTIONAL { ?g wdt:P136 ?gn. ?gn rdfs:label ?genL. FILTER(LANG(?genL) = "es") }
        OPTIONAL { ?g p:P444 ?st. ?st ps:P444 ?mc; pq:P447 wd:Q150248. }
      } GROUP BY ?g`);
    for (const r of rows) {
      const scores = (r['mcs']?.value ?? '')
        .split('|')
        .map((s) => Number(/^(\d{1,3})(\/100)?$/.exec(s.trim())?.[1]))
        .filter((n) => n > 0 && n <= 100);
      out.set(r['g']!.value.split('/').pop()!, {
        studio: r['dev']?.value,
        genres: (r['gens']?.value ?? '').split('|').filter(Boolean),
        ...(scores.length ? { score: Math.max(...scores) } : {}),
      });
    }
  }
  return out;
}

/** Carátula (imagen de la ficha de la Wikipedia inglesa), de 50 en 50. */
async function covers(titles: string[]): Promise<Map<string, { url: string; w: number; h: number; file: string }>> {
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

/** Resumen (primeras frases) de las fichas de una Wikipedia, de 20 en 20. */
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
      const text = (p.extract ?? '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
      if (text) for (const t of back(p.title)) out.set(t, text);
    }
  }
  return out;
}

type WikiQuery<P> = { query?: { pages?: Record<string, P>; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } };
/** Título final → títulos pedidos (deshace normalizaciones y redirecciones). */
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

/** Logo del juego en Commons → miniatura PNG (anchos permitidos por Wikimedia). */
function commonsThumb(file: string, width = 500): string {
  const name = file.replace(/ /g, '_');
  const md5 = createHash('md5').update(name).digest('hex');
  const enc = encodeURIComponent(name);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${md5[0]}/${md5.slice(0, 2)}/${enc}/${width}px-${enc}${/\.svg$/i.test(name) ? '.png' : ''}`;
}

/** «Super Mario 64 (videojuego)» → «Super Mario 64». */
function displayName(title: string): string {
  return title.replace(/\s*\((?:video ?game|videojuego)[^)]*\)$/i, '').replace(/\s*\(\d{4}[^)]*\)$/, '').trim();
}

/** Para no repetir el mismo juego (también los de Steam). */
function baseName(name: string): string {
  return displayName(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/(?<![a-z])(legacy|enhanced|special edition|remastered|remasterizado|definitive edition|complete edition|game of the year edition|goty edition|goty|director'?s cut|anniversary edition|edition)(?![a-z])/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

async function main(): Promise<void> {
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const ownIds = new Set(EXPANSIONS.map((e) => e.id));
  const sets = (JSON.parse(readFileSync(join(outDir, 'sets.json'), 'utf8')) as Expansion[]).filter((e) => !ownIds.has(e.id));
  // Los de Steam no se repiten.
  const names = new Set<string>();
  for (const file of readdirSync(join(outDir, 'cards'))) {
    if (ownIds.has(file.replace(/\.json$/, ''))) continue;
    for (const c of JSON.parse(readFileSync(join(outDir, 'cards', file), 'utf8')) as Card[]) names.add(baseName(c.name));
  }
  const usedQ = new Set<string>();
  const added: Expansion[] = [];

  for (const exp of EXPANSIONS) {
    // Candidatos de todas sus consolas: cada juego en la primera consola de la lista que lo tenga en su vida.
    const pool = new Map<string, Candidate & { platform: Exclude<BoxPlatform, 'pc'>; score: number }>();
    for (const p of exp.platforms) {
      const [qid, launch] = CONSOLES[p];
      for (const c of await candidates(qid)) {
        if (pool.has(c.qid) || usedQ.has(c.qid)) continue;
        if (!c.year || Number(c.year) < launch) continue;
        // Conversiones tardías (StarCraft en N64): fuera si llegó a esta consola 2+ años después.
        if (c.consoleYear && Number(c.consoleYear) - Number(c.year) >= 2) continue;
        const exclusive = c.platforms <= 1 ? 1.6 : c.platforms <= 2 ? 1.3 : c.platforms <= 4 ? 1 : 0.75;
        if (SKIP.has(c.en)) continue;
        // Los de PC (Quake, Diablo…) pesan menos: la expansión es de lo que se jugaba en esa consola.
        pool.set(c.qid, { ...c, platform: p, score: c.sitelinks * exclusive * (c.pc ? 0.55 : 1) });
      }
    }
    const ranked = [...pool.values()].sort((a, b) => b.score - a.score).slice(0, 160);
    const art = await covers(ranked.map((c) => c.en));
    const picked: typeof ranked = [];
    const perSeries = new Map<string, number>();
    for (const c of ranked) {
      if (picked.length >= TARGET) break;
      const name = displayName(c.es ?? c.en);
      if (names.has(baseName(name)) || names.has(baseName(c.en))) continue;
      if (c.series && (perSeries.get(c.series) ?? 0) >= 2) continue;
      const cover = art.get(c.en);
      // Una carátula de verdad: vertical o casi cuadrada (las N64 y SNES apaisadas también), no un logo ni una captura.
      if (!cover || cover.w < 150 || cover.h / cover.w < 0.6 || cover.h / cover.w > 1.75) continue;
      if (/logo|screenshot|screen ?shot|gameplay|title ?screen|\.svg$/i.test(cover.file)) continue;
      picked.push(c);
      usedQ.add(c.qid);
      names.add(baseName(name));
      names.add(baseName(c.en));
      if (c.series) perSeries.set(c.series, (perSeries.get(c.series) ?? 0) + 1);
    }
    const info = await details(picked.map((c) => c.qid));
    const esText = await extracts('es', picked.filter((c) => c.es).map((c) => c.es!));
    const enText = await extracts('en', picked.filter((c) => !c.es || !esText.has(c.es)).map((c) => c.en));

    const byFame = [...picked].sort((a, b) => b.score - a.score);
    const steel = new Set(byFame.slice(0, 3).map((c) => c.qid));
    const top = byFame[0]?.qid;
    const cards: Card[] = [];
    picked.forEach((c, i) => {
      const d = info.get(c.qid) ?? { genres: [] };
      const cover = art.get(c.en)!;
      const about = (c.es && esText.get(c.es)) || enText.get(c.en) || '';
      const editions: [string, VideoGameInfo['finish']][] = [
        ['Edición estándar', 'standard'],
        ['Edición reserva', 'preorder'],
        ['Edición Deluxe', 'deluxe'],
        ['Arte completo', 'fullart'],
      ];
      if (steel.has(c.qid)) editions.push(['Steelbook', 'steelbook']);
      if (c.qid === top) editions.push(['Edición coleccionista', 'collector']);
      const genres = d.genres.slice(0, 2).map((g) => g[0].toUpperCase() + g.slice(1)).join(', ');
      for (const [rarity, finish] of editions) {
        cards.push({
          id: `vg-${c.qid.toLowerCase()}-${finish}`,
          expansionId: exp.id,
          number: `${String(i + 1).padStart(2, '0')}-${FINISH_CODE[finish]}`,
          name: displayName(c.es ?? c.en),
          rarity,
          imageSmall: cover.url,
          imageLarge: cover.url,
          supertype: 'Videojuego',
          subtypes: [c.year],
          typeLine: d.studio ?? '',
          facts: [
            { label: 'Año', value: c.year },
            { label: 'Consola', value: PLATFORMS[c.platform].name },
            ...(genres ? [{ label: 'Género', value: genres }] : []),
            ...(d.score ? [{ label: 'Metacritic', value: String(d.score) }] : []),
            ...(about ? [{ label: 'De qué va', value: about }] : []),
          ],
          videogame: {
            finish,
            platform: c.platform,
            boxArt: true,
            ...(c.logo ? { logo: commonsThumb(c.logo) } : {}),
            ...(d.score ? { score: d.score } : {}),
          },
        });
      }
    });
    writeFileSync(join(outDir, 'cards', `${exp.id}.json`), JSON.stringify(cards));
    added.push({
      id: exp.id,
      gameId: 'videojuegos',
      name: exp.name,
      series: 'Consolas',
      era: 'MAIN',
      releaseDate: exp.date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: byFame[0] ? art.get(byFame[0].en)!.url : '',
      totalCards: cards.length,
    });
    const per = exp.platforms.map((p) => `${p} ${picked.filter((c) => c.platform === p).length}`).join(', ');
    console.log(`${exp.name}: ${picked.length} juegos (${per}), ${cards.length} cartas · ${picked.map((c) => displayName(c.es ?? c.en)).join(' | ')}`);
  }
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify([...sets, ...added]));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
