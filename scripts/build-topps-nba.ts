/**
 * Topps Chrome Basketball 2025-26 (solo admin, en pruebas): genera los datos a partir del listado público de la
 * colección (`scripts/data/topps-chrome-nba-2025-26.json`: número, jugador, rookie, equipo y serie).
 *   npx tsx scripts/build-topps-nba.ts
 * Sin imágenes: la app dibuja un diseño propio y el admin puede subir la foto de cada carta (Storage privado,
 * como la WWE). Nunca subir imágenes de cartas al repo (es público).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

interface Row {
  section: string;
  code: string;
  name: string;
  rc: boolean;
  team: string;
}

const EXPANSION_ID = 'chrome-2025-26';
const outDir = join(process.cwd(), 'src/assets/data/topps-nba');
const rows = JSON.parse(readFileSync(join(process.cwd(), 'scripts/data/topps-chrome-nba-2025-26.json'), 'utf8')) as Row[];

/** Series más difíciles (casi una por caja o menos): "Case Hit". */
const CASE_HITS = new Set(['Advisory', 'Helix', 'Infinite Sapphire', 'Sapphire Selections', 'Ultra Violet', 'Voices', "X's and Whoa's!", 'Glass Canvas']);

function rarityOf(r: Row): string {
  if (r.section === 'Base Cards') return r.rc ? 'Rookie' : 'Base';
  if (r.section === 'Base Card Variations') return 'Variation';
  if (r.section === 'Chromographs Rookie') return 'Autograph';
  return CASE_HITS.has(r.section) ? 'Case Hit' : 'Insert';
}

const cards: Card[] = rows.map((r) => {
  // Las variaciones repiten el número de la base: llevan prefijo propio.
  const number = r.section === 'Base Card Variations' ? `V-${r.code}` : r.code;
  return {
    id: `tnba-2526-${number}`,
    expansionId: EXPANSION_ID,
    number,
    name: r.name,
    rarity: rarityOf(r),
    imageSmall: '',
    imageLarge: '',
    supertype: r.team,
    typeLine: r.section === 'Base Cards' || r.section === 'Base Card Variations' ? r.team : `${r.section} · ${r.team}`,
  };
});

const expansion: Expansion = {
  id: EXPANSION_ID,
  gameId: 'topps-nba',
  name: 'Topps Chrome 2025-26',
  series: 'Topps Chrome',
  era: 'CHROME',
  releaseDate: '2025-12-18',
  logoUrl: '',
  symbolUrl: '',
  totalCards: cards.length,
};

mkdirSync(join(outDir, 'cards'), { recursive: true });
writeFileSync(join(outDir, 'sets.json'), JSON.stringify([expansion]));
writeFileSync(join(outDir, 'cards', `${EXPANSION_ID}.json`), JSON.stringify(cards));
const count: Record<string, number> = {};
for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
console.log(`${cards.length} cartas`, count);
