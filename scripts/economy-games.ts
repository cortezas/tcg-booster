/** Registro de juegos para los scripts de economía: datos, pesos y rareza → tier (lo mismo que los adaptadores). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AUTO_GAMES } from '../src/app/core/data/adapters/auto/auto-games.generated';
import { autoRarityTier } from '../src/app/core/data/adapters/auto/auto-tier-overrides';
import { digimonRarityTier } from '../src/app/core/data/adapters/digimon/digimon-rarities';
import { dragonBallRarityTier } from '../src/app/core/data/adapters/dragon-ball-fw/dragon-ball-rarities';
import { FOOTBALL_RARITY_TIERS } from '../src/app/core/data/adapters/football/football-rarities';
import { GUNDAM_RARITY_TIERS } from '../src/app/core/data/adapters/gundam/gundam-rarities';
import { ANIME_RARITY_TIERS } from '../src/app/core/data/adapters/anime/anime-rarities';
import { VINILOS_RARITY_TIERS } from '../src/app/core/data/adapters/vinilos/vinilos-rarities';
import { VIDEOJUEGOS_RARITY_TIERS } from '../src/app/core/data/adapters/videojuegos/videojuegos-rarities';
import { CINE_RARITY_TIERS } from '../src/app/core/data/adapters/cine/cine-rarities';
import { LEGO_RARITY_TIERS } from '../src/app/core/data/adapters/lego/lego-rarities';
import { COMICS_RARITY_TIERS } from '../src/app/core/data/adapters/comics/comics-rarities';
import { HEARTHSTONE_RARITY_TIERS } from '../src/app/core/data/adapters/hearthstone/hearthstone-rarities';
import { FORTNITE_RARITY_TIERS } from '../src/app/core/data/adapters/fortnite/fortnite-rarities';
import { VALORANT_RARITY_TIERS } from '../src/app/core/data/adapters/valorant/valorant-rarities';
import { MARVEL_SNAP_RARITY_TIERS } from '../src/app/core/data/adapters/marvel-snap/marvel-snap-rarities';
import { RUNETERRA_RARITY_TIERS } from '../src/app/core/data/adapters/runeterra/runeterra-rarities';
import { LOL_RARITY_TIERS } from '../src/app/core/data/adapters/lol/lol-rarities';
import { CS2_RARITY_TIERS } from '../src/app/core/data/adapters/cs2/cs2-rarities';
import { LORCANA_RARITY_TIERS } from '../src/app/core/data/adapters/lorcana/lorcana-rarities';
import { magicRarityTier } from '../src/app/core/data/adapters/magic/magic-rarities';
import { onePieceRarityTier } from '../src/app/core/data/adapters/one-piece/one-piece-rarities';
import { pokemonRarityTier } from '../src/app/core/data/adapters/pokemon/pokemon-rarities';
import { riftboundRarityTier } from '../src/app/core/data/adapters/riftbound/riftbound-rarities';
import { SWU_RARITY_TIERS } from '../src/app/core/data/adapters/star-wars-unlimited/star-wars-unlimited-rarities';
import { toppsNbaRarityTier } from '../src/app/core/data/adapters/topps-nba/topps-nba-rarities';
import { wweRarityTier } from '../src/app/core/data/adapters/wwe/wwe-rarities';
import { yugiohRarityTier } from '../src/app/core/data/adapters/yugioh/yugioh-rarities';
import { Card, Expansion, PackConfig, PackConfigFile, RarityTier } from '../src/app/core/models';
import { resolvePackConfig } from '../src/app/core/pack/pack-config.resolver';

const root = process.cwd();
const fromMap = (m: Record<string, RarityTier>) => (r: string): RarityTier => m[r] ?? 'common';
const cfg = (g: string) => JSON.parse(readFileSync(join(root, `src/app/core/pack/configs/${g}.pack-configs.json`), 'utf8')) as PackConfigFile;

export const GAMES: { id: string; tierOf: (r: string) => RarityTier; configs: PackConfigFile }[] = [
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
  { id: 'comics', tierOf: fromMap(COMICS_RARITY_TIERS), configs: cfg('comics') },
  { id: 'anime', tierOf: fromMap(ANIME_RARITY_TIERS), configs: cfg('anime') },
  { id: 'vinilos', tierOf: fromMap(VINILOS_RARITY_TIERS), configs: cfg('vinilos') },
  { id: 'videojuegos', tierOf: fromMap(VIDEOJUEGOS_RARITY_TIERS), configs: cfg('videojuegos') },
  { id: 'lego', tierOf: fromMap(LEGO_RARITY_TIERS), configs: cfg('lego') },
  { id: 'cine', tierOf: fromMap(CINE_RARITY_TIERS), configs: cfg('cine') },
  { id: 'cs2', tierOf: fromMap(CS2_RARITY_TIERS), configs: cfg('cs2') },
  { id: 'hearthstone', tierOf: fromMap(HEARTHSTONE_RARITY_TIERS), configs: cfg('hearthstone') },
  { id: 'fortnite', tierOf: fromMap(FORTNITE_RARITY_TIERS), configs: cfg('fortnite') },
  { id: 'valorant', tierOf: fromMap(VALORANT_RARITY_TIERS), configs: cfg('valorant') },
  { id: 'marvel-snap', tierOf: fromMap(MARVEL_SNAP_RARITY_TIERS), configs: cfg('marvel-snap') },
  { id: 'runeterra', tierOf: fromMap(RUNETERRA_RARITY_TIERS), configs: cfg('runeterra') },
  ...AUTO_GAMES.map((g) => ({ id: g.id, tierOf: (r: string) => autoRarityTier(g.id, g.tiers, r), configs: g.packConfigs })),
];


/** Recorre todas las expansiones con cartas: juego, expansión, cartas, pesos y tier. */
export function* allExpansions(): Generator<{ game: string; set: Expansion; cards: Card[]; config: PackConfig; tierOf: (r: string) => RarityTier }> {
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
      if (cards.length) yield { game: g.id, set, cards, config: resolvePackConfig(g.configs, set), tierOf: g.tierOf };
    }
  }
}
