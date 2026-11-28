/**
 * Fútbol (grandes ligas de Europa) con datos abiertos: plantillas de Wikidata y fotos LIBRES de Wikimedia Commons.
 * No usa imágenes de cromos/cartas con copyright (Panini, Topps…): cada carta es la foto libre del jugador con
 * una placa propia (club, posición, colores del equipo). Cada foto guarda autor y licencia (atribución obligatoria).
 *   npx tsx scripts/ingest-football.ts [--only=laliga,premier]
 * Cada liga es una expansión. Equipos: los participantes de la temporada en Wikidata (P1923) o, si aún no están,
 * los clubes que figuran ahora en la liga (P118 sin fecha de fin).
 * Rareza por fama (nº de Wikipedias con artículo del jugador): Icono > Estrella > Crack > Destacado > Titular > Base.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const SPARQL = 'https://query.wikidata.org/sparql';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const UA = 'TCGBoosterIngest/1.0 (fan app)';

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
  /** Temporada 2026-27 en Wikidata, si ya tiene los equipos participantes. */
  season?: string;
}

/** Ligas: cada una es una expansión "<Liga> 2026-27". */
const LEAGUES: readonly League[] = [
  { key: 'laliga', name: 'LaLiga', league: 'Q324867', season: 'Q138806502' },
  { key: 'premier', name: 'Premier League', league: 'Q9448' },
  { key: 'serie-a', name: 'Serie A', league: 'Q15804' },
  { key: 'bundesliga', name: 'Bundesliga', league: 'Q82595', season: 'Q138320695' },
  { key: 'ligue-1', name: 'Ligue 1', league: 'Q13394', season: 'Q138944362' },
  { key: 'primeira', name: 'Primeira Liga', league: 'Q182994' },
];
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;
const PER_TEAM = 26;
const outDir = join(process.cwd(), 'src/assets/data/football');

type Row = Record<string, { value: string } | undefined>;

async function sparql(query: string): Promise<Row[]> {
  const url = `${SPARQL}?query=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA } });
    if (res.ok) return ((await res.json()) as { results: { bindings: Row[] } }).results.bindings;
    await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
  }
  throw new Error('Wikidata no responde');
}

const qid = (uri: string) => uri.split('/').pop()!;

interface Player {
  id: string;
  name: string;
  team: string;
  position: string;
  number: string;
  links: number;
  file: string;
}

const RARITIES = ['Base', 'Titular', 'Destacado', 'Crack', 'Estrella', 'Icono'] as const;

async function ingestLeague(league: League): Promise<Expansion> {
  const EXPANSION_ID = `${league.key}-2026-27`;
  // 1) Equipos (participantes de la temporada o clubes actuales de la liga) y sus colores.
  const teamPattern = league.season
    ? `wd:${league.season} wdt:P1923 ?team .`
    : `?team p:P118 ?ls . ?ls ps:P118 wd:${league.league} . FILTER NOT EXISTS { ?ls pq:P582 ?lend } ?team wdt:P31/wdt:P279* wd:Q476028 .`;
  const teamRows = await sparql(`
    SELECT ?team ?teamLabel ?color WHERE {
      ${teamPattern}
      OPTIONAL { ?team wdt:P6364 ?c . ?c wdt:P465 ?color }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    }`);
  const teams = new Map<string, { name: string; colors: string[] }>();
  for (const r of teamRows) {
    const id = qid(r['team']!.value);
    const t = teams.get(id) ?? { name: r['teamLabel']!.value, colors: [] };
    if (r['color'] && !t.colors.includes(r['color'].value)) t.colors.push(r['color'].value);
    teams.set(id, t);
  }
  console.log(`${teams.size} equipos`);

  // 2) Jugadores actuales con foto (sin fecha de salida, nacidos desde 1984, alta reciente si la hay).
  const values = [...teams.keys()].map((t) => `wd:${t}`).join(' ');
  const rows = await sparql(`
    SELECT ?team ?player ?playerLabel ?image ?posLabel ?num ?links ?start WHERE {
      VALUES ?team { ${values} }
      ?player p:P54 ?st . ?st ps:P54 ?team .
      FILTER NOT EXISTS { ?st pq:P582 ?end }
      OPTIONAL { ?st pq:P580 ?start }
      FILTER(!BOUND(?start) || YEAR(?start) >= 2016)
      # LaLiga masculina: los equipos femeninos son otros elementos, pero algunas jugadoras figuran en el club principal.
      ?player wdt:P106 wd:Q937857 ; wdt:P21 wd:Q6581097 ; wdt:P18 ?image ; wdt:P569 ?dob .
      FILTER(YEAR(?dob) >= 1985)
      ?player wikibase:sitelinks ?links .
      OPTIONAL { ?player wdt:P413 ?pos }
      OPTIONAL { ?st pq:P1618 ?num }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    }`);
  // Un jugador puede salir en dos equipos (cedidos): se queda con el de alta más reciente.
  const players = new Map<string, Player & { start: string }>();
  for (const r of rows) {
    const id = qid(r['player']!.value);
    // Sin nombre en español ni inglés (Wikidata devuelve el Qid): fuera.
    if (/^Q\d+$/.test(r['playerLabel']!.value)) continue;
    const start = r['start']?.value ?? '';
    const prev = players.get(id);
    if (prev && prev.start >= start) continue;
    players.set(id, {
      id,
      name: r['playerLabel']!.value,
      team: qid(r['team']!.value),
      position: r['posLabel']?.value ?? 'Jugador',
      number: r['num']?.value ?? '',
      links: Number(r['links']!.value),
      file: decodeURIComponent(r['image']!.value.split('/').pop()!).replace(/_/g, ' '),
      start,
    });
  }
  // Como mucho PER_TEAM por equipo (los más conocidos), que no salgan juveniles sueltos.
  const byTeam = new Map<string, Player[]>();
  for (const p of players.values()) byTeam.set(p.team, [...(byTeam.get(p.team) ?? []), p]);
  const chosen = [...byTeam.values()].flatMap((list) => list.sort((a, b) => b.links - a.links).slice(0, PER_TEAM));
  console.log(`${players.size} jugadores con foto; ${chosen.length} elegidos`);

  // 3) Fotos: miniatura y atribución (autor + licencia) desde Commons, de 40 en 40.
  const info = new Map<string, { thumb: string; credit: string }>();
  for (let i = 0; i < chosen.length; i += 40) {
    const titles = chosen.slice(i, i + 40).map((p) => `File:${p.file}`).join('|');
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
    const json = JSON.parse(body) as {
      query: {
        normalized?: { from: string; to: string }[];
        pages: Record<string, { title: string; imageinfo?: { thumburl: string; extmetadata?: Record<string, { value: string }> }[] }>;
      };
    };
    for (const page of Object.values(json.query.pages)) {
      const ii = page.imageinfo?.[0];
      if (!ii?.thumburl) continue;
      const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const artist = strip(ii.extmetadata?.['Artist']?.value) || 'autor desconocido';
      const license = strip(ii.extmetadata?.['LicenseShortName']?.value) || 'licencia libre';
      info.set(page.title.replace(/^File:/, ''), { thumb: ii.thumburl, credit: `${artist} · ${license}` });
    }
  }

  // 4) Rareza por fama dentro de la liga.
  const ranked = chosen.filter((p) => info.has(p.file)).sort((a, b) => b.links - a.links);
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
    const photo = info.get(p.file)!;
    const [c1, c2] = [team.colors[0] ?? '1f7a3a', team.colors[1] ?? team.colors[0] ?? 'ffffff'];
    return {
      id: `fb-${p.id}`,
      expansionId: EXPANSION_ID,
      number: p.number || String(i + 1),
      name: p.name,
      rarity: rarityOf(i),
      // Miniatura ligera para cuadrícula y sobre (500 px); la grande (960 px) solo al ampliar.
      imageSmall: photo.thumb.replace(/\/\d+px-/, '/500px-'),
      imageLarge: photo.thumb.replace(/\/\d+px-/, '/960px-'),
      supertype: p.position,
      typeLine: `${team.name} · ${p.position}`,
      artist: photo.credit,
      plate: { title: p.name, sub: `${team.name} · ${p.position}`, color: `#${c1}`, color2: `#${c2}` },
    };
  });
  // Orden de álbum: por equipo y, dentro, por dorsal.
  cards.sort((a, b) => a.typeLine!.localeCompare(b.typeLine!, 'es') || Number(a.number) - Number(b.number));

  const expansion: Expansion = {
    id: EXPANSION_ID,
    gameId: 'football',
    name: `${league.name} 2026-27`,
    series: 'Ligas 2026-27',
    era: 'LIGA',
    releaseDate: '2026-08-14',
    logoUrl: '',
    symbolUrl: '',
    coverUrl: cards.find((c) => c.rarity === 'Icono')?.imageSmall,
    totalCards: cards.length,
  };
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  writeFileSync(join(outDir, 'cards', `${EXPANSION_ID}.json`), JSON.stringify(cards));
  const count: Record<string, number> = {};
  for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
  console.log(`${league.name}: ${cards.length} cartas ${JSON.stringify(count)}`);
  console.log('Iconos:', cards.filter((c) => c.rarity === 'Icono').map((c) => c.name).join(', '));
  console.log('Estrellas:', cards.filter((c) => c.rarity === 'Estrella').map((c) => c.name).join(', '));
  void RARITIES;
  return expansion;
}

async function main(): Promise<void> {
  const setsFile = join(outDir, 'sets.json');
  // Las ligas que no se vuelven a descargar conservan su expansión.
  const sets = new Map<string, Expansion>(
    (existsSync(setsFile) ? (JSON.parse(readFileSync(setsFile, 'utf8')) as Expansion[]) : []).map((e) => [e.id, e]),
  );
  for (const league of LEAGUES) {
    if (only && !only.has(league.key)) continue;
    try {
      const exp = await ingestLeague(league);
      sets.set(exp.id, exp);
    } catch (err) {
      console.warn(`⚠ ${league.name}: ${(err as Error).message}`);
    }
  }
  const order = LEAGUES.map((l) => `${l.key}-2026-27`);
  const list = [...sets.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  writeFileSync(setsFile, JSON.stringify(list));
  console.log(`${list.length} ligas en sets.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
