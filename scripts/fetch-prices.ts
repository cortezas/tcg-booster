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
 * con t = tendencia, a = media 30 días y r = holo inverso (EUR); cartas sin precio no aparecen.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { RateLimitedClient } from './ingest/http';

interface CardRef {
  id: string;
}

interface TcgdexPricing {
  variants?: { reverse?: boolean } | null;
  variants_detailed?: { type?: string; variantId?: string }[] | null;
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
  /** 2 = guarda rv (existe holo inverso). 3 = además noReverse (lista completa) si los datos son fiables. */
  v?: number;
  /** Cartas SIN versión holo inversa. Solo si TCGdex tiene variantes reales para la expansión
   *  (en XY/SM vienen "generated" y siempre dicen reverse: false, así que no se guarda). */
  noReverse?: string[];
  /** t = tendencia, a = media 30 días, r = holo inverso (EUR), rv = existe versión holo inversa. */
  prices: Record<string, { t: number; a?: number; r?: number; rv?: 1 }>;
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
    const noReverse: string[] = [];
    let variantsReal = true;
    for (const card of cards) {
      try {
        const detail = await client.getJson<TcgdexPricing>(
          `https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(card.id)}`,
        );
        // Variantes "generated" = TCGdex no las conoce de verdad (XY, SM…): no fiarse de reverse.
        const generated = (detail.variants_detailed ?? []).some((v) => v.variantId === 'generated');
        if (generated || !detail.variants) variantsReal = false;
        else if (!detail.variants.reverse) noReverse.push(card.id);
        const cm = detail.pricing?.cardmarket;
        const trend = cm?.trend || cm?.['trend-holo'] || cm?.avg30 || cm?.avg;
        if (trend && trend > 0) {
          const entry: PriceFile['prices'][string] = { t: round(trend) };
          if (cm?.avg30) entry.a = round(cm.avg30);
          // Holo inverso: Cardmarket lo da como versión "holo" de una carta que no es holo de por sí.
          // rv = existe versión holo inversa de esta carta (TCGdex: variants.reverse).
          if (detail.variants?.reverse && !generated) {
            entry.rv = 1;
            const rev = cm?.['trend-holo'];
            if (cm?.trend && rev && rev > 0) entry.r = round(rev);
          }
          prices[card.id] = entry;
        }
      } catch (err) {
        console.warn(`  ⚠ ${card.id}: ${(err as Error).message}`);
      }
    }
    const out: PriceFile = {
      updated: new Date().toISOString(),
      v: 3,
      ...(variantsReal ? { noReverse } : {}),
      prices,
    };
    writeFileSync(file, JSON.stringify(out));
    console.log(`[${done}/${sets.length}] ${set.id} (${set.name}): ${Object.keys(prices).length}/${cards.length} con precio`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
