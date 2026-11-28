/**
 * Ingesta de Riftbound (el juego de cartas de League of Legends) desde TCGCSV (https://tcgcsv.com): espejo público
 * y gratuito del catálogo de TCGplayer (categoría 89). Solo las expansiones principales (`MAIN_SETS`).
 *   npx tsx scripts/ingest-riftbound.ts [--only=OGN]
 * Imágenes de tcgplayer-cdn por el proxy /tcgp-img/, como Digimon, Dragon Ball y Yu-Gi-Oh!.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

const API = 'https://tcgcsv.com/tcgplayer/89';
const outDir = join(process.cwd(), 'src/assets/data/riftbound');

/** Expansiones con sobres propios (sin mazos de inicio, bundles, promos ni colecciones especiales). */
const MAIN_SETS = new Set(['OGN', 'SFD', 'UNL', 'VEN', 'RAD']);

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;

const client = new RateLimitedClient({
  minIntervalMs: 200,
  maxRetries: 6,
  headers: { 'User-Agent': 'TCGBoosterIngest/1.0', Accept: 'application/json' },
});

interface Group {
  groupId: number;
  name: string;
  abbreviation: string;
  publishedOn: string;
}

interface Product {
  productId: number;
  name: string;
  extendedData?: { name: string; value: string }[];
}

/**
 * Rareza canónica: Common, Uncommon, Rare, Epic, "Rune" (las runas básicas, con su hueco en el sobre) y las
 * Showcase por su etiqueta: "Alternate Art", "Overnumbered" y "Signature" (firmada).
 */
export function riftboundRarity(name: string, base: string, type: string): string | null {
  if (base === 'Promo') return null;
  if (base === 'Showcase') {
    if (/\(Signature\)/i.test(name)) return 'Signature';
    if (/\(Overnumbered\)/i.test(name)) return 'Overnumbered';
    return 'Alternate Art'; // "(Alternate Art)" y las runas "(A)"
  }
  if (/^Rune$/i.test(type)) return 'Rune';
  if (['Common', 'Uncommon', 'Rare', 'Epic'].includes(base)) return base;
  return null; // promos…
}

function image(productId: number, size: '400w' | 'in_1000x1000'): string {
  return `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_${size}.jpg`;
}

async function main(): Promise<void> {
  const { results: groups } = await client.getJson<{ results: Group[] }>(`${API}/groups`);
  const today = new Date().toISOString().slice(0, 10);
  const sets = groups
    .filter((g) => MAIN_SETS.has(g.abbreviation) && g.publishedOn.slice(0, 10) <= today)
    .filter((g) => !only || only.has(g.abbreviation))
    .sort((a, b) => a.publishedOn.localeCompare(b.publishedOn));
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const [i, g] of sets.entries()) {
    const { results } = await client.getJson<{ results: Product[] }>(`${API}/${g.groupId}/products`);
    const cards: Card[] = [];
    for (const p of results) {
      const ext = (n: string) => p.extendedData?.find((e) => e.name === n)?.value;
      const base = ext('Rarity');
      const type = ext('Card Type') ?? '';
      if (!base || /token/i.test(type)) continue;
      const rarity = riftboundRarity(p.name, base, type);
      if (!rarity) continue;
      cards.push({
        id: `rb-${p.productId}`,
        expansionId: g.abbreviation,
        number: ext('Number') ?? String(p.productId),
        name: p.name.replace(/\s*\((Alternate Art|Overnumbered|Signature|[A-Z])\)/gi, '').trim(),
        rarity,
        imageSmall: image(p.productId, '400w'),
        imageLarge: image(p.productId, 'in_1000x1000'),
        supertype: type || 'Unit',
      });
    }
    cards.sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }));
    writeFileSync(join(outDir, 'cards', `${g.abbreviation}.json`), JSON.stringify(cards));
    const cover =
      cards.find((c) => c.rarity === 'Overnumbered') ?? cards.find((c) => c.rarity === 'Alternate Art' && /Champion/.test(c.supertype));
    expansions.push({
      id: g.abbreviation,
      gameId: 'riftbound',
      name: g.name,
      series: 'Booster',
      era: 'RB',
      releaseDate: g.publishedOn.slice(0, 10),
      logoUrl: '',
      symbolUrl: '',
      ...(cover ? { coverUrl: cover.imageSmall } : {}),
      totalCards: cards.length,
    });
    const count: Record<string, number> = {};
    for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
    console.log(`[${i + 1}/${sets.length}] ${g.abbreviation} ${g.name}: ${cards.length} cartas ${JSON.stringify(count)}`);
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
