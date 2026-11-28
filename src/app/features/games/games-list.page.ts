import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { SHOWCASE } from '../../core/data/showcase';
import { CollectionService } from '../../core/collection/collection.service';
import { GameId } from '../../core/models';
import { CardFanComponent, FanCard } from '../../shared/components/card-fan/card-fan.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { TiltService } from '../../shared/services/tilt.service';
import { bestPulls, fanTrios, showcaseFan } from './showcase';

/** Cada cuánto rota el abanico de la portada. */
const ROTATE_MS = 7000;

@Component({
  selector: 'app-games-list-page',
  imports: [RouterLink, ProgressBarComponent, CardFanComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games-list.page.html',
  styleUrl: './games-list.page.scss',
})
export class GamesListPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly tilt = inject(TiltService);
  private readonly doc = inject(DOCUMENT);

  protected readonly active = this.catalog.games.filter((g) => g.enabled);
  protected readonly upcoming = this.catalog.games.filter((g) => !g.enabled);

  /** prefers-reduced-motion: sin rotación ni inclinación. */
  protected readonly still =
    this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  /** Expansiones del juego principal (para contar y calcular el progreso global). */
  private readonly expansions = resource({
    params: () => this.active[0]?.id,
    loader: ({ params }) => (params ? this.catalog.expansions(params) : Promise.resolve([])),
  });

  protected readonly expansionCount = computed(() =>
    this.expansions.hasValue() ? this.expansions.value().length : null,
  );
  /** Eras de sobre (WOTC, EX, DP…), no series. */
  protected readonly eraCount = computed(() =>
    this.expansions.hasValue()
      ? new Set(this.expansions.value().map((e) => e.era).filter(Boolean)).size
      : null,
  );
  protected readonly totalCards = computed(() =>
    this.expansions.hasValue() ? this.expansions.value().reduce((n, e) => n + e.totalCards, 0) : 0,
  );
  protected readonly ownedCards = computed(() => {
    const gameId = this.active[0]?.id;
    let n = 0;
    for (const e of this.collection.entries().values()) if (e.gameId === gameId) n++;
    return n;
  });
  protected readonly globalPct = computed(() =>
    this.totalCards() ? Math.floor((this.ownedCards() / this.totalCards()) * 100) : 0,
  );

  protected readonly packsOpened = this.collection.packsOpened;

  /** Histórico completo: da el último sobre y las mejores cartas ("tu bóveda"). */
  private readonly openings = resource({
    params: () => this.collection.packsOpened(),
    loader: () => this.collection.getOpenings(),
  });

  protected readonly last = computed(() => (this.openings.hasValue() ? (this.openings.value()[0] ?? null) : null));

  protected readonly lastPct = computed(() => {
    const o = this.last();
    if (!o || !this.expansions.hasValue()) return null;
    const exp = this.expansions.value().find((e) => e.id === o.expansionId);
    if (!exp?.totalCards) return null;
    const owned = this.collection.uniqueByExpansion().get(exp.id) ?? 0;
    return Math.floor((owned / exp.totalCards) * 100);
  });

  // ── Abanico de la portada ──
  private readonly mine = computed<FanCard[]>(() =>
    this.openings.hasValue() && this.active[0] ? bestPulls(this.openings.value(), this.active[0].id) : [],
  );
  /** ¿Se ven las cartas del usuario o las destacadas del juego? */
  protected readonly isVault = computed(() => this.mine().length > 0);

  private readonly trios = computed(() => {
    const game = this.active[0];
    return game ? fanTrios(this.mine(), this.showcase(game.id)) : [];
  });
  /** Vueltas de la rotación. Las destacadas arrancan en un trío al azar en cada visita. */
  private readonly turn = signal(0);
  private readonly offset = Math.floor(Math.random() * 3);
  protected readonly fan = computed(() => {
    const t = this.trios();
    // Con cartas propias se empieza siempre por las 3 mejores.
    const start = this.isVault() ? 0 : this.offset;
    return t.length ? t[(start + this.turn()) % t.length] : [];
  });

  /** Mini abanico de "Próximamente" (solo si el juego ya tiene escaparate). */
  protected upcomingFan(gameId: GameId): FanCard[] | null {
    return this.showcase(gameId)[0] ?? null;
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (this.still) return;
      this.enableGyro();
      const win = this.doc.defaultView!;
      const timer = win.setInterval(() => {
        if (this.doc.visibilityState !== 'visible' || this.trios().length < 2) return;
        this.turn.update((n) => n + 1);
        const start = this.isVault() ? 0 : this.offset;
        this.preload(this.trios()[(start + this.turn() + 1) % this.trios().length]);
      }, ROTATE_MS);
      destroyRef.onDestroy(() => win.clearInterval(timer));
    });
  }

  private showcase(gameId: GameId): FanCard[][] {
    const trios = SHOWCASE[gameId];
    if (!trios) return [];
    const tierOf = (r: string) => this.catalog.adapter(gameId).rarityTier(r);
    return trios.map((t) => showcaseFan(t, tierOf));
  }

  /** Imágenes en baja resolución del siguiente trío, para que la rotación no parpadee. */
  private preload(trio: FanCard[] | undefined): void {
    const Img = this.doc.defaultView?.Image;
    if (!trio || !Img) return;
    for (const c of trio) new Img().src = c.card.imageSmall;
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
