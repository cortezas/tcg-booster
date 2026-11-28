/**
 * Descarga las expansiones y cartas de One Piece Card Game (optcgapi.com) a
 * src/assets/data/one-piece/. Reanudable, como la de Pokémon.
 *
 *   npm run ingest:one-piece
 *   npm run ingest:one-piece -- --only=OP-01,OP-02
 *   npm run ingest:one-piece -- --force
 */
import { runIngest } from './ingest/runner';
import { OnePieceSource } from './ingest/sources/one-piece.source';

const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith('--only='))?.slice('--only='.length) ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

runIngest(new OnePieceSource(), { only, force: args.includes('--force') }).catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
