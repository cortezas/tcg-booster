import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { Card, GameId, RarityTier } from '../../core/models';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { Goal, loadGoals, normalize, saveGoals } from './goals';

interface Hit {
  card: Card;
  expansionName: string;
  tier: RarityTier;
  owned: boolean;
}

const MAX_SHOWN = 240;

/**
 * Búsqueda global: busca una carta por nombre en TODAS las expansiones de un juego (descarga sus listas, que luego
 * quedan en caché) y marca cuáles tienes. Una búsqueda se puede guardar como objetivo ("Todos los Charizard"):
 * los objetivos se guardan en este dispositivo y enseñan cuántas tienes.
 */
@Component({
  selector: 'app-search-page',
  imports: [RouterLink, HoloCardComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page search">
      <header class="intro">
        <span class="eyebrow">Toda tu colección</span>
        <h1 class="display">Buscar</h1>
      </header>

      <div class="chip-row games" role="group" aria-label="Juego">
        @for (g of games(); track g.id) {
          <button type="button" class="chip" [class.active]="game() === g.id" [attr.aria-pressed]="game() === g.id" (click)="pickGame(g.id)">{{ g.name }}</button>
        }
      </div>

      <form class="bar" (submit)="$event.preventDefault(); run()">
        <input
          type="search"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
          placeholder="Nombre de la carta o jugador (Charizard, Messi…)"
          aria-label="Buscar carta"
          enterkeyhint="search"
        />
        <button type="submit" class="btn btn--primary" [disabled]="query().trim().length < 2">Buscar</button>
      </form>

      @if (goals().length) {
        <section class="goals" aria-labelledby="goals-title">
          <h2 id="goals-title" class="eyebrow">Tus objetivos</h2>
          <ul>
            @for (g of goals(); track g.gameId + g.query) {
              <li>
                <button type="button" class="goal" (click)="openGoal(g)">
                  <strong>Todos los «{{ g.query }}»</strong>
                  <span class="muted small">{{ gameName(g.gameId) }}@if (g.owned !== undefined) { · {{ g.owned }}/{{ g.total }} }</span>
                  @if (g.total) {
                    <span class="goal__bar"><span [style.width.%]="(g.owned! / g.total) * 100"></span></span>
                  }
                </button>
                <button type="button" class="goal__x" (click)="removeGoal(g)" [attr.aria-label]="'Quitar objetivo ' + g.query">×</button>
              </li>
            }
          </ul>
        </section>
      }

      @if (loading(); as l) {
        <p class="muted small" role="status">Buscando en todas las expansiones… {{ l.done }}/{{ l.total }}</p>
      } @else if (searched()) {
        <div class="summary">
          <p>
            <strong class="num">{{ ownedCount() }}</strong> de <strong class="num">{{ hits().length }}</strong> cartas con «{{ searched() }}»
          </p>
          @if (hits().length && !isGoal()) {
            <button type="button" class="btn btn--ghost" (click)="saveGoal()">Guardar como objetivo</button>
          } @else if (isGoal()) {
            <span class="badge badge--complete">Objetivo guardado</span>
          }
        </div>
        @if (hits().length > MAX_SHOWN) {
          <p class="muted small">Se muestran las {{ MAX_SHOWN }} primeras: afina la búsqueda.</p>
        }
        <ul class="grid">
          @for (h of hits().slice(0, MAX_SHOWN); track h.card.id) {
            <li>
              <a class="cell" [class.is-missing]="!h.owned" [routerLink]="['/', game(), h.card.expansionId]" [attr.aria-label]="h.card.name + ', ' + h.expansionName + (h.owned ? '' : ', te falta')">
                <app-holo-card [card]="h.card" [tier]="h.tier" />
                <span class="cell__name">{{ h.card.name }}</span>
                <span class="cell__meta muted">{{ h.expansionName }} · {{ h.card.rarity | rarityLabel }}</span>
              </a>
            </li>
          } @empty {
            <li class="empty-state wide"><h2>Nada con ese nombre</h2><p>Prueba con otra palabra o en otro juego.</p></li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .intro { margin-bottom: 14px; }
    .intro h1 { font-size: 1.85rem; }
    .games { margin-bottom: 12px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
    .bar { display: flex; gap: 8px; margin-bottom: 16px; }
    .bar input {
      flex: 1; min-width: 0; height: 44px; padding: 0 14px; border-radius: 12px; border: 0;
      font: inherit; font-size: 16px; color: var(--text); background: var(--bg-elev);
      box-shadow: inset 0 0 0 1px var(--border);
    }
    .bar input:focus-visible { outline: 2px solid var(--focus); }
    .goals { margin-bottom: 18px; }
    .goals h2 { margin: 0 0 8px; }
    .goals ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
    .goals li { position: relative; }
    .goal {
      width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 36px 12px 14px;
      border: 0; border-radius: 14px; text-align: left; font: inherit; color: var(--text); cursor: pointer;
      background: var(--bg-elev); box-shadow: inset 0 0 0 1px var(--border);
    }
    .goal__bar { width: 100%; height: 4px; border-radius: 99px; background: var(--bg-elev-2); overflow: hidden; }
    .goal__bar span { display: block; height: 100%; background: var(--complete); }
    .goal__x {
      position: absolute; top: 6px; right: 6px; width: 28px; height: 28px; border: 0; border-radius: 8px;
      color: var(--text-dim); background: transparent; font-size: 1.1rem; cursor: pointer;
    }
    .summary { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
    .summary p { margin: 0; }
    .grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    @media (min-width: 640px) { .grid { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
    @media (min-width: 1100px) { .grid { grid-template-columns: repeat(7, minmax(0, 1fr)); } }
    .cell { display: flex; flex-direction: column; gap: 4px; text-decoration: none; color: var(--text); }
    .cell.is-missing app-holo-card { filter: grayscale(1) brightness(0.45); }
    .cell__name { font-size: 0.78rem; font-weight: 600; line-height: 1.2; }
    .cell__meta { font-size: 0.68rem; line-height: 1.2; }
    .wide { grid-column: 1 / -1; }
    .small { font-size: 0.82rem; }
  `,
})
export class SearchPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** `?juego=pokemon&q=charizard` para abrir una búsqueda directa. */
  readonly juego = input<string>();
  readonly q = input<string>();

  protected readonly MAX_SHOWN = MAX_SHOWN;
  protected readonly games = computed(() =>
    this.catalog.games.filter((g) => g.enabled && (!g.adminOnly || this.auth.isAdmin())),
  );
  protected readonly game = signal<GameId>('pokemon');
  protected readonly query = signal('');
  protected readonly searched = signal('');
  protected readonly loading = signal<{ done: number; total: number } | null>(null);
  private readonly results = signal<Hit[]>([]);
  protected readonly goals = signal<Goal[]>(loadGoals());

  /** Cartas del juego ya descargadas (para no repetir la descarga al cambiar de búsqueda). */
  private readonly loaded = new Map<GameId, { card: Card; expansionName: string }[]>();

  protected readonly hits = computed(() => {
    const entries = this.collection.entries();
    return this.results().map((h) => ({ ...h, owned: (entries.get(h.card.id)?.count ?? 0) > 0 }));
  });
  protected readonly ownedCount = computed(() => this.hits().filter((h) => h.owned).length);
  protected readonly isGoal = computed(() =>
    this.goals().some((g) => g.gameId === this.game() && normalize(g.query) === normalize(this.searched())),
  );

  constructor() {
    effect(() => {
      const game = this.juego();
      const q = this.q();
      untracked(() => {
        if (game && this.catalog.game(game as GameId)) this.game.set(game as GameId);
        if (q) {
          this.query.set(q);
          void this.run();
        }
      });
    });
  }

  protected gameName(id: GameId): string {
    return this.catalog.game(id)?.name ?? id;
  }

  protected pickGame(id: GameId): void {
    this.game.set(id);
    if (this.searched()) void this.run();
  }

  protected async run(): Promise<void> {
    const q = this.query().trim();
    if (q.length < 2) return;
    const game = this.game();
    const all = await this.cardsOf(game);
    const needle = normalize(q);
    const adapter = this.catalog.adapter(game);
    this.results.set(
      all
        .filter((x) => normalize(x.card.name).includes(needle))
        .map((x) => ({ ...x, tier: adapter.rarityTier(x.card.rarity), owned: false })),
    );
    this.searched.set(q);
    this.updateGoal(game, q);
  }

  protected saveGoal(): void {
    const goal: Goal = { gameId: this.game(), query: this.searched(), owned: this.ownedCount(), total: this.hits().length };
    this.goals.update((list) => [...list, goal]);
    saveGoals(this.goals());
  }

  protected removeGoal(goal: Goal): void {
    this.goals.update((list) => list.filter((g) => g !== goal));
    saveGoals(this.goals());
  }

  protected openGoal(goal: Goal): void {
    this.game.set(goal.gameId);
    this.query.set(goal.query);
    void this.router.navigate([], { queryParams: { juego: goal.gameId, q: goal.query }, replaceUrl: true });
    void this.run();
  }

  /** Tras buscar, refresca el progreso guardado del objetivo (si lo es). */
  private updateGoal(game: GameId, q: string): void {
    const list = this.goals();
    const i = list.findIndex((g) => g.gameId === game && normalize(g.query) === normalize(q));
    if (i < 0) return;
    const next = [...list];
    next[i] = { ...next[i], owned: this.ownedCount(), total: this.hits().length };
    this.goals.set(next);
    saveGoals(next);
  }

  private async cardsOf(game: GameId): Promise<{ card: Card; expansionName: string }[]> {
    const cached = this.loaded.get(game);
    if (cached) return cached;
    const expansions = await this.catalog.expansions(game);
    let done = 0;
    this.loading.set({ done, total: expansions.length });
    const lists: { card: Card; expansionName: string }[][] = new Array(expansions.length);
    const queue = expansions.map((e, i) => ({ e, i }));
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const cards = await this.catalog.cards(game, job.e.id).catch(() => [] as Card[]);
        lists[job.i] = cards.map((card) => ({ card, expansionName: job.e.name }));
        this.loading.set({ done: ++done, total: expansions.length });
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    this.loading.set(null);
    const flat = lists.flat();
    this.loaded.set(game, flat);
    return flat;
  }
}
