/**
 * Nombres e imágenes en español desde TCGdex → src/assets/data/pokemon/es/
 *
 *   npm run i18n:pokemon                 # todas las expansiones con versión en español
 *   npm run i18n:pokemon -- --only=sv01
 *
 * Una petición por expansión (GET /v2/es/sets/{id}). TCGdex tiene en español casi todo desde
 * Blanco y Negro; WOTC, EX y casi todo DP no existen, y la app usa el inglés como respaldo.
 * Formato:
 *   es/sets.json           { setId: { n: nombre, l?: logo } }
 *   es/cards/<setId>.json  { cardId: { n: nombre, i?: base de imagen sin /low.webp } }
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { RateLimitedClient } from './ingest/http';

interface EsSet {
  id: string;
  name: string;
  logo?: string;
  cards?: { id: string; name: string; image?: string }[];
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;

const root = process.cwd();
const dataDir = join(root, 'src/assets/data/pokemon');
const outDir = join(dataDir, 'es');
mkdirSync(join(outDir, 'cards'), { recursive: true });

const client = new RateLimitedClient({ minIntervalMs: 150, maxRetries: 6 });

async function main(): Promise<void> {
  const ours = (JSON.parse(readFileSync(join(dataDir, 'sets.json'), 'utf8')) as { id: string }[]).filter(
    (s) => !only || only.has(s.id),
  );
  const available = new Set(
    (await client.getJson<{ id: string }[]>('https://api.tcgdex.net/v2/es/sets')).map((s) => s.id),
  );

  const setsFile = join(outDir, 'sets.json');
  let setNames: Record<string, { n: string; l?: string }> = {};
  try {
    setNames = JSON.parse(readFileSync(setsFile, 'utf8'));
  } catch {
    /* primera vez */
  }

  let withCards = 0;
  for (const { id } of ours) {
    if (!available.has(id)) continue;
    const set = await client.getJson<EsSet>(`https://api.tcgdex.net/v2/es/sets/${encodeURIComponent(id)}`);
    if (!set.cards?.length) continue;
    setNames[id] = set.logo ? { n: set.name, l: set.logo } : { n: set.name };
    const cards: Record<string, { n: string; i?: string }> = {};
    for (const c of set.cards) cards[c.id] = c.image ? { n: c.name, i: c.image } : { n: c.name };
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(cards));
    withCards++;
    console.log(`${id}: ${set.name} (${set.cards.length} cartas)`);
  }
  writeFileSync(setsFile, JSON.stringify(setNames));
  console.log(`\n${withCards} expansiones en español de ${ours.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
