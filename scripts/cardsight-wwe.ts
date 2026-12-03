/**
 * Relaciona las cartas de WWE de nuestras listas con su id de CardSight AI (https://cardsight.ai) para enseñar su
 * imagen en la app.
 *   npx tsx scripts/cardsight-wwe.ts            (clave en .env.local: CARDSIGHT_API_KEY=…)
 *
 * Condiciones de CardSight: NO se guardan sus datos ni sus imágenes (prohíbe montar un catálogo propio con ellos).
 * Solo se guarda el id de cada carta, que sí permiten guardar como enlace. Nombres y números salen de nuestras
 * listas; la imagen la pide la Edge Function `cardsight-image` cada vez que alguien la ve (con caché corta).
 *
 * Expansiones: Chrome 2026 (`wwe-cardsight-sets.ts`, empareja con su JSON ya generado) y las de `wwe-sets.ts`
 * (empareja cada sección de la lista pública, `wwe-checklists.json`, con su colección de CardSight).
 *   npx tsx scripts/cardsight-wwe.ts [expansión]
 *
 * Escribe:
 *   - scripts/data/wwe-cardsight.json            { expansión: { número: id } } (solo cartas con imagen)
 *   - supabase/functions/cardsight-image/ids.ts  lista de ids permitidos (la función no sirve ningún otro)
 *
 * Gasta 1 llamada por cada 100 cartas de la colección (el plan gratis da 750 al mes); comprobar si una carta tiene
 * imagen no gasta (las imágenes no cuentan).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { WWE_CARDSIGHT_SETS } from './data/wwe-cardsight-sets';
import { WWE_SETS } from './data/wwe-sets';

const API = 'https://api.cardsight.ai';
const root = process.cwd();
const outFile = join(root, 'scripts/data/wwe-cardsight.json');
const idsFile = join(root, 'supabase/functions/cardsight-image/ids.ts');

function apiKey(): string {
  if (process.env['CARDSIGHT_API_KEY']) return process.env['CARDSIGHT_API_KEY'];
  const env = join(root, '.env.local');
  const line = existsSync(env) ? readFileSync(env, 'utf8').split(/\r?\n/).find((l) => l.startsWith('CARDSIGHT_API_KEY=')) : undefined;
  if (!line) throw new Error('Falta CARDSIGHT_API_KEY (en .env.local o en el entorno)');
  return line.slice('CARDSIGHT_API_KEY='.length).trim();
}

const KEY = apiKey();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(path: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(API + path, { headers: { 'X-API-Key': KEY } });
    if (res.status === 429 && attempt < 5) {
      await sleep(1000 * Number(res.headers.get('retry-after') ?? 2));
      continue;
    }
    await sleep(260); // plan gratis: 4 peticiones por segundo
    return res;
  }
}

interface CsCard {
  id: string;
  number: string;
}

/** Ids de las cartas de una colección de CardSight, por número (no se guarda nada más). */
async function setIds(setId: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let skip = 0; ; skip += 100) {
    const res = await get(`/v1/catalog/sets/${setId}/cards?take=100&skip=${skip}&sort=number&order=asc`);
    if (!res.ok) throw new Error(`CardSight ${res.status} en la colección ${setId}`);
    const body = (await res.json()) as { cards: CsCard[]; total_count: number };
    for (const c of body.cards) if (c.number && !out.has(c.number)) out.set(c.number, c.id);
    if (skip + 100 >= body.total_count || !body.cards.length) break;
  }
  return out;
}

async function hasImage(id: string): Promise<boolean> {
  const res = await get(`/v1/images/cards/${id}`);
  await res.arrayBuffer().catch(() => undefined);
  return res.ok;
}

/** Número comparable entre la lista y CardSight («HF10» = «HF-10», «007» = «7»). */
const norm = (n: string) => n.toUpperCase().replace(/[\s-]/g, '').replace(/^([A-Z]*)0+(\d)/, '$1$2');

const setCache = new Map<string, Map<string, string>>();
async function setIdsNorm(setId: string): Promise<Map<string, string>> {
  let m = setCache.get(setId);
  if (!m) {
    m = new Map();
    for (const [n, id] of await setIds(setId)) if (!m.has(norm(n))) m.set(norm(n), id);
    setCache.set(setId, m);
  }
  return m;
}

async function withImages(pairs: [string, string | undefined][], label: string): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  let noMatch = 0;
  let noImage = 0;
  for (const [number, id] of pairs) {
    if (!id) noMatch++;
    else if (await hasImage(id)) found[number] = id;
    else noImage++;
  }
  console.log(`${label}: ${Object.keys(found).length}/${pairs.length} con imagen (${noImage} sin imagen, ${noMatch} sin pareja)`);
  return found;
}

/** Sin argumento, solo las expansiones que aún no están en el JSON; con él, esa (aunque ya esté). */
async function main(): Promise<void> {
  const only = process.argv[2];
  const previous: Record<string, Record<string, string>> = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};
  const result: Record<string, Record<string, string>> = { ...previous };
  const skip = (id: string) => (only ? id !== only : id in previous);
  for (const exp of WWE_CARDSIGHT_SETS) {
    if (skip(exp.expansionId)) continue;
    const cards = JSON.parse(readFileSync(join(root, `src/assets/data/wwe/cards/${exp.expansionId}.json`), 'utf8')) as { number: string }[];
    const ids = new Map<string, string>();
    for (const setId of exp.setIds) for (const [n, id] of await setIdsNorm(setId)) if (!ids.has(n)) ids.set(n, id);
    result[exp.expansionId] = await withImages(cards.map((c) => [c.number, ids.get(norm(c.number))]), exp.expansionId);
    save(result);
  }
  const checklists = JSON.parse(readFileSync(join(root, 'scripts/data/wwe-checklists.json'), 'utf8')) as Record<
    string,
    Record<string, [string, string, string][]>
  >;
  for (const set of WWE_SETS) {
    if (skip(set.id)) continue;
    const pairs: [string, string | undefined][] = [];
    for (const sec of set.sections) {
      const ids = sec.cs ? await setIdsNorm(sec.cs) : new Map<string, string>();
      for (const [n] of checklists[set.id][sec.checklist]) pairs.push([sec.prefix ? `${sec.prefix}-${n}` : n, ids.get(norm(n))]);
    }
    result[set.id] = await withImages(pairs, set.id);
    save(result);
  }
  save(result);
}

/** Guarda tras cada expansión (si algo falla a medias, no se pierde lo ya hecho). */
function save(result: Record<string, Record<string, string>>): void {
  writeFileSync(outFile, JSON.stringify(result, null, 1) + '\n');
  const all = [...new Set(Object.values(result).flatMap((m) => Object.values(m)))].sort();
  writeFileSync(
    idsFile,
    `// Generado por scripts/cardsight-wwe.ts: ids de CardSight que la función puede servir (no editar a mano).\n` +
      `export const IDS = new Set<string>(${JSON.stringify(all)});\n`,
  );
  console.log(`${all.length} ids en total → ${idsFile}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
