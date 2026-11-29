/**
 * Deportes con datos abiertos (fútbol de las grandes ligas de Europa y NBA): plantillas de Wikidata y fotos
 * LIBRES de Wikimedia Commons. No usa imágenes de cromos/cartas con copyright (Panini, Topps…): cada carta es la
 * foto libre del jugador con una placa propia (equipo, posición, colores). Cada foto guarda autor y licencia.
 *
 *   npx tsx scripts/ingest-sports.ts --sport=football [--only=laliga,premier] [--from=2010] [--to=2026]
 *   npx tsx scripts/ingest-sports.ts --sport=nba [--from=2010]
 *
 * Cada temporada de cada liga es una expansión ("LaLiga 2015-16", "NBA 2023-24").
 * - Equipos: participantes de la temporada en Wikidata (P1923). Si no están: en la temporada actual, los clubes
 *   que figuran ahora en la liga; en la NBA, sus 30 franquicias; si no, esa temporada se salta.
 * - Jugadores de una temporada pasada: los que tienen el club (P54) con alta (P580) en ese año o antes y baja
 *   (P582) el año siguiente o después. Temporada actual: los que siguen en el club (sin baja).
 * - Rareza por fama (nº de Wikipedias con artículo del jugador): Icono > Estrella > Crack > Destacado > Titular > Base.
 * La foto es la de Wikidata (normalmente la más reciente), no la de esa temporada.
 * Las ids de carta de la temporada actual son `fb-<Qid>` / `nba-<Qid>`; las de temporadas pasadas llevan el año
 * (`fb-2015-<Qid>`), así cada temporada colecciona aparte.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const SPARQL = 'https://query.wikidata.org/sparql';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const UA = 'TCGBoosterIngest/1.0 (fan app)';
/** Año en que empieza la temporada en curso. */
const CURRENT = 2026;

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);

interface League {
  key: string;
  name: string;
  /** Liga en Wikidata. */
  league: string;
}

interface Sport {
  gameId: 'football' | 'nba';
  /** Prefijo de las ids de carta. */
  prefix: string;
  /** Profesión en Wikidata (futbolista / jugador de baloncesto). */
  occupation: string;
  perTeam: number;
  leagues: readonly League[];
  /** Equipos fijos si la temporada no tiene participantes en Wikidata (NBA). */
  fixedTeams?: Record<string, [string, string]>;
  /** Temporada actual solo con el último equipo de cada jugador y sin retirados (NBA: muchas altas sin cerrar). */
  strictCurrent?: boolean;
  /** Agrupación en la lista de expansiones. */
  series: (league: League, year: number) => string;
}

/** Franquicias de la NBA y sus colores (Wikidata no los tiene). */
const NBA_TEAMS: Record<string, [string, string]> = {
  Q121783: ['552583', 'FDB927'], // Lakers
  Q128109: ['CE1141', '000000'], // Bulls
  Q131364: ['006BB6', 'F58426'], // Knicks
  Q131371: ['007A33', 'BA9653'], // Celtics
  Q132880: ['CE1141', '000000'], // Raptors
  Q132893: ['00538C', '002B5E'], // Mavericks
  Q157376: ['1D428A', 'FFC72C'], // Warriors
  Q159893: ['E03A3E', 'C1D32F'], // Hawks
  Q138089: ['006BB6', 'ED174C'], // 76ers
  Q159729: ['C4CED4', '000000'], // Spurs
  Q161337: ['0077C0', 'C4CED4'], // Magic
  Q162990: ['860038', 'FDBB30'], // Cavaliers
  Q162954: ['0E2240', 'FEC524'], // Nuggets
  Q163480: ['1D1160', '00788C'], // Hornets
  Q161345: ['CE1141', '000000'], // Rockets
  Q164177: ['1D1160', 'E56020'], // Suns
  Q165529: ['5D76A9', '12173F'], // Grizzlies
  Q166105: ['5A2D81', '63727A'], // Kings
  Q167253: ['E03A3E', '000000'], // Trail Blazers
  Q169165: ['002B5C', 'E31837'], // Wizards
  Q169637: ['00471B', 'EEE1C6'], // Bucks
  Q180950: ['007AC1', 'EF3B24'], // Thunder
  Q572134: ['000000', 'FFFFFF'], // Nets
  Q169138: ['98002E', 'F9A01B'], // Heat
  Q169661: ['C8102E', '1D42BA'], // Pistons
  Q170558: ['0C2340', '236192'], // Timberwolves
  Q976396: ['C8102E', '1D428A'], // Clippers
  Q170329: ['002D62', 'FDBB30'], // Pacers
  Q172339: ['0C2340', 'C8102E'], // Pelicans
  Q170649: ['002B5C', 'F9A01B'], // Jazz
};

const SPORTS: Record<string, Sport> = {
  football: {
    gameId: 'football',
    prefix: 'fb',
    occupation: 'Q937857',
    perTeam: 26,
    leagues: [
      { key: 'laliga', name: 'LaLiga', league: 'Q324867' },
      { key: 'premier', name: 'Premier League', league: 'Q9448' },
      { key: 'serie-a', name: 'Serie A', league: 'Q15804' },
      { key: 'bundesliga', name: 'Bundesliga', league: 'Q82595' },
      { key: 'ligue-1', name: 'Ligue 1', league: 'Q13394' },
      { key: 'primeira', name: 'Primeira Liga', league: 'Q182994' },
    ],
    series: (league) => league.name,
  },
  nba: {
    gameId: 'nba',
    prefix: 'nba',
    occupation: 'Q3665646',
    perTeam: 15,
    leagues: [{ key: 'nba', name: 'NBA', league: 'Q155223' }],
    fixedTeams: NBA_TEAMS,
    strictCurrent: true,
    series: (_l, year) => (year >= 2020 ? 'Años 2020' : 'Años 2010'),
  },
};

const sport = SPORTS[String(args['sport'] ?? 'football')];
if (!sport) throw new Error('--sport=football|nba');
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;
const FROM = Number(args['from'] ?? 2010);
const TO = Number(args['to'] ?? CURRENT);
const outDir = join(process.cwd(), 'src/assets/data', sport.gameId);
const cacheFile = join(process.cwd(), 'node_modules/.cache/sports-commons.json');

type Row = Record<string, { value: string } | undefined>;

async function sparql(query: string): Promise<Row[]> {
  const url = `${SPARQL}?query=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA } });
    if (res.ok) return ((await res.json()) as { results: { bindings: Row[] } }).results.bindings;
    await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
  }
  throw new Error('Wikidata no responde');
}

const qid = (uri: string) => uri.split('/').pop()!;
const seasonLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
const expansionId = (league: League, y: number) => `${league.key}-${seasonLabel(y)}`;

interface Player {
  id: string;
  name: string;
  team: string;
  position: string;
  number: string;
  links: number;
  file: string;
  start: string;
}

/** Miniatura y atribución de cada foto de Commons (se guarda entre ejecuciones). */
const photoCache = new Map<string, { thumb: string; credit: string }>(
  existsSync(cacheFile) ? Object.entries(JSON.parse(readFileSync(cacheFile, 'utf8'))) : [],
);

async function photos(files: string[]): Promise<void> {
  const missing = [...new Set(files)].filter((f) => !photoCache.has(f));
  for (let i = 0; i < missing.length; i += 40) {
    const titles = missing.slice(i, i + 40).map((f) => `File:${f}`).join('|');
    const url =
      `${COMMONS}?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640` +
      `&titles=${encodeURIComponent(titles)}&origin=*`;
    // Commons limita la frecuencia: pausa entre lotes y reintentos si responde con un aviso en vez de JSON.
    let body = '';
    for (let attempt = 0; attempt < 6; attempt++) {
      await new Promise((r) => setTimeout(r, 1500 + attempt * 5000));
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      body = await res.text();
      if (body.startsWith('{')) break;
    }
    if (!body.startsWith('{')) continue;
    const json = JSON.parse(body) as {
      query: {
        pages: Record<string, { title: string; imageinfo?: { thumburl: string; extmetadata?: Record<string, { value: string }> }[] }>;
      };
    };
    for (const page of Object.values(json.query.pages)) {
      const ii = page.imageinfo?.[0];
      if (!ii?.thumburl) continue;
      const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const artist = strip(ii.extmetadata?.['Artist']?.value) || 'autor desconocido';
      const license = strip(ii.extmetadata?.['LicenseShortName']?.value) || 'licencia libre';
      photoCache.set(page.title.replace(/^File:/, ''), { thumb: ii.thumburl, credit: `${artist} · ${license}` });
    }
  }
  mkdirSync(join(cacheFile, '..'), { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(Object.fromEntries(photoCache)));
}

/** Temporadas de la liga en Wikidata: año de inicio → (elemento, fecha de inicio). */
async function seasonsOf(league: League): Promise<Map<number, { id: string; start: string; teams: number }>> {
  const rows = await sparql(`
    SELECT ?season ?start (COUNT(?t) AS ?n) WHERE {
      ?season wdt:P3450 wd:${league.league} ; wdt:P580 ?start .
      OPTIONAL { ?season wdt:P1923 ?t }
    } GROUP BY ?season ?start`);
  const out = new Map<number, { id: string; start: string; teams: number }>();
  for (const r of rows) {
    const start = r['start']!.value.slice(0, 10);
    const year = Number(start.slice(0, 4));
    const teams = Number(r['n']!.value);
    const prev = out.get(year);
    if (!prev || teams > prev.teams) out.set(year, { id: qid(r['season']!.value), start, teams });
  }
  return out;
}

async function teamsOf(league: League, year: number, season?: { id: string; teams: number }) {
  let pattern = '';
  // Algunas temporadas (Bundesliga desde 2019) listan "<club> en la Bundesliga" con el club en P831 (club matriz).
  if (season?.teams)
    pattern = `wd:${season.id} wdt:P1923 ?entry . OPTIONAL { ?entry wdt:P831 ?parent } BIND(COALESCE(?parent, ?entry) AS ?team)`;
  else if (sport.fixedTeams) pattern = `VALUES ?team { ${Object.keys(sport.fixedTeams).map((t) => `wd:${t}`).join(' ')} }`;
  else if (year === CURRENT)
    pattern = `?team p:P118 ?ls . ?ls ps:P118 wd:${league.league} . FILTER NOT EXISTS { ?ls pq:P582 ?lend } ?team wdt:P31/wdt:P279* wd:Q476028 .`;
  else return null;
  const rows = await sparql(`
    SELECT ?team ?teamLabel ?color WHERE {
      ${pattern}
      OPTIONAL { ?team wdt:P6364 ?c . ?c wdt:P465 ?color }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    }`);
  const teams = new Map<string, { name: string; colors: string[] }>();
  for (const r of rows) {
    const id = qid(r['team']!.value);
    const t = teams.get(id) ?? { name: r['teamLabel']!.value, colors: [...(sport.fixedTeams?.[id] ?? [])] };
    if (r['color'] && !t.colors.includes(r['color'].value)) t.colors.push(r['color'].value);
    teams.set(id, t);
  }
  return teams;
}

async function ingestSeason(league: League, year: number, seasonStart: string, teams: Map<string, { name: string; colors: string[] }>) {
  const id = expansionId(league, year);
  const values = [...teams.keys()].map((t) => `wd:${t}`).join(' ');
  // Temporada actual: siguen en el club. Pasada: alta ese año o antes y baja después (o sin baja, si es reciente).
  // Un alta sin baja solo cuenta si es la última del jugador en la liga (si no, es un dato sin cerrar en Wikidata).
  const noLaterTeam = (until: string) =>
    `FILTER NOT EXISTS { VALUES ?t2 { ${values} } ?player p:P54 ?st2 . ?st2 ps:P54 ?t2 ; pq:P580 ?s2 . FILTER(?s2 > ?start${until}) }`;
  const membership =
    year === CURRENT
      ? sport.strictCurrent
        ? `?st pq:P580 ?start . FILTER NOT EXISTS { ?st pq:P582 ?end } ${noLaterTeam('')}
           FILTER NOT EXISTS { ?player wdt:P2032 ?retired }`
        : `FILTER NOT EXISTS { ?st pq:P582 ?end } OPTIONAL { ?st pq:P580 ?start } FILTER(!BOUND(?start) || YEAR(?start) >= ${CURRENT - 10})`
      : `?st pq:P580 ?start . OPTIONAL { ?st pq:P582 ?end }
         FILTER(YEAR(?start) <= ${year} && ((BOUND(?end) && YEAR(?end) >= ${year + 1}) || (!BOUND(?end) && YEAR(?start) >= ${year - 8})))
         FILTER(BOUND(?end) || NOT EXISTS { VALUES ?t2 { ${values} } ?player p:P54 ?st2 . ?st2 ps:P54 ?t2 ; pq:P580 ?s2 . FILTER(?s2 > ?start && YEAR(?s2) <= ${year}) })`;
  const rows = await sparql(`
    SELECT ?team ?player ?playerLabel ?image ?posLabel ?num ?links ?start WHERE {
      VALUES ?team { ${values} }
      ?player p:P54 ?st . ?st ps:P54 ?team .
      ${membership}
      # Masculino: los equipos femeninos son otros elementos, pero algunas jugadoras figuran en el club principal.
      ?player wdt:P106 wd:${sport.occupation} ; wdt:P21 wd:Q6581097 ; wdt:P18 ?image ; wdt:P569 ?dob .
      FILTER(${year} - YEAR(?dob) >= 16 && ${year} - YEAR(?dob) <= 40)
      ?player wikibase:sitelinks ?links .
      OPTIONAL { ?player wdt:P413 ?pos }
      OPTIONAL { ?st pq:P1618 ?num }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    }`);
  // Un jugador puede salir en dos equipos (cedidos, traspasos): se queda con el de alta más reciente.
  const players = new Map<string, Player>();
  for (const r of rows) {
    const pid = qid(r['player']!.value);
    // Sin nombre en español ni inglés (Wikidata devuelve el Qid): fuera.
    if (/^Q\d+$/.test(r['playerLabel']!.value)) continue;
    const start = r['start']?.value ?? '';
    const prev = players.get(pid);
    if (prev && (prev.start > start || (prev.start === start && prev.team === qid(r['team']!.value)))) continue;
    players.set(pid, {
      id: pid,
      name: r['playerLabel']!.value,
      team: qid(r['team']!.value),
      position: r['posLabel']?.value ?? (prev?.position || 'Jugador'),
      number: r['num']?.value ?? '',
      links: Number(r['links']!.value),
      file: decodeURIComponent(r['image']!.value.split('/').pop()!).replace(/_/g, ' '),
      start,
    });
  }
  // Como mucho perTeam por equipo (los más conocidos).
  const byTeam = new Map<string, Player[]>();
  for (const p of players.values()) byTeam.set(p.team, [...(byTeam.get(p.team) ?? []), p]);
  const chosen = [...byTeam.values()].flatMap((list) => list.sort((a, b) => b.links - a.links).slice(0, sport.perTeam));
  await photos(chosen.map((p) => p.file));

  // Rareza por fama dentro de la temporada.
  const ranked = chosen.filter((p) => photoCache.has(p.file)).sort((a, b) => b.links - a.links);
  if (ranked.length < 40) {
    console.warn(`  ${id}: solo ${ranked.length} jugadores con foto, se salta`);
    return null;
  }
  const cut = (n: number) => Math.round(ranked.length * n);
  const rarityOf = (i: number) =>
    i < Math.max(3, cut(0.01)) ? 'Icono'
    : i < cut(0.05) ? 'Estrella'
    : i < cut(0.14) ? 'Crack'
    : i < cut(0.32) ? 'Destacado'
    : i < cut(0.6) ? 'Titular'
    : 'Base';

  const cards: Card[] = ranked.map((p, i) => {
    const team = teams.get(p.team)!;
    const photo = photoCache.get(p.file)!;
    const [c1, c2] = [team.colors[0] ?? '1f7a3a', team.colors[1] ?? team.colors[0] ?? 'ffffff'];
    const sub = `${team.name} · ${p.position}`;
    return {
      id: year === CURRENT ? `${sport.prefix}-${p.id}` : `${sport.prefix}-${year}-${p.id}`,
      expansionId: id,
      number: p.number || String(i + 1),
      name: p.name,
      rarity: rarityOf(i),
      // Miniatura ligera para cuadrícula y sobre (500 px); la grande (960 px) solo al ampliar.
      imageSmall: photo.thumb.replace(/\/\d+px-/, '/500px-'),
      imageLarge: photo.thumb.replace(/\/\d+px-/, '/960px-'),
      supertype: p.position,
      typeLine: sub,
      artist: photo.credit,
      plate: { title: p.name, sub, color: `#${c1}`, color2: `#${c2}` },
    };
  });
  // Orden de álbum: por equipo y, dentro, por dorsal.
  cards.sort((a, b) => a.typeLine!.localeCompare(b.typeLine!, 'es') || Number(a.number) - Number(b.number));

  const expansion: Expansion = {
    id,
    gameId: sport.gameId,
    name: `${league.name} ${seasonLabel(year)}`,
    series: sport.series(league, year),
    era: 'LIGA',
    releaseDate: seasonStart,
    logoUrl: '',
    symbolUrl: '',
    coverUrl: cards.find((c) => c.rarity === 'Icono')?.imageSmall,
    totalCards: cards.length,
  };
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(cards));
  const icons = cards.filter((c) => c.rarity === 'Icono').map((c) => c.name).join(', ');
  console.log(`  ${expansion.name}: ${cards.length} cartas, ${teams.size} equipos · Iconos: ${icons}`);
  return expansion;
}

async function main(): Promise<void> {
  const setsFile = join(outDir, 'sets.json');
  // Las temporadas que no se vuelven a descargar conservan su expansión.
  const sets = new Map<string, Expansion>(
    (existsSync(setsFile) ? (JSON.parse(readFileSync(setsFile, 'utf8')) as Expansion[]) : []).map((e) => [e.id, e]),
  );
  for (const league of sport.leagues) {
    if (only && !only.has(league.key)) continue;
    const seasons = await seasonsOf(league);
    for (let year = TO; year >= FROM; year--) {
      const season = seasons.get(year);
      try {
        const teams = await teamsOf(league, year, season);
        if (!teams?.size) {
          console.warn(`  ${expansionId(league, year)}: sin equipos en Wikidata, se salta`);
          continue;
        }
        const exp = await ingestSeason(league, year, season?.start ?? `${year}-08-15`, teams);
        if (exp) sets.set(exp.id, exp);
      } catch (err) {
        console.warn(`⚠ ${expansionId(league, year)}: ${(err as Error).message}`);
      }
    }
    // Agrupación uniforme también para las temporadas que no se han vuelto a descargar.
    for (const e of sets.values()) {
      const m = e.id.match(/^(.+)-(\d{4})-\d{2}$/);
      if (m?.[1] === league.key) e.series = sport.series(league, Number(m[2]));
    }
  }
  const leagueOrder = sport.leagues.map((l) => l.key);
  const list = [...sets.values()].sort(
    (a, b) =>
      b.releaseDate.slice(0, 4).localeCompare(a.releaseDate.slice(0, 4)) ||
      leagueOrder.findIndex((k) => a.id.startsWith(k)) - leagueOrder.findIndex((k) => b.id.startsWith(k)),
  );
  writeFileSync(setsFile, JSON.stringify(list));
  console.log(`${list.length} expansiones en ${sport.gameId}/sets.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
