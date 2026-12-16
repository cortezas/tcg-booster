import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { AutoGameAdapter } from './adapters/auto/auto-game';
import { AUTO_GAMES } from './adapters/auto/auto-games.generated';

import { Card, Expansion, Game, GameId } from '../models';
import { GameDataAdapter } from './game-data-adapter';
import { GAMES } from './games';
import { PokemonAdapter } from './adapters/pokemon/pokemon.adapter';
import { OnePieceAdapter } from './adapters/one-piece/one-piece.adapter';
import { StarWarsUnlimitedAdapter } from './adapters/star-wars-unlimited/star-wars-unlimited.adapter';
import { LorcanaAdapter } from './adapters/lorcana/lorcana.adapter';
import { GundamAdapter } from './adapters/gundam/gundam.adapter';
import { FootballAdapter } from './adapters/football/football.adapter';
import { NbaAdapter } from './adapters/nba/nba.adapter';
import { LolAdapter } from './adapters/lol/lol.adapter';
import { HearthstoneAdapter } from './adapters/hearthstone/hearthstone.adapter';
import { FortniteAdapter } from './adapters/fortnite/fortnite.adapter';
import { ValorantAdapter } from './adapters/valorant/valorant.adapter';
import { MarvelSnapAdapter } from './adapters/marvel-snap/marvel-snap.adapter';
import { RuneterraAdapter } from './adapters/runeterra/runeterra.adapter';
import { Cs2Adapter } from './adapters/cs2/cs2.adapter';
import { ToppsNbaAdapter } from './adapters/topps-nba/topps-nba.adapter';
import { RiftboundAdapter } from './adapters/riftbound/riftbound.adapter';
import { YugiohAdapter } from './adapters/yugioh/yugioh.adapter';
import { DigimonAdapter } from './adapters/digimon/digimon.adapter';
import { MagicAdapter } from './adapters/magic/magic.adapter';
import { WweAdapter } from './adapters/wwe/wwe.adapter';
import { DragonBallFwAdapter } from './adapters/dragon-ball-fw/dragon-ball-fw.adapter';
import { AnimeAdapter } from './adapters/anime/anime.adapter';
import { VinilosAdapter } from './adapters/vinilos/vinilos.adapter';
import { VideojuegosAdapter } from './adapters/videojuegos/videojuegos.adapter';
import { CineAdapter } from './adapters/cine/cine.adapter';
import { LegoAdapter } from './adapters/lego/lego.adapter';
import { ComicsAdapter } from './adapters/comics/comics.adapter';

/**
 * Punto de entrada único a los datos de catálogo (juegos, expansiones, cartas).
 * Elige el adaptador según el gameId y cachea las respuestas en memoria.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly adapters = new Map<GameId, GameDataAdapter>(
    [inject(PokemonAdapter), inject(OnePieceAdapter), inject(MagicAdapter), inject(YugiohAdapter), inject(RiftboundAdapter), inject(StarWarsUnlimitedAdapter), inject(LorcanaAdapter), inject(GundamAdapter), inject(FootballAdapter), inject(NbaAdapter), inject(LolAdapter), inject(ToppsNbaAdapter), inject(DigimonAdapter), inject(WweAdapter), inject(DragonBallFwAdapter), inject(ComicsAdapter), inject(AnimeAdapter), inject(Cs2Adapter), inject(VinilosAdapter), inject(VideojuegosAdapter), inject(LegoAdapter), inject(CineAdapter), inject(HearthstoneAdapter), inject(FortniteAdapter), inject(ValorantAdapter), inject(MarvelSnapAdapter), inject(RuneterraAdapter)].map(
      (a) => [a.gameId, a] as const,
    ),
  );

  constructor() {
    for (const def of AUTO_GAMES) this.adapters.set(def.id, new AutoGameAdapter(this.http, def));
  }

  private readonly expansionsCache = new Map<GameId, Promise<Expansion[]>>();
  private readonly cardsCache = new Map<string, Promise<Card[]>>();

  readonly games: readonly Game[] = GAMES;

  game(gameId: string): Game | undefined {
    return GAMES.find((g) => g.id === gameId);
  }

  adapter(gameId: GameId): GameDataAdapter {
    const adapter = this.adapters.get(gameId);
    if (!adapter) throw new Error(`No hay adaptador para el juego "${gameId}"`);
    return adapter;
  }

  expansions(gameId: GameId): Promise<Expansion[]> {
    let cached = this.expansionsCache.get(gameId);
    if (!cached) {
      cached = this.adapter(gameId).loadExpansions();
      cached.catch(() => this.expansionsCache.delete(gameId));
      this.expansionsCache.set(gameId, cached);
    }
    return cached;
  }

  async expansion(gameId: GameId, expansionId: string): Promise<Expansion | undefined> {
    return (await this.expansions(gameId)).find((e) => e.id === expansionId);
  }

  /** Olvida las cartas cacheadas de una expansión (p. ej. tras subir una imagen). */
  forget(gameId: GameId, expansionId: string): void {
    this.cardsCache.delete(`${gameId}/${expansionId}`);
  }

  cards(gameId: GameId, expansionId: string): Promise<Card[]> {
    const key = `${gameId}/${expansionId}`;
    let cached = this.cardsCache.get(key);
    if (!cached) {
      cached = this.adapter(gameId).loadCards(expansionId);
      cached.catch(() => this.cardsCache.delete(key));
      this.cardsCache.set(key, cached);
    }
    return cached;
  }
}
