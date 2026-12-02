import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { SupabaseClientProvider } from '../../core/auth/supabase-client';
import { CatalogService } from '../../core/data/catalog.service';
import { SHOWCASE } from '../../core/data/showcase';
import { CollectionService } from '../../core/collection/collection.service';
import { GameId } from '../../core/models';
import { activeEvent, upcomingHitsHour } from '../../core/economy/events';
import { dailyExpansion, dailyGame, todayKey } from '../../core/economy/daily';
import { DAILY_PACK_LIMIT } from '../../core/economy/limits';
import { CardFanComponent, FanCard } from '../../shared/components/card-fan/card-fan.component';
import { TiltService } from '../../shared/services/tilt.service';
import { GameHeroComponent } from './game-hero.component';
import { showcaseFan } from './showcase';

@Component({
  selector: 'app-games-list-page',
  imports: [RouterLink, CardFanComponent, GameHeroComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games-list.page.html',
  styleUrl: './games-list.page.scss',
})
export class GamesListPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly tilt = inject(TiltService);
  private readonly doc = inject(DOCUMENT);

  private readonly auth = inject(AuthService);
  /** Evento de hoy (fin de semana de hits, miércoles flashback). */
  protected readonly event = activeEvent();
  protected readonly hitsSoon = upcomingHitsHour();
  protected readonly socialEnabled = inject(SupabaseClientProvider).enabled;

  /** Sobre del día: juego y expansión (los mismos para todos hoy) y si ya lo has abierto. */
  protected readonly daily = resource({
    params: () => this.collection.packsOpened(),
    loader: async () => {
      const gameId = dailyGame(this.catalog.games);
      const expansion = dailyExpansion(await this.catalog.expansions(gameId));
      const today = todayKey();
      const done = await this.collection.hasDaily(today).catch(() => false);
      return expansion ? { gameId, game: this.catalog.game(gameId)!, expansion, done } : null;
    },
  });
  /** Juegos activos; los "adminOnly" (en pruebas) solo para el admin. */
  protected readonly active = computed(() =>
    this.catalog.games.filter((g) => g.enabled && !g.auto && (!g.adminOnly || this.auth.isAdmin())),
  );
  /** Juegos de la ingesta automática: tarjetas compactas en "Más juegos". */
  protected readonly more = this.catalog.games.filter((g) => g.enabled && g.auto);
  protected readonly upcoming = this.catalog.games.filter((g) => !g.enabled);

  /** prefers-reduced-motion: sin rotación ni inclinación. */
  protected readonly still =
    this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  protected readonly packsOpened = this.collection.packsOpened;

  /**
   * Sobres que quedan hoy (límite diario). Al entrar en la portada se lee el contador (una vez al día; luego
   * CollectionService lo lleva en memoria y lo sube con cada sobre), así que al volver tras abrir ya sale bajado.
   * null = aún sin leer o sin poder leerlo: la barra no se enseña.
   */
  protected readonly packLimit = DAILY_PACK_LIMIT;
  protected readonly packsLeft = computed(() => {
    const n = this.collection.packsToday();
    return n === null ? null : Math.max(0, DAILY_PACK_LIMIT - n);
  });
  protected readonly packsLeftPct = computed(() => ((this.packsLeft() ?? 0) / DAILY_PACK_LIMIT) * 100);
  /** Miles con punto siempre (es-ES no agrupa los números de 4 cifras: "2340"). */
  protected fmt(n: number): string {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /** Histórico completo: da el último sobre y las mejores cartas de cada juego. */
  protected readonly openings = resource({
    params: () => this.collection.packsOpened(),
    loader: () => this.collection.getOpenings(),
  });

  protected readonly last = computed(() => (this.openings.hasValue() ? (this.openings.value()[0] ?? null) : null));

  /** % de la expansión del último sobre. */
  private readonly lastExpansion = resource({
    params: () => this.last() ?? undefined,
    loader: ({ params }) => this.catalog.expansion(params.gameId, params.expansionId),
  });

  protected readonly lastPct = computed(() => {
    const exp = this.lastExpansion.value();
    if (!exp?.totalCards) return null;
    const owned = this.collection.uniqueByExpansion().get(exp.id) ?? 0;
    return Math.floor((owned / exp.totalCards) * 100);
  });

  /** Mini abanico de "Próximamente" (solo si el juego ya tiene escaparate). */
  protected upcomingFan(gameId: GameId): FanCard[] | null {
    const trio = SHOWCASE[gameId]?.[0];
    return trio ? showcaseFan(trio, (r) => this.catalog.adapter(gameId).rarityTier(r)) : null;
  }

  constructor() {
    void this.collection.packsLeftToday();
    afterNextRender(() => {
      if (!this.still) this.enableGyro();
    });
  }

  /**
   * Giroscopio: en Android se activa sin preguntar; en iOS hace falta un gesto,
   * así que se pide en el primer toque de la página.
   */
  private enableGyro(): void {
    const ctor = this.doc.defaultView?.DeviceOrientationEvent as unknown as
      | { requestPermission?: () => Promise<string> }
      | undefined;
    if (!ctor) return;
    if (typeof ctor.requestPermission !== 'function') {
      void this.tilt.enable();
      return;
    }
    this.doc.addEventListener('pointerdown', () => void this.tilt.enable(), { once: true });
  }
}
