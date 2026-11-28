/**
 * ¿Cuántos sobres hacen falta para completar cada expansión?
 *
 *   npm run sim:completion                       # todas, 60 simulaciones cada una
 *   npm run sim:completion -- --trials=200 --only=base1,sv03.5
 *   npm run sim:completion -- --out=docs/completion-before.md
 *   npm run sim:completion -- --game=one-piece --out=docs/completion-one-piece.md
 *
 * Usa la misma lógica de apertura que la app (createPackOpener) con RNG con semilla,
 * así que el resultado es reproducible. Escribe una tabla Markdown (por era y por
 * expansión) en --out y un resumen por consola.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { onePieceRarityTier } from '../src/app/core/data/adapters/one-piece/one-piece-rarities';
import { pokemonRarityTier } from '../src/app/core/data/adapters/pokemon/pokemon-rarities';
import { Card, Expansion, PackConfigFile, RARITY_TIER_ORDER, RarityTier } from '../src/app/core/models';
import { CompletionReport, PacksStats, simulateCompletion } from '../src/app/core/pack/completion-sim';
import { resolvePackConfig } from '../src/app/core/pack/pack-config.resolver';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const trials = Number(args['trials'] ?? 60);
const cap = Number(args['cap'] ?? 30_000);
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;
const out = String(args['out'] ?? 'docs/completion-sim.md');

const root = process.cwd();
const game = String(args['game'] ?? 'pokemon');
const tierOf = game === 'one-piece' ? onePieceRarityTier : pokemonRarityTier;
const dataDir = join(root, 'src/assets/data', game);
const configs = JSON.parse(
  readFileSync(join(root, `src/app/core/pack/configs/${game}.pack-configs.json`), 'utf8'),
) as PackConfigFile;
const sets = (JSON.parse(readFileSync(join(dataDir, 'sets.json'), 'utf8')) as Expansion[]).filter(
  (s) => !only || only.has(s.id),
);

const TIER_ES: Record<RarityTier, string> = {
  common: 'Común',
  uncommon: 'P. común',
  rare: 'Rara',
  holo: 'Holo',
  ultra: 'Ultra',
  illustration: 'Ilustr.',
  special: 'Especial',
  hyper: 'Hiper',
};

interface Row {
  set: Expansion;
  report: CompletionReport;
}

const rows: Row[] = [];
const started = Date.now();
for (const set of sets) {
  const cards = JSON.parse(readFileSync(join(dataDir, 'cards', `${set.id}.json`), 'utf8')) as Card[];
  if (!cards.length) continue;
  const config = resolvePackConfig(configs, set);
  const report = simulateCompletion({ cards, config, rarityTier: tierOf, trials, cap, seed: set.id });
  rows.push({ set, report });
  process.stdout.write(`\r${rows.length}/${sets.length} ${set.id.padEnd(14)}`);
}
process.stdout.write(`\r${rows.length} expansiones en ${((Date.now() - started) / 1000).toFixed(0)} s\n`);

const fmt = (s: PacksStats | undefined): string => {
  if (!s) return '—';
  const v = (n: number) => (n >= cap ? `>${cap / 1000}k` : String(Math.round(n)));
  return `${v(s.p50)} / ${v(s.p90)}`;
};
const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

// ── Resumen por era: mediana entre expansiones de los p50 ──
const eras = [...new Set(rows.map((r) => r.set.era ?? '—'))];
const eraLines = eras.map((era) => {
  const rs = rows.filter((r) => (r.set.era ?? '—') === era);
  const m = (pick: (r: Row) => number | undefined) => {
    const vals = rs.map(pick).filter((v): v is number => v !== undefined);
    if (!vals.length) return '—';
    const v = median(vals);
    return v >= cap ? `>${cap / 1000}k` : String(Math.round(v));
  };
  const tierCols = RARITY_TIER_ORDER.map((t) => m((r) => r.report.byTier[t]?.p50));
  const dupes = Math.round(median(rs.map((r) => r.report.dupeRateAfterHalf)) * 100);
  return `| ${era} | ${rs.length} | ${m((r) => r.report.half.p50)} | ${m((r) => r.report.total.p50)} | ${tierCols.join(' | ')} | ${dupes} % |`;
});

const detail = rows.map(({ set, report }) => {
  const tierCols = RARITY_TIER_ORDER.map((t) => fmt(report.byTier[t]));
  const warn = report.unreachable ? ` ⚠ ${report.unreachable} inalcanzables` : '';
  return `| ${set.id} | ${set.name}${warn} | ${set.era ?? '—'} | ${report.cards} | ${fmt(report.half)} | ${fmt(report.total)} | ${tierCols.join(' | ')} | ${Math.round(report.dupeRateAfterHalf * 100)} % |`;
});

const tierHead = RARITY_TIER_ORDER.map((t) => TIER_ES[t]).join(' | ');
const tierSep = RARITY_TIER_ORDER.map(() => '---:').join(' | ');
const md = `# Sobres para completar cada expansión

Generado con \`npm run sim:completion\` (${trials} simulaciones por expansión, tope ${cap} sobres,
RNG con semilla). Una carta cuenta como conseguida en cualquier acabado.

## Por era (mediana entre expansiones del p50)

| Era | Exp. | Mitad | Completa | ${tierHead} | Repetidas tras la mitad |
| --- | ---: | ---: | ---: | ${tierSep} | ---: |
${eraLines.join('\n')}

## Por expansión (p50 / p90)

| Id | Expansión | Era | Cartas | Mitad | Completa | ${tierHead} | Repetidas tras la mitad |
| --- | --- | --- | ---: | ---: | ---: | ${tierSep} | ---: |
${detail.join('\n')}
`;

writeFileSync(join(root, out), md);
console.log(`\nPor era (mediana del p50):\n| Era | Exp. | Mitad | Completa | ${tierHead} | Rep. |`);
console.log(eraLines.join('\n'));
console.log(`\nDetalle en ${out}`);
