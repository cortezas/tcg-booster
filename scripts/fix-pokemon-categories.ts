/**
 * Corrige `supertype` de las cartas de Pokémon ya descargadas sin volver a ingerir:
 * el ingest de TCGdex solo pedía el detalle de algunas cartas y al resto les ponía "Pokémon",
 * así que entrenadores y energías salían como Pokémon. TCGdex lista cada categoría entera
 * (/categories/Trainer, /categories/Energy): 2 peticiones para todo el catálogo.
 *   npx tsx scripts/fix-pokemon-categories.ts
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { fetchCategoryMap } from './ingest/sources/tcgdex.source';

const dir = join(process.cwd(), 'src/assets/data/pokemon/cards');

async function main(): Promise<void> {
  const categories = await fetchCategoryMap();
  let changed = 0;
  let files = 0;
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const path = join(dir, name);
    const cards = JSON.parse(readFileSync(path, 'utf8')) as { id: string; supertype: string }[];
    let dirty = false;
    for (const card of cards) {
      const next = categories.get(card.id) ?? normalizeCategory(card.supertype);
      if (next !== card.supertype) {
        card.supertype = next;
        changed++;
        dirty = true;
      }
    }
    if (dirty) {
      writeFileSync(path, JSON.stringify(cards, null, 2) + '\n');
      files++;
    }
  }
  console.log(`${changed} cartas corregidas en ${files} expansiones.`);
}

function normalizeCategory(value: string): string {
  return /^pok[eé]mon$/i.test(value) ? 'Pokémon' : value;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
