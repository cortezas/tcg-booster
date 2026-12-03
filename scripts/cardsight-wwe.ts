/**
 * Relaciona las cartas de WWE de nuestras listas con su id de CardSight AI (https://cardsight.ai) para enseñar su
 * imagen en la app.
 *   npx tsx scripts/cardsight-wwe.ts            (clave en .env.local: CARDSIGHT_API_KEY=…)
 *
 * Condiciones de CardSight: NO se guardan sus datos ni sus imágenes (prohíbe montar un catálogo propio con ellos).
 * Solo se guarda el id de cada carta, que sí permiten guardar como enlace. Nombres y números salen de nuestras
 * listas; la imagen la pide la Edge Function `cardsight-image` cada vez que alguien la ve (con caché corta).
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
    for (const c of body.cards) if (!out.has(c.number)) out.set(c.number, c.id);
    if (skip + 100 >= body.total_count || !body.cards.length) break;
  }
  return out;
}

async function hasImage(id: string): Promise<boolean> {
  const res = await get(`/v1/images/cards/${id}`);
  await res.arrayBuffer().catch(() => undefined);
  return res.ok;
}

async function main(): Promise<void> {
  const only = process.argv[2];
  const previous: Record<string, Record<string, string>> = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};
  const result: Record<string, Record<string, string>> = { ...previous };
  for (const exp of WWE_CARDSIGHT_SETS) {
    if (only && exp.expansionId !== only) continue;
    const cards = JSON.parse(readFileSync(join(root, `src/assets/data/wwe/cards/${exp.expansionId}.json`), 'utf8')) as { number: string }[];
    const ids = new Map<string, string>();
    for (const setId of exp.setIds) for (const [n, id] of await setIds(setId)) if (!ids.has(n)) ids.set(n, id);
    const found: Record<string, string> = {};
    let noMatch = 0;
    let noImage = 0;
    for (const c of cards) {
      const id = ids.get(c.number);
      if (!id) {
        noMatch++;
        continue;
      }
      if (await hasImage(id)) found[c.number] = id;
      else noImage++;
    }
    result[exp.expansionId] = found;
    console.log(`${exp.expansionId}: ${Object.keys(found).length}/${cards.length} con imagen (${noImage} sin imagen, ${noMatch} sin pareja)`);
  }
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
