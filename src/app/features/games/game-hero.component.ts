import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  resource,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { CollectionService } from '../../core/collection/collection.service';
import { CatalogService } from '../../core/data/catalog.service';
import { SHOWCASE } from '../../core/data/showcase';
import { Game, GameId, PackOpening } from '../../core/models';
import { CardFanComponent, FanCard } from '../../shared/components/card-fan/card-fan.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { bestPulls, fanTrios, showcaseFan } from './showcase';

/** Cada cuánto rota el abanico. */
const ROTATE_MS = 7000;

/**
 * Tarjeta de un juego en la portada: abanico (tus mejores cartas o las destacadas),
 * nº de expansiones y progreso. Cada juego tiene la suya con sus propios datos.
 */
@Component({
  selector: 'app-game-hero',
  imports: [RouterLink, CardFanComponent, ProgressBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './game-hero.component.html',
  styleUrl: './games-list.page.scss',
})
export class GameHeroComponent {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly doc = inject(DOCUMENT);

  readonly game = input.required<Game>();
  /** Histórico de sobres (lo carga la página una vez para todos los juegos). */
  readonly openings = input<readonly PackOpening[]>([]);
  /** prefers-reduced-motion: sin rotación ni inclinación. */
  readonly still = input(false, { transform: booleanAttribute });

  private readonly expansions = resource({
    params: () => this.game().id,
    loader: ({ params }) => this.catalog.expansions(params),
  });

  protected readonly expansionCount = computed(() =>
    this.expansions.hasValue() ? this.expansions.value().length : null,
  );
  /** Eras de sobre (Pokémon: WOTC, EX…; One Piece: Booster, Extra, Premium). */
  protected readonly eraCount = computed(() =>
    this.expansions.hasValue() ? new Set(this.expansions.value().map((e) => e.era).filter(Boolean)).size : null,
  );
  protected readonly eraWord = computed(() => {
    const one = this.eraCount() === 1;
    return this.game().id === 'pokemon' ? (one ? 'era' : 'eras') : one ? 'tipo de sobre' : 'tipos de sobre';
  });
  protected readonly totalCards = computed(() =>
    this.expansions.hasValue() ? this.expansions.value().reduce((n, e) => n + e.totalCards, 0) : 0,
  );
  protected readonly ownedCards = computed(() => {
    const gameId = this.game().id;
    let n = 0;
    for (const e of this.collection.entries().values()) if (e.gameId === gameId) n++;
    return n;
  });
  protected readonly globalPct = computed(() =>
    this.totalCards() ? Math.floor((this.ownedCards() / this.totalCards()) * 100) : 0,
  );

  // ── Abanico ──
  private readonly mine = computed<FanCard[]>(() => bestPulls(this.openings(), this.game().id));
  protected readonly isVault = computed(() => this.mine().length > 0);
  private readonly trios = computed(() => fanTrios(this.mine(), this.showcase(this.game().id)));
  private readonly turn = signal(0);
  private readonly offset = Math.floor(Math.random() * 3);
  protected readonly fan = computed(() => {
    const t = this.trios();
    // Con cartas propias se empieza siempre por las 3 mejores.
    const start = this.isVault() ? 0 : this.offset;
    return t.length ? t[(start + this.turn()) % t.length] : [];
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (this.still()) return;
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
}
