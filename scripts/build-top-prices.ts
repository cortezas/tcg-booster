/**
 * Las cartas más caras de cada juego (para el buscador: abanico y lista «Las más caras»), a partir de los
 * `prices/<expansión>.json` ya descargados. Sin red.
 *   npx tsx scripts/build-top-prices.ts [--game=pokemon,magic]
 * Escribe `src/assets/data/<juego>/prices/top.json` = `{ updated, top: [{ id, e, p }] }` (las 20 más caras por su
 * precio normal; `e` = expansión). Vuelve a lanzarlo después de `prices:pokemon`, `ingest-magic` o `prices-tcgcsv`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DATA = join(process.cwd(), 'src/assets/data');
const TOP = 20;
/** Fuera promos y premios de torneo: no salen en sobres y su precio es de coleccionista. */
const SKIP_SET = /promo/i;
const SKIP_CARD = /trophy|championship|grand prix|finals|1st place|top \d+|serialized|prerelease|judge/i;

const only = process.argv.find((a) => a.startsWith('--game='))?.slice(7).split(',');

interface PriceFile {
  prices: Record<string, { t?: number }>;
}

for (const game of readdirSync(DATA)) {
  if (only && !only.includes(game)) continue;
  const dir = join(DATA, game, 'prices');
  const setsFile = join(DATA, game, 'sets.json');
  if (!existsSync(dir) || !existsSync(setsFile)) continue;
  const sets = (JSON.parse(readFileSync(setsFile, 'utf8')) as { id: string; name: string }[]).filter((s) => !SKIP_SET.test(s.name));
  const rows: { id: string; e: string; p: number }[] = [];
  for (const set of sets) {
    const file = join(dir, `${set.id}.json`);
    const cardsFile = join(DATA, game, 'cards', `${set.id}.json`);
    if (!existsSync(file) || !existsSync(cardsFile)) continue;
    const prices = (JSON.parse(readFileSync(file, 'utf8')) as PriceFile).prices ?? {};
    // Solo cartas que están en el catálogo (los precios pueden traer alguna más).
    const cards = JSON.parse(readFileSync(cardsFile, 'utf8')) as { id: string; name: string; rarity: string }[];
    const ids = new Set(cards.filter((c) => c.rarity !== 'Promo' && !SKIP_CARD.test(c.name)).map((c) => c.id));
    for (const [id, price] of Object.entries(prices)) {
      if (ids.has(id) && typeof price.t === 'number' && price.t > 0) rows.push({ id, e: set.id, p: price.t });
    }
  }
  if (!rows.length) continue;
  rows.sort((a, b) => b.p - a.p);
  // Datos rotos (una «Normal» a 187.000 €): fuera lo que pase de 10 veces la décima.
  const tenth = rows[Math.min(9, rows.length - 1)].p;
  const top = rows
    .filter((r) => r.p <= tenth * 10)
    .slice(0, TOP).map((r) => ({ ...r, p: Math.round(r.p * 100) / 100 }));
  writeFileSync(join(dir, 'top.json'), JSON.stringify({ updated: new Date().toISOString(), top }));
  console.log(`${game}: ${top[0].id} ${top[0].p} €`);
}
