/**
 * Cartas que están en más de una expansión con el mismo id (reimpresiones de One Piece, jugadores de fútbol en dos
 * ligas…). La colección guarda cada carta una sola vez (con una expansión), así que para contar el progreso de cada
 * expansión hay que saber en qué otras está. Genera `src/app/core/collection/shared-card-ids.json`
 * ({ "juego|carta": ["exp1", "exp2"] }). Vuelve a lanzarlo tras cada ingesta: `npm run data:shared`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DATA = 'src/assets/data';
const OUT = 'src/app/core/collection/shared-card-ids.json';

const where = new Map<string, string[]>();
for (const game of readdirSync(DATA)) {
  const setsFile = join(DATA, game, 'sets.json');
  if (!existsSync(setsFile)) continue;
  const sets = JSON.parse(readFileSync(setsFile, 'utf8')) as { id: string }[];
  for (const s of sets) {
    const file = join(DATA, game, 'cards', `${s.id}.json`);
    if (!existsSync(file)) continue;
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { id: string }[] | { cards: { id: string }[] };
    const cards = Array.isArray(raw) ? raw : raw.cards;
    for (const c of cards) {
      const key = `${game}|${c.id}`;
      const list = where.get(key) ?? [];
      if (!list.includes(s.id)) list.push(s.id);
      where.set(key, list);
    }
  }
}
const shared = Object.fromEntries([...where].filter(([, v]) => v.length > 1).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(OUT, JSON.stringify(shared) + '\n');
console.log(`${Object.keys(shared).length} cartas en más de una expansión → ${OUT}`);
