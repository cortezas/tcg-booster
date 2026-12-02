/**
 * Auditoría de rarezas y valor por expansión (economía del polvo).
 *
 *   npx tsx scripts/audit-economy.ts                 # → docs/economia/auditoria.md (+ .json, no se sube)
 *
 * Para cada expansión y rareza: copias por sobre y cada cuántos sobres sale UNA carta concreta (`expansionValues`,
 * los mismos pesos que la apertura). Marca expansiones con colores amontonados, sin blanca/dorada u orden roto.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CRAFT_COST } from '../src/app/core/economy/dust';
import { RarityValue, expansionValues } from '../src/app/core/economy/card-value';
import { RARITY_TIER_ORDER, RarityTier, tierScore } from '../src/app/core/models';
import { GAMES, allExpansions } from './economy-games';

const root = process.cwd();

export interface ExpansionRow {
  game: string;
  id: string;
  name: string;
  releaseDate: string;
  totalCards: number;
  rarities: RarityValue[];
  tiers: Partial<Record<RarityTier, number>>;
  flags: string[];
}

const out: ExpansionRow[] = [];
for (const { game, set, cards, config, tierOf } of allExpansions()) {
  const rarities = expansionValues(cards, config, tierOf).sort((a, b) => tierScore(a.tier) - tierScore(b.tier) || a.packsPerCard - b.packsPerCard);
  const tiers: Partial<Record<RarityTier, number>> = {};
  for (const r of rarities) tiers[r.tier] = (tiers[r.tier] ?? 0) + 1;
  const flags: string[] = [];
  for (const t of RARITY_TIER_ORDER) if ((tiers[t] ?? 0) >= 3 && tierScore(t) >= tierScore('ultra')) flags.push(`${tiers[t]} rarezas en ${t}`);
  const top = rarities.filter((r) => Number.isFinite(r.packsPerCard));
  if (!top.some((r) => tierScore(r.tier) >= tierScore('special'))) flags.push('sin special/hyper');
  const unreachable = rarities.filter((r) => !Number.isFinite(r.packsPerCard)).map((r) => r.rarity);
  if (unreachable.length) flags.push(`no salen: ${unreachable.join(', ')}`);
  for (const a of top) for (const b of top) {
    if (tierScore(a.tier) > tierScore(b.tier) && a.packsPerCard * 2 < b.packsPerCard && tierScore(b.tier) >= tierScore('holo')) {
      flags.push(`${a.rarity} (${a.tier}) sale más que ${b.rarity} (${b.tier})`);
    }
  }
  out.push({ game, id: set.id, name: set.name, releaseDate: set.releaseDate, totalCards: cards.length, rarities, tiers, flags: [...new Set(flags)] });
}

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN;
};
const f = (x: number) => Math.round(x).toLocaleString('es-ES');
const lines: string[] = [];
lines.push('# Auditoría de rarezas y valor (economía del polvo)', '');
lines.push(`Generado con \`npx tsx scripts/audit-economy.ts\`. ${out.length} expansiones de ${GAMES.length} juegos.`, '');
lines.push('«Sobres por carta» = cada cuántos sobres sale **una carta concreta** de ese tier (sin eventos ni hit garantizado).', '');
lines.push('| Tier | Precio antes | Rarezas | p10 | Mediana | p90 | Máx | Fabricar ahora (p10 · mediana · p90) |', '|---|---:|---:|---:|---:|---:|---:|---|');
for (const t of RARITY_TIER_ORDER) {
  const rs = out.flatMap((e) => e.rarities.filter((r) => r.tier === t && Number.isFinite(r.packsPerCard)));
  if (!rs.length) continue;
  const xs = rs.map((r) => r.packsPerCard);
  const cs = rs.map((r) => r.craft);
  lines.push(`| ${t} | ${f(CRAFT_COST[t])} | ${xs.length} | ${f(pct(xs, 0.1))} | ${f(pct(xs, 0.5))} | ${f(pct(xs, 0.9))} | ${f(Math.max(...xs))} | ${f(pct(cs, 0.1))} · ${f(pct(cs, 0.5))} · ${f(pct(cs, 0.9))} |`);
}
const flagged = out.filter((e) => e.flags.length);
lines.push('', `## Expansiones con avisos (${flagged.length} de ${out.length})`, '');
const byGame = new Map<string, ExpansionRow[]>();
for (const e of flagged) byGame.set(e.game, [...(byGame.get(e.game) ?? []), e]);
for (const [game, list] of byGame) {
  lines.push(`### ${game} (${list.length})`, '');
  for (const e of list) lines.push(`- **${e.name}** (\`${e.id}\`): ${e.flags.join('; ')}`);
  lines.push('');
}
mkdirSync(join(root, 'docs/economia'), { recursive: true });
writeFileSync(join(root, 'docs/economia/auditoria.md'), lines.join('\n') + '\n');
writeFileSync(join(root, 'docs/economia/auditoria.json'), JSON.stringify(out, (_k, v) => (v === Infinity ? null : v)));
console.log(lines.slice(0, 16).join('\n'));
console.log(`\n${flagged.length} expansiones con avisos de ${out.length}`);
