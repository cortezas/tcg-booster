/**
 * Genera el valor en polvo de cada rareza de cada expansión (`expansionValues`):
 *
 *   npm run economy:values
 *
 * Escribe:
 * - `src/assets/data/card-values.json` (cliente): { [juego]: { [expansión]: { [rareza]: [fabricar, convertir] } } }.
 * - `supabase/card-values.sql` (servidor): vacía y rellena `public.card_values`. La tabla y las funciones que la leen
 *   están en la migración `*_card_values.sql`; este archivo se aplica después (y cada vez que se regenere) con
 *   `npx supabase db query --remote -f supabase/card-values.sql` (con permiso: es producción).
 *
 * Vuelve a ejecutarlo al ingerir expansiones o cambiar pesos/colores: cliente y servidor deben ir a la par.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expansionValues } from '../src/app/core/economy/card-value';
import { allExpansions } from './economy-games';

const root = process.cwd();
const json: Record<string, Record<string, Record<string, [number, number]>>> = {};
const rows: string[] = [];
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

for (const { game, set, cards, config, tierOf } of allExpansions()) {
  const values = expansionValues(cards, config, tierOf);
  const exp: Record<string, [number, number]> = {};
  for (const v of values) {
    exp[v.rarity] = [v.craft, v.dust];
    rows.push(`(${q(game)},${q(set.id)},${q(v.rarity)},${v.craft},${v.dust})`);
  }
  (json[game] ??= {})[set.id] = exp;
}

writeFileSync(join(root, 'src/assets/data/card-values.json'), JSON.stringify(json));
const sql = [
  '-- GENERADO por scripts/card-values.ts (npm run economy:values): no editar a mano.',
  '-- Valor en polvo de cada rareza de cada expansión. Requiere la migración *_card_values.sql.',
  'begin;',
  'delete from public.card_values;',
];
for (let i = 0; i < rows.length; i += 1000) {
  sql.push(`insert into public.card_values (game_id, expansion_id, rarity, craft, dust) values\n${rows.slice(i, i + 1000).join(',\n')};`);
}
sql.push('commit;', '');
writeFileSync(join(root, 'supabase/card-values.sql'), sql.join('\n'));
console.log(`${rows.length} rarezas de ${Object.values(json).reduce((s, g) => s + Object.keys(g).length, 0)} expansiones`);
