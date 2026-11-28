/**
 * Descarga todas las expansiones y cartas de Pokémon y genera JSON normalizados
 * en src/assets/data/pokemon/.
 *
 * Fuente por defecto: TCGdex (gratis, sin key). pokemontcg.io está deprecada
 * (sin altas nuevas; las keys existentes funcionan hasta el 1-3-2027).
 *
 * Uso:
 *   npm run ingest:pokemon                          # todo, desde TCGdex (reanudable)
 *   npm run ingest:pokemon -- --only=base1,sv03.5   # solo algunas expansiones
 *   npm run ingest:pokemon -- --force               # vuelve a descargar todo
 *   npm run ingest:pokemon -- --source=pokemontcg   # fuente antigua (POKEMONTCG_API_KEY en .env)
 */
import 'dotenv/config';

import { runIngest } from './ingest/runner';
import type { IngestSource } from './ingest/ingest-source';
import { PokemonTcgIoSource } from './ingest/sources/pokemon-tcg-io.source';
import { TcgdexSource } from './ingest/sources/tcgdex.source';

const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith('--only='))?.slice('--only='.length) ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const force = args.includes('--force');

const sourceName = args.find((a) => a.startsWith('--source='))?.slice('--source='.length) ?? 'tcgdex';

let source: IngestSource;
if (sourceName === 'pokemontcg') {
  const apiKey = process.env['POKEMONTCG_API_KEY'] || undefined;
  if (!apiKey) console.log('ℹ Sin POKEMONTCG_API_KEY: se usará el rate limit lento (≈30 req/min).');
  source = new PokemonTcgIoSource(apiKey);
} else {
  console.log('ℹ Fuente: TCGdex (tcgdex.dev).');
  source = new TcgdexSource('en');
}

runIngest(source, { only, force }).catch((err: unknown) => {
  console.error('✖ Ingesta fallida:', err);
  console.error('  Vuelve a ejecutar el comando para reanudar desde donde se quedó.');
  process.exit(1);
});
