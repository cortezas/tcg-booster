/**
 * Precios de mercado para los juegos de TCGCSV (catálogo público de TCGplayer): Yu-Gi-Oh!, Digimon, Gundam,
 * Star Wars: Unlimited, Riftbound, Dragon Ball Fusion World, Lorcana y los juegos automáticos ("Más juegos").
 *   npx tsx scripts/prices-tcgcsv.ts [--game=lorcana,gundam]
 * Escribe `src/assets/data/<juego>/prices/<expansión>.json` con el mismo formato que Pokémon/Magic (`t` normal,
 * `r` foil/holo), en EUROS aproximados: TCGplayer da dólares (market price) y se convierte con `USD_TO_EUR`.
 * El id de carta lleva el productId de TCGplayer (`lor-494102`) y la expansión es la abreviatura del grupo.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const USD_TO_EUR = 0.9;

const MAIN: Record<string, number> = {
  yugioh: 2,
  digimon: 63,
  gundam: 86,
  'star-wars-unlimited': 79,
  riftbound: 89,
  'dragon-ball-fw': 80,
  lorcana: 71,
};

/** Juegos automáticos: id y categoría sacados de scripts/ingest-auto.ts. */
function autoGames(): Record<string, number> {
  const text = readFileSync(join(process.cwd(), 'scripts/ingest-auto.ts'), 'utf8');
  const out: Record<string, number> = {};
  for (const m of text.matchAll(/id: '([\w-]+)'[^{}]*?category: (\d+)/g)) out[m[1]] = Number(m[2]);
  return out;
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args['game'] ? new Set(String(args['game']).split(',')) : null;

async function json<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return (await res.json()) as T;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error(`No responde: ${url}`);
}

interface Group {
  groupId: number;
  name: string;
  abbreviation: string;
}
interface Price {
  productId: number;
  marketPrice: number | null;
  midPrice: number | null;
  subTypeName: string;
}

const round = (n: number) => Math.round(n * USD_TO_EUR * 100) / 100;

async function main(): Promise<void> {
  const games = { ...MAIN, ...autoGames() };
  for (const [gameId, category] of Object.entries(games)) {
    if (only && !only.has(gameId)) continue;
    const dir = join(process.cwd(), 'src/assets/data', gameId);
    if (!existsSync(join(dir, 'sets.json'))) continue;
    const sets = JSON.parse(readFileSync(join(dir, 'sets.json'), 'utf8')) as { id: string; name: string }[];
    const { results: groups } = await json<{ results: Group[] }>(`https://tcgcsv.com/tcgplayer/${category}/groups`);
    const key = (s: string) => s.replace(/[^\w.-]/g, '-');
    let done = 0;
    for (const set of sets) {
      const group =
        groups.find((g) => key(g.abbreviation || '') === set.id || `g${g.groupId}` === set.id) ??
        groups.find((g) => g.name === set.name);
      const cardsFile = join(dir, 'cards', `${set.id}.json`);
      if (!group || !existsSync(cardsFile)) continue;
      const cards = JSON.parse(readFileSync(cardsFile, 'utf8')) as { id: string }[];
      const { results } = await json<{ results: Price[] }>(`https://tcgcsv.com/tcgplayer/${category}/${group.groupId}/prices`);
      const byProduct = new Map<number, { normal?: number; foil?: number }>();
      for (const p of results) {
        const value = p.marketPrice ?? p.midPrice;
        if (!value) continue;
        const e = byProduct.get(p.productId) ?? {};
        if (/^normal$/i.test(p.subTypeName) || /unlimited/i.test(p.subTypeName)) e.normal ??= value;
        else e.foil ??= value;
        byProduct.set(p.productId, e);
      }
      const prices: Record<string, { t: number; r?: number }> = {};
      for (const c of cards) {
        const productId = Number(c.id.split('-').pop());
        const p = byProduct.get(productId);
        if (!p) continue;
        const t = p.normal ?? p.foil;
        if (!t) continue;
        prices[c.id] = { t: round(t), ...(p.normal && p.foil ? { r: round(p.foil) } : {}) };
      }
      if (!Object.keys(prices).length) continue;
      mkdirSync(join(dir, 'prices'), { recursive: true });
      writeFileSync(join(dir, 'prices', `${set.id}.json`), JSON.stringify({ updated: new Date().toISOString(), prices }));
      done++;
    }
    console.log(`${gameId}: precios de ${done}/${sets.length} expansiones`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
