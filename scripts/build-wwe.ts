/**
 * Genera los datos de WWE: Chrome 2026 desde la lista copiada a mano (scripts/data/wwe-2026-chrome.ts) y el resto
 * desde las listas públicas de `scripts/data/wwe-checklists.json` (definidas en `scripts/data/wwe-sets.ts`).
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
import { WWE_SETS } from './data/wwe-sets';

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
const BRAND: Record<string, string> = { Smackdown: 'SmackDown', Smckdown: 'SmackDown', RAW: 'Raw', Legend: 'Legend' };

/** Marca de las listas públicas: «NXT RC» → NXT, sin marca → WWE. */
function brandOf(tag: string): string {
  const t = tag.replace(/\s+RC$/, '').trim();
  return BRAND[t] ?? (t || 'WWE');
}

const csFile = join(process.cwd(), 'scripts/data/wwe-cardsight.json');
const cardsightAll: Record<string, Record<string, string>> = existsSync(csFile) ? JSON.parse(readFileSync(csFile, 'utf8')) : {};
const cardsight: Record<string, string> = cardsightAll[EXPANSION_ID] ?? {};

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
  // Portada: imagen de CardSight de la 1 (la app la resuelve como las cartas).
  coverUrl: cards.find((c) => c.number === '1')?.imageSmall || undefined,
};

mkdirSync(join(outDir, 'cards'), { recursive: true });
writeFileSync(join(outDir, 'cards', `${EXPANSION_ID}.json`), JSON.stringify(cards));
const count = (r: string) => cards.filter((c) => c.rarity === r).length;
console.log(
  `${EXPANSION_ID}: ${cards.length} cartas: ${count('Base')} base, ${count('Legend')} leyendas, ` +
    `${count('Iconic Imprints')} Iconic Imprints, ${count('Alternate Persona')} Alternate Persona; ` +
    `${cards.filter((c) => c.imageSmall).length} con imagen de CardSight.`,
);

// Resto de expansiones (listas públicas).
const checklists = JSON.parse(readFileSync(join(process.cwd(), 'scripts/data/wwe-checklists.json'), 'utf8')) as Record<
  string,
  Record<string, [string, string, string][]>
>;
const expansions: Expansion[] = [expansion];
for (const set of WWE_SETS) {
  const cs = cardsightAll[set.id] ?? {};
  const list: Card[] = [];
  for (const sec of set.sections) {
    for (const [n, name, tag] of checklists[set.id][sec.checklist]) {
      const number = sec.prefix ? `${sec.prefix}-${n}` : n;
      const brand = brandOf(tag);
      const rarity = sec.rarity === 'base' ? (brand === 'Legend' ? 'Legend' : 'Base') : sec.rarity;
      const img = cs[number] ? `cs:${cs[number]}` : '';
      list.push({
        id: `wwe-${set.id}-${number}`,
        expansionId: set.id,
        number,
        name,
        rarity,
        imageSmall: img,
        imageLarge: img,
        supertype: brand,
      });
    }
  }
  if (new Set(list.map((c) => c.id)).size !== list.length) throw new Error(`${set.id}: números repetidos`);
  writeFileSync(join(outDir, 'cards', `${set.id}.json`), JSON.stringify(list));
  const base = list.filter((c) => c.rarity === 'Base' || c.rarity === 'Legend').length;
  expansions.push({
    id: set.id,
    gameId: 'wwe',
    name: set.name,
    series: set.series,
    era: 'CHROME',
    releaseDate: set.releaseDate,
    logoUrl: '',
    symbolUrl: '',
    totalCards: list.length,
    printedTotal: base || list.length,
    coverUrl: (set.cover ? list.find((c) => c.number === set.cover) : list.find((c) => c.imageSmall))?.imageSmall || undefined,
  });
  console.log(`${set.id}: ${list.length} cartas (${base} base); ${list.filter((c) => c.imageSmall).length} con imagen de CardSight.`);
}
expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
