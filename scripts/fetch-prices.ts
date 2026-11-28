/**
 * Precios de mercado (Cardmarket, EUR) desde TCGdex → src/assets/data/pokemon/prices/<setId>.json
 *
 *   npm run prices:pokemon                     # todas las expansiones (reanudable)
 *   npm run prices:pokemon -- --only=sv03.5,me05
 *   npm run prices:pokemon -- --max-age=3      # vuelve a pedir las de más de 3 días (por defecto 7)
 *
 * TCGdex solo da precios en /cards/{id} (ni el listado de sets ni GraphQL los traen), así que
 * es una petición por carta con rate limit. Cada expansión se escribe al terminarla: si se corta,
 * al relanzarlo sigue por la siguiente. Formato: { updated, prices: { cardId: { t, a } } }
 * con t = tendencia y a = media 30 días (EUR); cartas sin precio no aparecen.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { RateLimitedClient } from './ingest/http';

interface CardRef {
  id: string;
}

interface TcgdexPricing {
  pricing?: {
    cardmarket?: {
      trend?: number | null;
      avg30?: number | null;
      avg?: number | null;
      'trend-holo'?: number | null;
    } | null;
  } | null;
}

export interface PriceFile {
  updated: string;
  prices: Record<string, { t: number; a?: number }>;
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;
const maxAgeDays = Number(args['max-age'] ?? 7);

const root = process.cwd();
const dataDir = join(root, 'src/assets/data/pokemon');
const outDir = join(dataDir, 'prices');
mkdirSync(outDir, { recursive: true });

const client = new RateLimitedClient({ minIntervalMs: 110, maxRetries: 6 });
const sets = (JSON.parse(readFileSync(join(dataDir, 'sets.json'), 'utf8')) as { id: string; name: string }[]).filter(
  (s) => !only || only.has(s.id),
);

const round = (n: number) => Math.round(n * 100) / 100;

async function main(): Promise<void> {
  let done = 0;
  for (const set of sets) {
    done++;
    const file = join(outDir, `${set.id}.json`);
    if (existsSync(file)) {
      const prev = JSON.parse(readFileSync(file, 'utf8')) as PriceFile;
      const ageDays = (Date.now() - Date.parse(prev.updated)) / 86_400_000;
      if (ageDays < maxAgeDays) {
        console.log(`[${done}/${sets.length}] ${set.id}: al día (${ageDays.toFixed(1)} d)`);
        continue;
      }
    }
    const cardsFile = join(dataDir, 'cards', `${set.id}.json`);
    if (!existsSync(cardsFile)) continue;
    const cards = JSON.parse(readFileSync(cardsFile, 'utf8')) as CardRef[];
    const prices: PriceFile['prices'] = {};
    for (const card of cards) {
      try {
        const detail = await client.getJson<TcgdexPricing>(
          `https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(card.id)}`,
        );
        const cm = detail.pricing?.cardmarket;
        const trend = cm?.trend || cm?.['trend-holo'] || cm?.avg30 || cm?.avg;
        if (trend && trend > 0) {
          prices[card.id] = cm?.avg30 ? { t: round(trend), a: round(cm.avg30) } : { t: round(trend) };
        }
      } catch (err) {
        console.warn(`  ⚠ ${card.id}: ${(err as Error).message}`);
      }
    }
    const out: PriceFile = { updated: new Date().toISOString(), prices };
    writeFileSync(file, JSON.stringify(out));
    console.log(`[${done}/${sets.length}] ${set.id} (${set.name}): ${Object.keys(prices).length}/${cards.length} con precio`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
