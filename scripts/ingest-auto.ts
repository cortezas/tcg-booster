/**
 * Ingesta AUTOMÁTICA de juegos de TCGCSV (https://tcgcsv.com, catálogo público de TCGplayer).
 * Para cada juego de `AUTO_GAMES`:
 *  - elige solas las expansiones principales (descarta promos, mazos, bundles…; como mucho las `MAX_SETS` más nuevas),
 *  - ordena las rarezas por palabras clave ("Secret", "Special Art"…) y, si no, por lo comunes que son,
 *  - genera los datos (`assets/data/<juego>/`) y un único archivo TS con niveles, sobres y escaparate:
 *    `src/app/core/data/adapters/auto/auto-games.generated.ts`.
 *   npx tsx scripts/ingest-auto.ts            (todos)
 *   npx tsx scripts/ingest-auto.ts --only=naruto,palworld
 * Juegos con reglas a mano (Star Wars, Lorcana, Gundam…) van en ingest-tcgcsv.ts, no aquí.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion, PackConfigFile, RarityTier } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

interface AutoGame {
  id: string;
  name: string;
  category: number;
  accent: string;
  /** Nivel fijo (0 = común … 7 = lo máximo) para rarezas que las reglas generales ordenan mal. */
  levels?: Record<string, number>;
  /** Rarezas que no van en sobres de expansión (mazos de inicio…). */
  skip?: RegExp;
  /** Mínimo de cartas por expansión (sin expansiones enanas; los juegos añadidos el 16-12-2026 usan 80). */
  minCards?: number;
  /** Fuera los productos sin foto en TCGplayer (`imageCount: 0`; si no, sale la imagen rota). Juegos del 16-12-2026. */
  requireImage?: boolean;
}

export const AUTO_GAMES: readonly AutoGame[] = [
  // Naruto Card Game (categoría 93): aún sin expansiones con cartas en el catálogo; volver a probar más adelante.
  { id: 'union-arena', name: 'Union Arena', category: 81, accent: '#d6336c' },
  {
    id: 'pokemon-japan',
    name: 'Pokémon (Japón)',
    category: 85,
    accent: '#ffcb05',
    levels: { 'Ultra Rare': 7, 'Mega Ultra Rare': 7, 'Black White Rare': 7, 'ACE Rare': 4, 'Mega Attack Rare': 4 },
  },
  { id: 'flesh-and-blood', name: 'Flesh and Blood', category: 62, accent: '#b3261e' },
  { id: 'final-fantasy', name: 'Final Fantasy TCG', category: 24, accent: '#4f7cc9', skip: /^starter$/i, levels: { Hero: 4, Legend: 6 } },
  {
    id: 'dragon-ball-masters',
    name: 'Dragon Ball Super: Masters',
    category: 27,
    accent: '#f59f00',
    skip: /^(starter rare|expansion rare)$/i,
    levels: {
      'Special Rare': 5,
      'Special Leader Rare': 5,
      'Concept Rare': 5,
      'Secret Rare': 6,
      'God Rare': 7,
      'Dragon Ball Rare': 7,
      'Son Gohan Rare': 7,
    },
  },
  { id: 'weiss-schwarz', name: 'Weiss Schwarz', category: 20, accent: '#9aa3b5' },
  { id: 'hololive', name: 'hololive Official Card Game', category: 87, accent: '#38bdf8' },
  { id: 'godzilla', name: 'Godzilla Card Game', category: 88, accent: '#3f9142' },
  { id: 'palworld', name: 'Palworld Card Game', category: 91, accent: '#2fb7c4' },
  { id: 'cyberpunk', name: 'Cyberpunk TCG', category: 92, accent: '#fcee0a' },
  { id: 'transformers', name: 'Transformers TCG', category: 57, accent: '#c0392b' },
  { id: 'bakugan', name: 'Bakugan TCG', category: 58, accent: '#e8590c' },
  {
    id: 'shadowverse-evolve',
    name: 'Shadowverse: Evolve',
    category: 73,
    accent: '#7950f2',
    levels: { Bronze: 0, Silver: 1, Gold: 2, Legendary: 4, 'Super Legendary': 5, Special: 5, 'Super Special': 6, Ultimate: 7, Anniversary: 7 },
  },
  { id: 'cookierun', name: 'CookieRun: Braverse', category: 90, accent: '#f0a04b' },
  { id: 'grand-archive', name: 'Grand Archive', category: 74, accent: '#5c7cfa' },
  { id: 'sorcery', name: 'Sorcery: Contested Realm', category: 77, accent: '#a07850', levels: { Ordinary: 0, Exceptional: 1, Elite: 3, Unique: 6 } },
  { id: 'force-of-will', name: 'Force of Will', category: 17, accent: '#2b8a3e' },
  { id: 'vanguard', name: 'Cardfight!! Vanguard', category: 16, accent: '#1c7ed6' },
  // Añadidos el 16-12-2026 (sin expansiones de menos de 80 cartas).
  { id: 'battle-spirits', name: 'Battle Spirits Saga', category: 72, accent: '#e8590c', minCards: 80, requireImage: true },
  { id: 'wixoss', name: 'WIXOSS', category: 67, accent: '#e64980', minCards: 80, requireImage: true },
  { id: 'elestrals', name: 'Elestrals', category: 83, accent: '#37b24d', minCards: 80, requireImage: true },
  { id: 'alpha-clash', name: 'Alpha Clash', category: 78, accent: '#7048e8', minCards: 80, requireImage: true },
  { id: 'rush-of-ikorr', name: 'Rush of Ikorr', category: 94, accent: '#c2255c', minCards: 80, requireImage: true },
  { id: 'universus', name: 'UniVersus', category: 25, accent: '#f59f00', minCards: 80, requireImage: true },
  { id: 'star-wars-destiny', name: 'Star Wars: Destiny', category: 26, accent: '#1971c2', minCards: 80, requireImage: true, skip: /^fixed$/i, levels: { Legendary: 4 } },
  { id: 'gate-ruler', name: 'Gate Ruler', category: 65, accent: '#0ca678', minCards: 80, requireImage: true, levels: { '1-Star': 0, '2-Star': 1, '3-Star': 2, '4-Star': 3, 'Uber Rare': 4, 'Superior Rare': 5, 'Legend Rare': 6 } },
  { id: 'buddyfight', name: 'Future Card Buddyfight', category: 19, accent: '#f76707', minCards: 80, requireImage: true },
  { id: 'wow-tcg', name: 'World of Warcraft TCG', category: 13, accent: '#d4a017', minCards: 80, requireImage: true, levels: { E: 4 } },
  { id: 'metazoo', name: 'MetaZoo', category: 66, accent: '#5c940d', minCards: 80, requireImage: true, levels: { Bronze: 0, Silver: 2, Gold: 4 } },
  { id: 'lightseekers', name: 'Lightseekers', category: 48, accent: '#3bc9db', minCards: 80, requireImage: true, skip: /^rarestarter$/i, levels: { RareToy: 4, Mythic: 6 } },
];

const MAX_SETS = 35;
const MIN_CARDS = 30;
const TIERS: readonly RarityTier[] = ['common', 'uncommon', 'rare', 'holo', 'ultra', 'illustration', 'special', 'hyper'];

/** Grupos que no son expansiones con sobres propios. */
const NOT_A_SET =
  /promo|starter|\bdeck\b|decks|bundle|\btin\b|\bkit\b|pre-?release|event|championship|token|playmat|sleeve|gift|box set|display|prize|judge|organized|tournament|demo|trial|bonus|exclusive|merch|celebration|collection box|proxy|blister|reprint|antiquity pack/i;
/** Rarezas que no van en sobres. */
const NOT_A_RARITY = /^(promo|token|none|code card|marker|tournament|special promo|p|pr|-)$/i;
/** Productos repetidos por ser solo la versión foil (el foil ya es la versión "inversa" de la app). */
const FOIL_DUPLICATE = /\((foil|rainbow foil|normal foil|regular foil|non-foil)\)/i;

/**
 * Nivel por palabras clave del nombre de la rareza (0 = común … 7 = lo máximo). null = sin pista.
 * Mira de lo más concreto a lo más general.
 */
export function keywordLevel(rarity: string): number | null {
  const r = rarity.toLowerCase();
  const rules: [RegExp, number][] = [
    [/hyper|gold|crown|signature|serial|ghost|starlight|manga|ultimate|treasure|secret special|\bur\b.*parallel|ssp|sec\+|p\+\+|\+\+/, 7],
    [/special art|special illustration|secret|sar\b|\bsec\b|legendary|fabled|enchanted|iconic|mythic|overnumbered|alternate art|parallel|\bsp\b|\+$/, 6],
    [/art rare|illustration|\bar\b|full art|extended|showcase|epic|marvel|majestic/, 5],
    [/ultra|double rare|\brr\b|\bur\b|super rare|\bsr\b/, 4],
    [/holo|foil|shiny|\brrr\b/, 3],
    [/uncommon|\bu\b|\buc\b/, 1],
    [/\brare\b|\br\b/, 2],
    [/common|\bc\b|basic/, 0],
  ];
  for (const [re, level] of rules) if (re.test(r)) return level;
  return null;
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;

const client = new RateLimitedClient({
  minIntervalMs: 150,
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
  imageCount?: number;
  extendedData?: { name: string; value: string }[];
}

interface GeneratedGame {
  id: string;
  name: string;
  accent: string;
  tiers: Record<string, RarityTier>;
  packConfigs: PackConfigFile;
  showcase: { id: string; name: string; rarity: string; imageSmall: string; imageLarge: string }[][];
}

const image = (id: number, size: '400w' | 'in_1000x1000') => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_${size}.jpg`;

async function ingest(game: AutoGame): Promise<GeneratedGame | null> {
  const api = `https://tcgcsv.com/tcgplayer/${game.category}`;
  const outDir = join(process.cwd(), 'src/assets/data', game.id);
  const { results: groups } = await client.getJson<{ results: Group[] }>(`${api}/groups`);
  const today = new Date().toISOString().slice(0, 10);
  const candidates = groups
    .filter((g) => !NOT_A_SET.test(g.name) && g.publishedOn.slice(0, 10) <= today)
    .sort((a, b) => b.publishedOn.localeCompare(a.publishedOn));

  const sets: { group: Group; cards: Card[]; id: string }[] = [];
  const usedIds = new Set<string>();
  for (const g of candidates) {
    if (sets.length >= MAX_SETS) break;
    const { results } = await client.getJson<{ results: Product[] }>(`${api}/${g.groupId}/products`);
    const cards: Card[] = [];
    // Id de expansión: abreviatura si la hay y no se repite; si no, el id del grupo.
    const setId = (g.abbreviation || `g${g.groupId}`).replace(/[^\w.-]/g, '-');
    const id = usedIds.has(setId) ? `${setId}-${g.groupId}` : setId;
    for (const p of results) {
      const ext = (n: string) => p.extendedData?.find((e) => e.name === n)?.value;
      const rarity = ext('Rarity')?.trim();
      if (!rarity || NOT_A_RARITY.test(rarity) || game.skip?.test(rarity) || FOIL_DUPLICATE.test(p.name)) continue;
      if (game.requireImage && p.imageCount === 0) continue;
      cards.push({
        id: `${game.id}-${p.productId}`,
        expansionId: id,
        number: ext('Number') ?? String(p.productId),
        name: p.name,
        rarity,
        imageSmall: image(p.productId, '400w'),
        imageLarge: image(p.productId, 'in_1000x1000'),
        supertype: ext('CardType') ?? ext('Card Type') ?? 'Card',
      });
    }
    if (cards.length < (game.minCards ?? MIN_CARDS)) continue;
    usedIds.add(id);
    cards.sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }));
    sets.push({ group: g, cards, id });
  }
  if (!sets.length) {
    console.log(`${game.id}: sin expansiones con cartas suficientes; se omite.`);
    return null;
  }

  // Niveles de rareza: palabras clave y, si no hay pista, por frecuencia (más cartas = más común).
  const counts = new Map<string, number>();
  for (const s of sets) for (const c of s.cards) counts.set(c.rarity, (counts.get(c.rarity) ?? 0) + 1);
  const byCount = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const score = new Map<string, number>();
  byCount.forEach(([r], i) => {
    const kw = game.levels?.[r] ?? keywordLevel(r);
    const freq = byCount.length > 1 ? (i / (byCount.length - 1)) * 7 : 0;
    score.set(r, kw ?? freq);
  });
  const ordered = [...counts.keys()].sort((a, b) => score.get(a)! - score.get(b)! || counts.get(b)! - counts.get(a)!);
  const tiers: Record<string, RarityTier> = {};
  for (const r of ordered) tiers[r] = TIERS[Math.max(0, Math.min(7, Math.round(score.get(r)!)))];

  // Sobre de 12: comunes, poco comunes, una rara y un hueco "lo que sea de rara para arriba" (más raro = menos peso).
  const low = ordered.filter((r) => tiers[r] === 'common');
  const mid = ordered.filter((r) => tiers[r] === 'uncommon');
  const high = ordered.filter((r) => !['common', 'uncommon'].includes(tiers[r]));
  const base = low.length ? low : ordered.slice(0, 1);
  const second = mid.length ? mid : base;
  const rareish = high.length ? high : second;
  const w = (list: string[]) => Object.fromEntries(list.map((r) => [r, counts.get(r)!]));
  const hit = Object.fromEntries(
    rareish.map((r) => [r, +(counts.get(r)! * Math.pow(0.32, TIERS.indexOf(tiers[r]) - 2)).toFixed(3)]),
  );
  const firstRare = rareish.filter((r) => tiers[r] === tiers[rareish[0]]);
  const packConfigs: PackConfigFile = {
    gameId: game.id,
    godPack: {
      chance: 0.0005,
      weights: Object.fromEntries(rareish.filter((r) => TIERS.indexOf(tiers[r]) >= 3).map((r) => [r, 1])),
      fallback: rareish.slice(-2),
    },
    default: {
      id: `${game.id}-booster`,
      name: 'Sobre (12 cartas)',
      slots: [
        { label: 'Comunes', count: 7, weights: w(base), fallback: second },
        { label: 'Poco comunes', count: 3, weights: w(second), fallback: base },
        { label: 'Rara', count: 1, weights: w(firstRare), fallback: second },
        { label: 'Rara o mejor (automático)', count: 1, weights: hit, fallback: firstRare },
      ],
    },
    eras: {},
  };

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const s of sets) {
    writeFileSync(join(outDir, 'cards', `${s.id}.json`), JSON.stringify(s.cards));
    const best = [...s.cards].sort((a, b) => TIERS.indexOf(tiers[b.rarity]) - TIERS.indexOf(tiers[a.rarity]))[0];
    expansions.push({
      id: s.id,
      gameId: game.id as Expansion['gameId'],
      name: s.group.name.replace(/^[A-Za-z0-9-]+:\s+/, ''),
      series: s.group.publishedOn.slice(0, 4),
      era: 'AUTO',
      releaseDate: s.group.publishedOn.slice(0, 10),
      logoUrl: '',
      symbolUrl: '',
      ...(best ? { coverUrl: best.imageSmall } : {}),
      totalCards: s.cards.length,
    });
  }
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));

  // Escaparate: las 6 mejores cartas de las expansiones más nuevas, en dos tríos.
  const top = sets
    .flatMap((s) => s.cards)
    .sort((a, b) => TIERS.indexOf(tiers[b.rarity]) - TIERS.indexOf(tiers[a.rarity]))
    .filter((c, i, all) => all.findIndex((x) => x.name === c.name) === i)
    .slice(0, 6)
    .map((c) => ({ id: c.id, name: c.name, rarity: c.rarity, imageSmall: c.imageSmall, imageLarge: c.imageLarge }));
  const showcase = top.length >= 6 ? [top.slice(0, 3), top.slice(3, 6)] : top.length >= 3 ? [top.slice(0, 3)] : [];

  const total = sets.reduce((n, s) => n + s.cards.length, 0);
  console.log(
    `${game.id}: ${sets.length} expansiones, ${total} cartas. Rarezas: ` +
      ordered.map((r) => `${r}→${tiers[r]}(${counts.get(r)})`).join(', '),
  );
  return { id: game.id, name: game.name, accent: game.accent, tiers, packConfigs, showcase };
}

async function main(): Promise<void> {
  const outTs = join(process.cwd(), 'src/app/core/data/adapters/auto/auto-games.generated.ts');
  // Los juegos que no se vuelven a descargar conservan lo generado antes.
  const previous: GeneratedGame[] = existsSync(outTs)
    ? JSON.parse(readFileSync(outTs, 'utf8').split('/*JSON*/')[1] ?? '[]')
    : [];
  const result = new Map(previous.map((g) => [g.id, g]));
  for (const game of AUTO_GAMES) {
    if (only && !only.has(game.id)) continue;
    try {
      const g = await ingest(game);
      if (g) result.set(g.id, g);
      else result.delete(game.id);
    } catch (err) {
      console.warn(`⚠ ${game.id}: ${(err as Error).message}`);
    }
  }
  const list = AUTO_GAMES.map((g) => result.get(g.id)).filter((g): g is GeneratedGame => !!g);
  mkdirSync(join(process.cwd(), 'src/app/core/data/adapters/auto'), { recursive: true });
  writeFileSync(
    outTs,
    `// GENERADO por scripts/ingest-auto.ts: no editar a mano.\n` +
      `import type { AutoGameDef } from './auto-game';\n\n` +
      `export type AutoGameId = ${list.map((g) => `'${g.id}'`).join(' | ') || 'never'};\n\n` +
      `export const AUTO_GAMES: readonly AutoGameDef[] = /*JSON*/${JSON.stringify(list)}/*JSON*/ as unknown as readonly AutoGameDef[];\n`,
  );
  console.log(`Generado ${outTs} con ${list.length} juegos.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
