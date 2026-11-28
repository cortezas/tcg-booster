/**
 * Ingesta de Digimon Card Game desde TCGCSV (https://tcgcsv.com): espejo público y gratuito del catálogo de
 * TCGplayer (categoría 63). Boosters (BT), Extra Boosters (EX), Release Special Boosters y Advanced Boosters
 * ya publicados; sin barajas de inicio, promos ni Limited Packs.
 *   npx tsx scripts/ingest-digimon.ts [--only=BT-24,EX-11]
 * Imágenes de tcgplayer-cdn (sin CORS): la app las pide por el proxy /tcgp-img/ igual que Dragon Ball.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

const API = 'https://tcgcsv.com/tcgplayer/63';
const outDir = join(process.cwd(), 'src/assets/data/digimon');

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

const BASE_RARITIES = new Set(['Common', 'Uncommon', 'Rare', 'Super Rare', 'Secret Rare']);
/** Etiquetas de versión especial en el nombre del producto (no confundir con "(X Antibody)", que es el nombre). */
const VARIANT_TAG = /\s*\((Alternate Art|Textured|Gold|Silver|Foil|Special|Box Topper|Serial)[^)]*\)/gi;

/** Expansiones que entran: BT-xx, EX-xx, Release Special Boosters (BTxx-yy) y Advanced Boosters (AD-xx). */
export function isBooster(abbr: string): boolean {
  return /^(BT-?\d{2}|EX-\d{2}|BT\d{2}-\d{2}[AB]?|AD-\d{2})$/.test(abbr);
}

export function digimonRarity(name: string, base: string): string {
  return new RegExp(VARIANT_TAG.source, 'i').test(name) ? `${base} Alternate Art` : base;
}

function image(productId: number, size: '400w' | 'in_1000x1000'): string {
  return `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_${size}.jpg`;
}

async function main(): Promise<void> {
  const { results: groups } = await client.getJson<{ results: Group[] }>(`${API}/groups`);
  const today = new Date().toISOString().slice(0, 10);
  const sets = groups
    .filter((g) => isBooster(g.abbreviation) && !/event|release|promo/i.test(g.name.replace(/Release Special/i, '')) && g.publishedOn.slice(0, 10) <= today)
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
      if (!base || !BASE_RARITIES.has(base)) continue; // cajas, sobres, promos…
      cards.push({
        id: `digi-${p.productId}`,
        expansionId: g.abbreviation,
        number: ext('Number') ?? String(p.productId),
        name: p.name.replace(VARIANT_TAG, '').trim(),
        rarity: digimonRarity(p.name, base),
        imageSmall: image(p.productId, '400w'),
        imageLarge: image(p.productId, 'in_1000x1000'),
        supertype: ext('CardType') ?? 'Digimon',
      });
    }
    cards.sort((a, b) => a.number.localeCompare(b.number) || a.rarity.length - b.rarity.length);
    writeFileSync(join(outDir, 'cards', `${g.abbreviation}.json`), JSON.stringify(cards));
    const cover =
      cards.find((c) => c.rarity === 'Secret Rare Alternate Art') ??
      cards.find((c) => c.rarity === 'Secret Rare') ??
      cards.find((c) => c.rarity === 'Super Rare Alternate Art');
    expansions.push({
      id: g.abbreviation,
      gameId: 'digimon',
      name: g.name,
      series: g.abbreviation.startsWith('EX') ? 'Extra Booster' : g.abbreviation.startsWith('AD') ? 'Advanced Booster' : 'Booster',
      era: g.abbreviation.slice(0, 2),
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
