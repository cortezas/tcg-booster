/**
 * Ingesta de Dragon Ball Super Card Game Fusion World desde TCGCSV (https://tcgcsv.com): espejo público y
 * gratuito del catálogo de TCGplayer (categoría 80). Solo boosters (FBxx) y Manga Boosters (SBxx) ya publicados.
 *   npx tsx scripts/ingest-dragon-ball.ts [--only=FB01,FB02]
 * Imágenes de tcgplayer-cdn (sin CORS): la app las pide por el proxy /tcgp-img/ (vercel.json, proxy.conf.json, sw.js).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

const API = 'https://tcgcsv.com/tcgplayer/80';
const outDir = join(process.cwd(), 'src/assets/data/dragon-ball-fw');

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
  imageUrl: string;
  imageCount?: number;
  extendedData?: { name: string; value: string }[];
}

const BASE_RARITIES = new Set(['C', 'UC', 'R', 'L', 'SR', 'SCR']);

/** Rareza canónica: la base (C…SCR) y, si es arte alternativo, "<base> Alternate Art" / "Super Alternate Art". */
export function dbRarity(name: string, base: string): string {
  if (/\(Super Alternate Art\)/i.test(name)) return 'Super Alternate Art';
  if (/\(Alternate Art\)/i.test(name)) return `${base} Alternate Art`;
  return base;
}

function cleanName(name: string): string {
  return name
    .replace(/\s+-\s+[A-Z]{2}\d{2}-\d{3}.*$/, '')
    .replace(/\s*\((Super )?Alternate Art\)/i, '')
    .trim();
}

function image(productId: number, size: '400w' | 'in_1000x1000', face = 0): string {
  return `https://tcgplayer-cdn.tcgplayer.com/product/${productId}${face ? `_${face}` : ''}_${size}.jpg`;
}

async function main(): Promise<void> {
  const { results: groups } = await client.getJson<{ results: Group[] }>(`${API}/groups`);
  const today = new Date().toISOString().slice(0, 10);
  const sets = groups
    .filter((g) => /^(FB|SB)\d{2}$/.test(g.abbreviation) && g.publishedOn.slice(0, 10) <= today)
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
      if (!base || !BASE_RARITIES.has(base)) continue; // cajas, sobres, promos, Code Card…
      cards.push({
        id: `dbfw-${p.productId}`,
        expansionId: g.abbreviation,
        number: ext('Number') ?? String(p.productId),
        name: cleanName(p.name),
        rarity: dbRarity(p.name, base),
        imageSmall: image(p.productId, '400w'),
        imageLarge: image(p.productId, 'in_1000x1000'),
        supertype: ext('CardType') ?? 'Battle',
        // Líderes: segunda imagen de TCGplayer = lado "despertado" (Awaken).
        ...(ext('CardType') === 'Leader' && (p.imageCount ?? 0) >= 2
          ? { imageBack: image(p.productId, 'in_1000x1000', 1) }
          : {}),
      });
    }
    // Por número y, a igual número, la normal antes que sus artes alternativos.
    cards.sort((a, b) => a.number.localeCompare(b.number) || a.rarity.length - b.rarity.length);
    writeFileSync(join(outDir, 'cards', `${g.abbreviation}.json`), JSON.stringify(cards));
    const cover =
      cards.find((c) => c.rarity === 'Super Alternate Art') ??
      cards.find((c) => c.rarity === 'SCR Alternate Art') ??
      cards.find((c) => c.rarity === 'L Alternate Art');
    expansions.push({
      id: g.abbreviation,
      gameId: 'dragon-ball-fw',
      name: g.name,
      series: g.abbreviation.startsWith('SB') ? 'Manga Booster' : 'Booster',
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
