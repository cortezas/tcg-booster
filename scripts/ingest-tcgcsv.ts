/**
 * Ingesta genérica desde TCGCSV (https://tcgcsv.com, espejo público y gratuito del catálogo de TCGplayer) para
 * los juegos configurados en `GAMES`: Star Wars: Unlimited, Disney Lorcana y Gundam.
 *   npx tsx scripts/ingest-tcgcsv.ts --game=star-wars-unlimited [--only=SOR,SHD]
 *   npx tsx scripts/ingest-tcgcsv.ts --game=all
 * Imágenes de tcgplayer-cdn por el proxy /tcgp-img/ (como Digimon, Dragon Ball, Yu-Gi-Oh! y Riftbound).
 * Para añadir un juego: una entrada en GAMES, su adaptador (copia de `adapters/tcgcsv-game.ts`), rarezas y sobre.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

interface GameDef {
  category: number;
  /** Prefijo de los ids de carta. */
  prefix: string;
  /** Expansiones (abreviatura de TCGplayer) con sobres propios. */
  sets: readonly string[];
  /** Rareza canónica a partir del nombre del producto y su rareza en TCGplayer; null = fuera (promos, tokens…). */
  rarity: (name: string, base: string, type: string) => string | null;
  /** Etiquetas del nombre que sobran (la rareza ya va aparte). */
  clean: RegExp;
  /** Para elegir la portada de la expansión, por orden de preferencia. */
  cover: readonly string[];
}

export const GAMES: Record<string, GameDef> = {
  'star-wars-unlimited': {
    category: 79,
    prefix: 'swu',
    sets: ['SOR', 'SHD', 'TWI', 'JTL', 'LOF', 'SEC', 'LAW', 'ASH', 'HMW', 'IC27'],
    rarity: (name, base, type) => {
      if (/token/i.test(type)) return null;
      // Los foil van aparte en TCGplayer: en la app el foil es la versión "inversa" de cada carta.
      if (/\((Hyperspace |Prestige )?Foil\)/i.test(name)) return null;
      // Las numeradas (Serialized) son ediciones de pocas unidades: fuera, no hay quien las complete.
      if (/\(Serialized\)/i.test(name)) return null;
      if (/\(Prestige\)/i.test(name)) return 'Prestige';
      if (/\(Showcase\)/i.test(name)) return 'Showcase';
      if (!['Common', 'Uncommon', 'Rare', 'Legendary', 'Special'].includes(base)) return null;
      return /\(Hyperspace\)/i.test(name) ? `${base} Hyperspace` : base;
    },
    clean: /\s*\((Hyperspace|Showcase|Prestige|Serialized)\)/gi,
    cover: ['Showcase', 'Legendary Hyperspace', 'Legendary'],
  },
  lorcana: {
    category: 71,
    prefix: 'lor',
    sets: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'],
    rarity: (name, base) => {
      if (/\((Set of \d+|Top|Middle|Bottom)[^)]*\)/i.test(name)) return null; // puzles de cartas
      return ['Common', 'Uncommon', 'Rare', 'Super Rare', 'Legendary', 'Enchanted', 'Epic', 'Iconic'].includes(base)
        ? base
        : null;
    },
    clean: /\s*\((Enchanted|Epic|Iconic)\)/gi,
    cover: ['Enchanted', 'Iconic', 'Epic', 'Legendary'],
  },
  gundam: {
    category: 86,
    prefix: 'gcg',
    sets: ['GD01', 'GD02', 'GD03', 'GD04', 'EB01', 'GD05', 'GD06'],
    rarity: (_name, base, type) => {
      if (/token|resource/i.test(type)) return null;
      return ['Common', 'Uncommon', 'Rare', 'Legend Rare', 'C+', 'U+', 'R+', 'LR+', 'C++', 'LR++'].includes(base)
        ? base
        : null;
    },
    clean: /\s*\((?:[A-Z]{1,3}\d{0,2}-\d{3}|Parallel)\)/gi,
    cover: ['LR++', 'LR+', 'Legend Rare'],
  },
};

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

function image(productId: number, size: '400w' | 'in_1000x1000'): string {
  return `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_${size}.jpg`;
}

async function ingest(gameId: string, def: GameDef): Promise<void> {
  const api = `https://tcgcsv.com/tcgplayer/${def.category}`;
  const outDir = join(process.cwd(), 'src/assets/data', gameId);
  const { results: groups } = await client.getJson<{ results: Group[] }>(`${api}/groups`);
  const today = new Date().toISOString().slice(0, 10);
  const wanted = new Set(def.sets);
  const sets = groups
    .filter((g) => wanted.has(g.abbreviation) && g.publishedOn.slice(0, 10) <= today)
    .filter((g) => !only || only.has(g.abbreviation))
    .sort((a, b) => a.publishedOn.localeCompare(b.publishedOn));
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const [i, g] of sets.entries()) {
    const { results } = await client.getJson<{ results: Product[] }>(`${api}/${g.groupId}/products`);
    const cards: Card[] = [];
    for (const p of results) {
      const ext = (n: string) => p.extendedData?.find((e) => e.name === n)?.value;
      const base = ext('Rarity');
      const type = ext('CardType') ?? ext('Card Type') ?? '';
      if (!base) continue;
      const rarity = def.rarity(p.name, base, type);
      if (!rarity) continue;
      cards.push({
        id: `${def.prefix}-${p.productId}`,
        expansionId: g.abbreviation,
        number: ext('Number') ?? String(p.productId),
        name: p.name.replace(def.clean, '').trim(),
        rarity,
        imageSmall: image(p.productId, '400w'),
        imageLarge: image(p.productId, 'in_1000x1000'),
        supertype: type || 'Card',
      });
    }
    cards.sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }) || a.rarity.length - b.rarity.length);
    writeFileSync(join(outDir, 'cards', `${g.abbreviation}.json`), JSON.stringify(cards));
    const cover = def.cover.map((r) => cards.find((c) => c.rarity === r)).find(Boolean);
    expansions.push({
      id: g.abbreviation,
      gameId: gameId as Expansion['gameId'],
      name: g.name,
      series: 'Booster',
      era: 'MAIN',
      releaseDate: g.publishedOn.slice(0, 10),
      logoUrl: '',
      symbolUrl: '',
      ...(cover ? { coverUrl: cover.imageSmall } : {}),
      totalCards: cards.length,
    });
    const count: Record<string, number> = {};
    for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
    console.log(`[${gameId} ${i + 1}/${sets.length}] ${g.abbreviation} ${g.name}: ${cards.length} cartas ${JSON.stringify(count)}`);
  }
  // Con --only se conservan las demás expansiones del sets.json que ya hay.
  const indexFile = join(outDir, 'sets.json');
  if (only && existsSync(indexFile)) {
    const done = new Set(expansions.map((e) => e.id));
    expansions.push(...(JSON.parse(readFileSync(indexFile, 'utf8')) as Expansion[]).filter((e) => !done.has(e.id)));
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(indexFile, JSON.stringify(expansions));
}

async function main(): Promise<void> {
  const game = String(args['game'] ?? '');
  const targets = game === 'all' ? Object.keys(GAMES) : [game];
  for (const id of targets) {
    const def = GAMES[id];
    if (!def) throw new Error(`Juego desconocido: "${id}". Opciones: ${Object.keys(GAMES).join(', ')}, all`);
    await ingest(id, def);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
