/**
 * Genera los datos de WWE a partir de la lista copiada a mano (scripts/data/wwe-2026-chrome.ts).
 *   npx tsx scripts/build-wwe.ts
 * Imagen: si la carta tiene id de CardSight AI (scripts/data/wwe-cardsight.json, de `scripts/cardsight-wwe.ts`),
 * imageSmall = "cs:<id>" y la app la pide a la Edge Function `cardsight-image`; si no, sale vacía y la app dibuja un
 * diseño propio. La foto que suba el admin (Storage privado) manda sobre las dos.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import {
  ALTERNATE_PERSONA,
  BASE,
  ICONIC_IMPRINTS_EXTRA,
  ICONIC_IMPRINTS_FROM_BASE,
} from './data/wwe-2026-chrome';

const EXPANSION_ID = 'chrome-2026';
const outDir = join(process.cwd(), 'src/assets/data/wwe');

interface Row {
  number: number;
  name: string;
  brand: string;
}

function parse(text: string): Row[] {
  return text
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(\d+)\s+(.+?)\s+–\s+(\w+)$/);
      if (!m) throw new Error(`Línea no válida: ${s}`);
      return { number: Number(m[1]), name: m[2], brand: BRAND[m[3]] ?? m[3] };
    });
}

/** Marca tal cual en la carta (Smackdown → SmackDown, como la escribe la WWE). */
const BRAND: Record<string, string> = { Smackdown: 'SmackDown', Legend: 'Legend' };

const csFile = join(process.cwd(), 'scripts/data/wwe-cardsight.json');
const cardsight: Record<string, string> =
  (existsSync(csFile) ? (JSON.parse(readFileSync(csFile, 'utf8')) as Record<string, Record<string, string>>) : {})[EXPANSION_ID] ?? {};

function card(row: Row, rarity: string): Card {
  const cs = cardsight[String(row.number)] ? `cs:${cardsight[String(row.number)]}` : '';
  return {
    id: `wwe-${EXPANSION_ID}-${row.number}`,
    expansionId: EXPANSION_ID,
    number: String(row.number),
    name: row.name,
    rarity,
    imageSmall: cs,
    imageLarge: cs,
    supertype: row.brand,
  };
}

const base = parse(BASE);
const byNumber = new Map(base.map((r) => [r.number, r]));
const cards: Card[] = base.map((r) => card(r, r.brand === 'Legend' ? 'Legend' : 'Base'));
for (const r of parse(ALTERNATE_PERSONA)) cards.push(card(r, 'Alternate Persona'));
const { first, last, baseOffset } = ICONIC_IMPRINTS_FROM_BASE;
for (let n = first; n <= last; n++) {
  const src = byNumber.get(n - baseOffset);
  if (!src) throw new Error(`Falta la base ${n - baseOffset} para Iconic Imprints ${n}`);
  cards.push(card({ ...src, number: n }, 'Iconic Imprints'));
}
for (const r of parse(ICONIC_IMPRINTS_EXTRA)) cards.push(card(r, 'Iconic Imprints'));
cards.sort((a, b) => Number(a.number) - Number(b.number));

const ids = new Set(cards.map((c) => c.id));
if (ids.size !== cards.length) throw new Error('Ids repetidos');

const expansion: Expansion = {
  id: EXPANSION_ID,
  gameId: 'wwe',
  name: 'Chrome 2026',
  series: 'Topps Chrome',
  era: 'CHROME',
  releaseDate: '2026-04-10',
  logoUrl: '',
  symbolUrl: '',
  totalCards: cards.length,
  printedTotal: 200,
};

mkdirSync(join(outDir, 'cards'), { recursive: true });
writeFileSync(join(outDir, 'sets.json'), JSON.stringify([expansion]));
writeFileSync(join(outDir, 'cards', `${EXPANSION_ID}.json`), JSON.stringify(cards));
const count = (r: string) => cards.filter((c) => c.rarity === r).length;
console.log(
  `${cards.length} cartas: ${count('Base')} base, ${count('Legend')} leyendas, ` +
    `${count('Iconic Imprints')} Iconic Imprints, ${count('Alternate Persona')} Alternate Persona; ` +
    `${cards.filter((c) => c.imageSmall).length} con imagen de CardSight.`,
);
