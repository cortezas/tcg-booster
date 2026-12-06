/**
 * Ingesta de Yu-Gi-Oh! TCG desde TCGCSV (https://tcgcsv.com): espejo público y gratuito del catálogo de
 * TCGplayer (categoría 2). Expansiones principales desde 2002 (`CORE_SETS`) y colecciones secundarias (`SIDE_SETS`).
 * (YGOPRODeck pide no enlazar sus imágenes; TCGplayer sí se usa por el proxy /tcgp-img/, como Digimon.)
 *   npx tsx scripts/ingest-yugioh.ts [--only=INFO,ROTA]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

const API = 'https://tcgcsv.com/tcgplayer/2';
const outDir = join(process.cwd(), 'src/assets/data/yugioh');

/** Expansiones principales (las de sobres de 3 en 3 meses) desde 2017. Añade aquí las nuevas. */
const CORE_SETS = new Set([
  // Clásicas (2002-2014): de Legend of Blue Eyes a Legacy of the Valiant.
  'LOB', 'MRD', 'SRL', 'PSV', 'LON', 'LOD', 'PGD', 'MFC', 'DCR', 'IOC', 'AST', 'SOD', 'RDS', 'FET', 'TLM', 'CRV', 'EEN',
  'SOI', 'EOJ', 'POTD', 'CDIP', 'STON', 'FOTB', 'TAEV', 'GLAS', 'PTDN', 'LODT', 'TDGS', 'CSOC', 'CRMS', 'RGBT', 'ANPR',
  'SOVR', 'ABPF', 'TSHD', 'DREV', 'STBL', 'STOR', 'EXVC', 'GENF', 'PHSW', 'ORCS', 'GAOV', 'REDU', 'ABYR', 'CBLZ',
  'LTGY', 'JOTL', 'SHSP', 'LVAL',
  'PRIO', 'DUEA', 'NECH', 'SECE', 'CROS', 'CORE', 'DOCS', 'BOSH', 'SHVI', 'TDIL', 'INOV', 'RATE', 'MACR', 'COTD',
  'CIBR', 'EXFO', 'FLOD', 'CYHO', 'SOFU', 'SAST', 'DANE', 'RIRA', 'CHIM', 'IGAS',
  'ETCO', 'ROTD', 'PHRA', 'BLVO', 'LIOV', 'DAMA', 'BODE', 'BACH', 'DIFO', 'POTE', 'DABL', 'PHHY',
  'CYAC', 'DUNE', 'AGOV', 'PHNI', 'LEDE', 'INFO', 'ROTA', 'SUDA', 'ALIN', 'DOOD', 'PHRE', 'BPRO', 'BLZD', 'CORI', 'BETB',
]);
/** Colecciones secundarias con sobres propios (Maze, sets de 60 cartas…). */
const SIDE_SETS = new Set([
  'GRCR', 'TAMA', 'AMDE', 'MAZE', 'WISU', 'VASM', 'MZMI', 'MZTM', 'DUAD', 'JUSH',
  // Legendary Duelists, Battles of Legend, Rarity Collection, Mega-Packs y otras colecciones especiales.
  'LED3', 'LED4', 'LED5', 'LED6', 'LED7', 'LED8', 'LED9', 'LDS1', 'LDS2', 'LDS3',
  'BLLR', 'BLRR', 'BLHR', 'BLAR', 'BLCR', 'BLMR', 'BLC1', 'BLTR', 'BLMM',
  'RA01', 'RA02', 'RA03', 'RA04', 'RA05', 'MP22', 'MP23', 'MP24', 'MP25',
  'GFTP', 'GFP2', 'KICO', 'FIGA', 'DRL2', 'DRL3', 'DUPO', 'MAGO',
  // 2026: Magnificent Maestros (solo Ultra o mejor, tipo Maximum Gold) y Glorious Victors (tipo Legendary Duelists).
  'MAMS', 'GLVI',
]);

const RARITIES = new Set([
  'Common',
  'Rare',
  'Super Rare',
  'Ultra Rare',
  'Secret Rare',
  'Quarter Century Secret Rare',
  'Starlight Rare',
  'Platinum Secret Rare',
  'Ghost Rare',
  "Collector's Rare",
  'Ultimate Rare',
  'Prismatic Ultimate Rare',
]);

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

async function main(): Promise<void> {
  const { results: groups } = await client.getJson<{ results: Group[] }>(`${API}/groups`);
  const today = new Date().toISOString().slice(0, 10);
  const sets = groups
    .filter((g) => (CORE_SETS.has(g.abbreviation) || SIDE_SETS.has(g.abbreviation)) && g.publishedOn.slice(0, 10) <= today)
    // Ediciones especiales y reimpresiones comparten abreviatura con la expansión original: fuera.
    .filter((g) => !/special edition|reprint/i.test(g.name))
    .filter((g) => !only || only.has(g.abbreviation))
    .sort((a, b) => a.publishedOn.localeCompare(b.publishedOn));
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const [i, g] of sets.entries()) {
    const { results } = await client.getJson<{ results: Product[] }>(`${API}/${g.groupId}/products`);
    const cards: Card[] = [];
    for (const p of results) {
      const ext = (n: string) => p.extendedData?.find((e) => e.name === n)?.value;
      const rarity = ext('Rarity');
      // Cualquier "Common" o "… Rare" (las colecciones especiales tienen Gold, Mosaic, Starfoil…); fuera cajas y sobres.
      if (!rarity || !(RARITIES.has(rarity) || /^(common|.*rare)$/i.test(rarity))) continue;
      cards.push({
        id: `ygo-${p.productId}`,
        expansionId: g.abbreviation,
        number: ext('Number') ?? String(p.productId),
        // La rareza ya va aparte: "(Quarter Century Secret Rare)" y similares fuera del nombre.
        name: p.name.replace(/\s*\([^)]*Rare[^)]*\)/gi, '').trim(),
        rarity,
        imageSmall: image(p.productId, '400w'),
        imageLarge: image(p.productId, 'in_1000x1000'),
        supertype: ext('Card Type') ?? 'Monster',
      });
    }
    cards.sort((a, b) => a.number.localeCompare(b.number) || a.rarity.length - b.rarity.length);
    writeFileSync(join(outDir, 'cards', `${g.abbreviation}.json`), JSON.stringify(cards));
    const cover =
      cards.find((c) => c.rarity === 'Starlight Rare') ??
      cards.find((c) => c.rarity === 'Quarter Century Secret Rare') ??
      cards.find((c) => c.rarity === 'Secret Rare');
    expansions.push({
      id: g.abbreviation,
      gameId: 'yugioh',
      name: g.name,
      series: SIDE_SETS.has(g.abbreviation) ? 'Colecciones especiales' : g.publishedOn.slice(0, 4),
      era: SIDE_SETS.has(g.abbreviation) ? 'SIDE' : 'CORE',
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
  // Con --only se añaden/actualizan esas y se conservan las demás (antes se quedaba solo con las de --only).
  const setsPath = join(outDir, 'sets.json');
  if (only && existsSync(setsPath)) {
    const fresh = new Set(expansions.map((e) => e.id));
    expansions.push(...(JSON.parse(readFileSync(setsPath, 'utf8')) as Expansion[]).filter((e) => !fresh.has(e.id)));
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(setsPath, JSON.stringify(expansions));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
