/**
 * Genera el valor en polvo de cada rareza de cada expansión (`expansionValues`):
 *
 *   npm run economy:values
 *
 * Escribe:
 * - `src/assets/data/card-values.json` (cliente): { [juego]: { [expansión]: { [rareza]: [fabricar, convertir] } } }.
 * - `src/assets/data/shop-prices.json` (cliente): { [juego]: { [expansión]: [hit, mega, gold, legend] } } (`shopPrices`).
 * - `supabase/card-values.sql` (servidor): vacía y rellena `public.card_values` y `public.shop_values`. Las tablas y
 *   las funciones que las leen están en las migraciones `*_card_values.sql` y `*_shop_by_expansion.sql`; este archivo
 *   se aplica después (y cada vez que se regenere) con
 *   `npx supabase db query --remote -f supabase/card-values.sql` (con permiso: es producción).
 *
 * Vuelve a ejecutarlo al ingerir expansiones o cambiar pesos/colores: cliente y servidor deben ir a la par.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { EXPANSION_PRICED, expansionValues, shopPrices } from '../src/app/core/economy/card-value';
import { allExpansions } from './economy-games';

const root = process.cwd();
const json: Record<string, Record<string, Record<string, [number, number]>>> = {};
const rows: string[] = [];
const shop: Record<string, Record<string, number[]>> = {};
const shopRows: string[] = [];
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

for (const { game, set, cards, config, tierOf } of allExpansions()) {
  const values = expansionValues(cards, config, tierOf);
  const exp: Record<string, [number, number]> = {};
  for (const v of values) {
    exp[v.rarity] = [v.craft, v.dust];
    rows.push(`(${q(game)},${q(set.id)},${q(v.rarity)},${v.craft},${v.dust})`);
  }
  (json[game] ??= {})[set.id] = exp;
  const prices = shopPrices(cards, config, tierOf);
  (shop[game] ??= {})[set.id] = EXPANSION_PRICED.map((k) => prices[k]);
  for (const k of EXPANSION_PRICED) shopRows.push(`(${q(game)},${q(set.id)},${q(k)},${prices[k]})`);
}

writeFileSync(join(root, 'src/assets/data/card-values.json'), JSON.stringify(json));
writeFileSync(join(root, 'src/assets/data/shop-prices.json'), JSON.stringify(shop));
const sql = [
  '-- GENERADO por scripts/card-values.ts (npm run economy:values): no editar a mano.',
  '-- Valor en polvo de cada rareza de cada expansión y precio de la tienda en cada una.',
  '-- Requiere las migraciones *_card_values.sql y *_shop_by_expansion.sql.',
  'begin;',
  'delete from public.card_values;',
  'delete from public.shop_values;',
];
for (let i = 0; i < rows.length; i += 1000) {
  sql.push(`insert into public.card_values (game_id, expansion_id, rarity, craft, dust) values\n${rows.slice(i, i + 1000).join(',\n')};`);
}
for (let i = 0; i < shopRows.length; i += 1000) {
  sql.push(`insert into public.shop_values (game_id, expansion_id, kind, price) values\n${shopRows.slice(i, i + 1000).join(',\n')};`);
}
sql.push('commit;', '');
writeFileSync(join(root, 'supabase/card-values.sql'), sql.join('\n'));
console.log(`${rows.length} rarezas de ${Object.values(json).reduce((s, g) => s + Object.keys(g).length, 0)} expansiones`);
