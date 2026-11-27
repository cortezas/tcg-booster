/**
 * Descarga todas las expansiones y cartas de Pokémon desde pokemontcg.io (v2)
 * y genera JSON normalizados en src/assets/data/pokemon/.
 *
 * Uso:
 *   npm run ingest:pokemon                       # todo (reanudable)
 *   npm run ingest:pokemon -- --only=sv1,sv3pt5  # solo algunas expansiones
 *   npm run ingest:pokemon -- --force            # vuelve a descargar todo
 *
 * API key opcional: POKEMONTCG_API_KEY en .env (ver .env.example).
 */
import 'dotenv/config';

import { runIngest } from './ingest/runner';
import { PokemonTcgIoSource } from './ingest/sources/pokemon-tcg-io.source';

const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith('--only='))?.slice('--only='.length) ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const force = args.includes('--force');

const apiKey = process.env['POKEMONTCG_API_KEY'] || undefined;
if (!apiKey) {
  console.log('ℹ Sin POKEMONTCG_API_KEY: se usará el rate limit lento (≈30 req/min).');
}

runIngest(new PokemonTcgIoSource(apiKey), { only, force }).catch((err: unknown) => {
  console.error('✖ Ingesta fallida:', err);
  console.error('  Vuelve a ejecutar el comando para reanudar desde donde se quedó.');
  process.exit(1);
});
