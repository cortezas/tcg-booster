import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { Expansion } from '../../src/app/core/models';
import type { IngestOptions, IngestSource } from './ingest-source';

/**
 * Ejecuta una ingesta reanudable:
 *  - Escribe cards/<setId>.json por expansión y anota el progreso en
 *    scripts/.cache/<gameId>-ingest.json. Si el proceso se corta, al relanzarlo
 *    se salta las expansiones ya completadas (salvo --force).
 *  - sets.json se reescribe tras cada expansión y solo incluye las que ya
 *    tienen su archivo de cartas, así la app nunca enlaza a datos que faltan.
 */
export async function runIngest(source: IngestSource, opts: IngestOptions): Promise<void> {
  const outDir = join('src', 'assets', 'data', source.gameId);
  const cardsDir = join(outDir, 'cards');
  const checkpointFile = join('scripts', '.cache', `${source.checkpointName ?? source.gameId}-ingest.json`);
  mkdirSync(cardsDir, { recursive: true });
  mkdirSync(dirname(checkpointFile), { recursive: true });

  const checkpoint: { done: Record<string, number> } = existsSync(checkpointFile)
    ? JSON.parse(readFileSync(checkpointFile, 'utf8'))
    : { done: {} };
  const saveCheckpoint = () => writeFileSync(checkpointFile, JSON.stringify(checkpoint, null, 2));

  console.log(`▶ Descargando expansiones de ${source.gameId}…`);
  const expansions = await source.fetchExpansions();
  console.log(`  ${expansions.length} expansiones encontradas`);

  const targets = opts.only.length
    ? expansions.filter((e) => opts.only.includes(e.id))
    : expansions;

  let i = 0;
  for (const expansion of targets) {
    i++;
    const file = join(cardsDir, `${expansion.id}.json`);
    const label = `[${i}/${targets.length}] ${expansion.id} — ${expansion.name}`;
    if (!opts.force && checkpoint.done[expansion.id] && existsSync(file)) {
      console.log(`  ✓ ${label} (ya descargada, se salta)`);
      continue;
    }
    const cards = await source.fetchCards(expansion);
    writeJson(file, cards);
    checkpoint.done[expansion.id] = Date.now();
    saveCheckpoint();
    writeSetsIndex(join(outDir, 'sets.json'), expansions, cardsDir);
    const note = source.lastFetchNote ? ` (${source.lastFetchNote})` : '';
    console.log(`  ↓ ${label}: ${cards.length} cartas${note}`);
  }

  const written = writeSetsIndex(join(outDir, 'sets.json'), expansions, cardsDir);
  console.log(`✔ Ingesta completada: ${written} expansiones en ${join(outDir, 'sets.json')}`);
}

/** Escribe sets.json con las expansiones que tienen cartas (ajustando totalCards). */
function writeSetsIndex(path: string, expansions: Expansion[], cardsDir: string): number {
  // Lo que se calcula al bajar las cartas (portada, total impreso) solo existe en las expansiones bajadas en ESTA
  // ingesta: con --only se perdía en las demás. Se conserva lo que ya había en sets.json.
  const previous = new Map<string, Expansion>(
    existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Expansion[]).map((e) => [e.id, e]) : [],
  );
  const available: Expansion[] = [];
  for (const e of expansions) {
    const file = join(cardsDir, `${e.id}.json`);
    if (!existsSync(file)) continue;
    const count = (JSON.parse(readFileSync(file, 'utf8')) as unknown[]).length;
    if (count > 0) available.push({ ...previous.get(e.id), ...e, totalCards: count });
  }
  writeFileSync(path, JSON.stringify(available, null, 2) + '\n');
  return available.length;
}

function writeJson(path: string, data: unknown): void {
  writeFileSync(path, JSON.stringify(data, null, 0) + '\n');
}
