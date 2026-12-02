/**
 * Auditoría de rarezas y valor por expansión (economía del polvo).
 *
 *   npx tsx scripts/audit-economy.ts                 # todos los juegos → docs/economia/auditoria.json + .md
 *
 * Para cada expansión y rareza calcula, con los mismos pesos que la apertura (`slotProbabilities`, con
 * `TIER_RATE_SCALE`), cuántas copias salen por sobre y de ahí **cada cuántos sobres sale UNA carta concreta**
 * (`packsPerCard` = nº de cartas de esa rareza / copias por sobre). No cuenta eventos, hit garantizado ni sobre dios.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { AUTO_GAMES } from '../src/app/core/data/adapters/auto/auto-games.generated';
import { digimonRarityTier } from '../src/app/core/data/adapters/digimon/digimon-rarities';
import { dragonBallRarityTier } from '../src/app/core/data/adapters/dragon-ball-fw/dragon-ball-rarities';
import { FOOTBALL_RARITY_TIERS } from '../src/app/core/data/adapters/football/football-rarities';
import { GUNDAM_RARITY_TIERS } from '../src/app/core/data/adapters/gundam/gundam-rarities';
import { LOL_RARITY_TIERS } from '../src/app/core/data/adapters/lol/lol-rarities';
import { LORCANA_RARITY_TIERS } from '../src/app/core/data/adapters/lorcana/lorcana-rarities';
import { magicRarityTier } from '../src/app/core/data/adapters/magic/magic-rarities';
import { onePieceRarityTier } from '../src/app/core/data/adapters/one-piece/one-piece-rarities';
import { pokemonRarityTier } from '../src/app/core/data/adapters/pokemon/pokemon-rarities';
import { riftboundRarityTier } from '../src/app/core/data/adapters/riftbound/riftbound-rarities';
import { SWU_RARITY_TIERS } from '../src/app/core/data/adapters/star-wars-unlimited/star-wars-unlimited-rarities';
import { toppsNbaRarityTier } from '../src/app/core/data/adapters/topps-nba/topps-nba-rarities';
import { wweRarityTier } from '../src/app/core/data/adapters/wwe/wwe-rarities';
import { yugiohRarityTier } from '../src/app/core/data/adapters/yugioh/yugioh-rarities';
import { CRAFT_COST } from '../src/app/core/economy/dust';
import { Card, Expansion, PackConfigFile, RARITY_TIER_ORDER, RarityTier, tierScore } from '../src/app/core/models';
import { resolvePackConfig } from '../src/app/core/pack/pack-config.resolver';
import { slotProbabilities } from '../src/app/core/pack/pack-opener';

const root = process.cwd();
const fromMap = (m: Record<string, RarityTier>) => (r: string): RarityTier => m[r] ?? 'common';
const cfg = (g: string) => JSON.parse(readFileSync(join(root, `src/app/core/pack/configs/${g}.pack-configs.json`), 'utf8')) as PackConfigFile;

const GAMES: { id: string; tierOf: (r: string) => RarityTier; configs: PackConfigFile }[] = [
  { id: 'pokemon', tierOf: pokemonRarityTier, configs: cfg('pokemon') },
  { id: 'one-piece', tierOf: onePieceRarityTier, configs: cfg('one-piece') },
  { id: 'magic', tierOf: magicRarityTier, configs: cfg('magic') },
  { id: 'yugioh', tierOf: yugiohRarityTier, configs: cfg('yugioh') },
  { id: 'riftbound', tierOf: riftboundRarityTier, configs: cfg('riftbound') },
  { id: 'star-wars-unlimited', tierOf: fromMap(SWU_RARITY_TIERS), configs: cfg('star-wars-unlimited') },
  { id: 'lorcana', tierOf: fromMap(LORCANA_RARITY_TIERS), configs: cfg('lorcana') },
  { id: 'gundam', tierOf: fromMap(GUNDAM_RARITY_TIERS), configs: cfg('gundam') },
  { id: 'football', tierOf: fromMap(FOOTBALL_RARITY_TIERS), configs: cfg('football') },
  { id: 'nba', tierOf: fromMap(FOOTBALL_RARITY_TIERS), configs: cfg('nba') },
  { id: 'lol', tierOf: fromMap(LOL_RARITY_TIERS), configs: cfg('lol') },
  { id: 'topps-nba', tierOf: toppsNbaRarityTier, configs: cfg('topps-nba') },
  { id: 'digimon', tierOf: digimonRarityTier, configs: cfg('digimon') },
  { id: 'wwe', tierOf: wweRarityTier, configs: cfg('wwe') },
  { id: 'dragon-ball-fw', tierOf: dragonBallRarityTier, configs: cfg('dragon-ball-fw') },
  ...AUTO_GAMES.map((g) => ({ id: g.id, tierOf: fromMap(g.tiers), configs: g.packConfigs })),
];

export interface RarityRow {
  rarity: string;
  tier: RarityTier;
  cards: number;
  /** Copias de esa rareza por sobre (esperadas). */
  perPack: number;
  /** Cada cuántos sobres sale UNA carta concreta de esa rareza. */
  packsPerCard: number;
}
export interface ExpansionRow {
  game: string;
  id: string;
  name: string;
  releaseDate: string;
  totalCards: number;
  rarities: RarityRow[];
  /** Cuántas rarezas distintas caen en cada tier. */
  tiers: Partial<Record<RarityTier, number>>;
  /** Avisos: tiers con 3+ rarezas, falta de tiers altos… */
  flags: string[];
}

const out: ExpansionRow[] = [];
for (const g of GAMES) {
  const dir = join(root, 'src/assets/data', g.id);
  let sets: Expansion[];
  try {
    sets = JSON.parse(readFileSync(join(dir, 'sets.json'), 'utf8')) as Expansion[];
  } catch {
    continue;
  }
  for (const set of sets) {
    let cards: Card[];
    try {
      cards = JSON.parse(readFileSync(join(dir, 'cards', `${set.id}.json`), 'utf8')) as Card[];
    } catch {
      continue;
    }
    if (!cards.length) continue;
    const config = resolvePackConfig(g.configs, set);
    const n = new Map<string, number>();
    for (const c of cards) n.set(c.rarity, (n.get(c.rarity) ?? 0) + 1);
    const perPack = new Map<string, number>();
    for (const slot of config.slots) {
      for (const [r, q] of Object.entries(slotProbabilities(slot, cards, g.tierOf))) perPack.set(r, (perPack.get(r) ?? 0) + q * slot.count);
    }
    const rarities: RarityRow[] = [...n].map(([rarity, cards]) => {
      const pp = perPack.get(rarity) ?? 0;
      return { rarity, tier: g.tierOf(rarity), cards, perPack: pp, packsPerCard: pp > 0 ? cards / pp : Infinity };
    });
    rarities.sort((a, b) => tierScore(a.tier) - tierScore(b.tier) || a.packsPerCard - b.packsPerCard);
    const tiers: Partial<Record<RarityTier, number>> = {};
    for (const r of rarities) tiers[r.tier] = (tiers[r.tier] ?? 0) + 1;
    const flags: string[] = [];
    for (const t of RARITY_TIER_ORDER) if ((tiers[t] ?? 0) >= 3 && tierScore(t) >= tierScore('ultra')) flags.push(`${tiers[t]} rarezas en ${t}`);
    const top = rarities.filter((r) => Number.isFinite(r.packsPerCard));
    if (!top.some((r) => tierScore(r.tier) >= tierScore('special'))) flags.push('sin special/hyper');
    const unreachable = rarities.filter((r) => !Number.isFinite(r.packsPerCard)).map((r) => r.rarity);
    if (unreachable.length) flags.push(`no salen: ${unreachable.join(', ')}`);
    // Orden roto: un tier más alto que sale más fácil que uno más bajo.
    for (const a of top) for (const b of top) {
      if (tierScore(a.tier) > tierScore(b.tier) && a.packsPerCard * 2 < b.packsPerCard && tierScore(b.tier) >= tierScore('holo')) {
        flags.push(`${a.rarity} (${a.tier}) sale más que ${b.rarity} (${b.tier})`);
      }
    }
    out.push({ game: g.id, id: set.id, name: set.name, releaseDate: set.releaseDate, totalCards: cards.length, rarities, tiers, flags: [...new Set(flags)] });
  }
}

// ── Resumen por tier: dispersión del "cada cuántos sobres" frente al precio fijo de hoy ──
const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN;
};
const lines: string[] = [];
lines.push('# Auditoría de rarezas y valor (economía del polvo)', '');
lines.push(`Generado con \`npx tsx scripts/audit-economy.ts\`. ${out.length} expansiones de ${GAMES.length} juegos.`, '');
lines.push('«Sobres por carta» = cada cuántos sobres sale **una carta concreta** de ese tier (sin eventos ni hit garantizado).', '');
lines.push('| Tier | Precio hoy | Rarezas | p10 | Mediana | p90 | Máx |', '|---|---:|---:|---:|---:|---:|---:|');
for (const t of RARITY_TIER_ORDER) {
  const xs = out.flatMap((e) => e.rarities.filter((r) => r.tier === t && Number.isFinite(r.packsPerCard)).map((r) => r.packsPerCard));
  if (!xs.length) continue;
  const f = (x: number) => Math.round(x).toLocaleString('es-ES');
  lines.push(`| ${t} | ${CRAFT_COST[t].toLocaleString('es-ES')} | ${xs.length} | ${f(pct(xs, 0.1))} | ${f(pct(xs, 0.5))} | ${f(pct(xs, 0.9))} | ${f(Math.max(...xs))} |`);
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
