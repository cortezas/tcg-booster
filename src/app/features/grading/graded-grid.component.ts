import { ChangeDetectionStrategy, Component, computed, inject, input, output, resource, signal } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { GAMES } from '../../core/data/games';
import { CardValuesService } from '../../core/economy/card-values.service';
import { GRADING_CONFIG } from '../../core/grading/grading-config';
import { GRADE_WORDS, GRADED_SORT_LABELS, GradedSort, Grading, gradedStats, sortGraded } from '../../core/grading/grading';
import { Card, GameId, RarityTier } from '../../core/models';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { GradedSlabThumbComponent } from '../../shared/components/graded-slab/graded-slab-thumb.component';

/** Carta de una funda resuelta del catálogo. */
export interface GradedCardInfo {
  card: Card;
  tier: RarityTier;
  expansionName: string;
}

/** Resuelve las cartas de unas fundas (una carga por expansión). */
export async function resolveGradedCards(catalog: CatalogService, list: readonly Grading[]): Promise<Map<string, GradedCardInfo>> {
  const out = new Map<string, GradedCardInfo>();
  const keys = [...new Set(list.map((g) => `${g.gameId}/${g.expansionId}`))];
  await Promise.all(
    keys.map(async (k) => {
      const [gameId, ...rest] = k.split('/');
      const expansionId = rest.join('/');
      const [cards, exp] = await Promise.all([
        catalog.cards(gameId as GameId, expansionId).catch(() => [] as Card[]),
        catalog.expansion(gameId as GameId, expansionId).catch(() => undefined),
      ]);
      const byId = new Map(cards.map((c) => [c.id, c]));
      for (const g of list) {
        if (g.gameId !== gameId || g.expansionId !== expansionId) continue;
        const card = byId.get(g.cardId);
        if (card) out.set(g.id, { card, tier: catalog.adapter(gameId as GameId).rarityTier(card.rarity), expansionName: exp?.name ?? expansionId });
      }
    }),
  );
  return out;
}

/** Inventario → «Tasadas»: resumen, juego, orden por nota y rejilla de fundas. */
@Component({
  selector: 'app-graded-grid',
  imports: [DropdownComponent, GradedSlabThumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gg">
      <p class="gg__sum">
        <span><span class="num strong">{{ stats().total }}</span> {{ stats().total === 1 ? 'tasada' : 'tasadas' }}</span>
        <span><span class="num strong">{{ stats().gems }}</span> {{ stats().gems === 1 ? 'gema' : 'gemas' }}</span>
        @if (stats().total) { <span>nota media <span class="num strong">{{ avgText() }}</span></span> }
        @if (listed()) { <span><span class="num strong">{{ listed() }}</span> en venta</span> }
      </p>

      @if (gradings().length) {
        <div class="gg__tools">
          @if (gameOptions().length > 2) {
            <app-dropdown label="Juego" [options]="gameOptions()" [value]="game()" (changed)="game.set($any($event))" />
          }
          <app-dropdown label="Ordenar por" [options]="sortOptions" [value]="sort()" (changed)="sort.set($any($event))" />
        </div>
      }

      @if (cards.isLoading() && !cards.hasValue()) {
        <ul class="gg__grid" aria-hidden="true">
          @for (i of [1, 2, 3, 4]; track i) { <li class="gg__sk skeleton"></li> }
        </ul>
      } @else if (shown().length) {
        <ul class="gg__grid" role="list">
          @for (g of shown(); track g.id) {
            @if (infoOf(g); as c) {
              <li>
                <button type="button" class="gg__item" [attr.aria-label]="ariaFor(g, c)" (click)="open.emit(g)">
                  <app-graded-slab-thumb [image]="c.card.imageSmall" [name]="c.card.name" [grade]="g.grade ?? 1" [tier]="c.tier" foot [sub]="c.expansionName" />
                  @if (g.listingId) { <span class="gg__tag">En venta</span> }
                </button>
              </li>
            }
          }
        </ul>
      } @else {
        <div class="empty-state">
          <p>{{ gradings().length ? 'Ninguna funda de este juego.' : 'Aún no tienes fundas tasadas.' }}</p>
          @if (!gradings().length) {
            <p class="faint">Abre una carta de la que tengas repetidas y pulsa «Tasar una copia».</p>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .gg {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .gg__sum {
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      color: var(--text-dim);
      font-size: 0.9rem;
    }
    .strong {
      color: var(--text);
      font-weight: 700;
    }
    .gg__tools {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .gg__grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    @media (min-width: 640px) {
      .gg__grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    @media (min-width: 1024px) {
      .gg__grid {
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      }
    }
    .gg__item {
      position: relative;
      display: block;
      width: 100%;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      text-align: left;
      cursor: pointer;
      border-radius: 14px;
      transition: transform var(--dur-2) var(--ease-out);
    }
    .gg__item:hover {
      transform: translateY(-2px);
    }
    .gg__item:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 3px;
    }
    .gg__tag {
      position: absolute;
      top: 8px;
      right: 8px;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--accent);
      color: var(--accent-ink);
      font-size: 0.7rem;
      font-weight: 700;
    }
    .gg__sk {
      aspect-ratio: 3.1 / 5.8;
      border-radius: 14px;
    }
    .faint {
      color: var(--text-faint);
    }
  `,
})
export class GradedGridComponent {
  private readonly catalog = inject(CatalogService);
  private readonly values = inject(CardValuesService);

  readonly gradings = input.required<readonly Grading[]>();
  readonly open = output<Grading>();

  protected readonly sort = signal<GradedSort>('grade-desc');
  protected readonly game = signal<string>('all');
  protected readonly sortOptions: DropdownOption[] = (Object.keys(GRADED_SORT_LABELS) as GradedSort[]).map((s) => ({
    value: s,
    label: GRADED_SORT_LABELS[s],
  }));

  protected readonly cards = resource({
    params: () => this.gradings(),
    loader: ({ params }) => resolveGradedCards(this.catalog, params),
  });

  protected readonly stats = computed(() => gradedStats(this.gradings()));
  protected readonly avgText = computed(() => this.stats().avg.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  protected readonly listed = computed(() => this.gradings().filter((g) => g.listingId).length);
  protected readonly gameOptions = computed<DropdownOption[]>(() => {
    const ids = [...new Set(this.gradings().map((g) => g.gameId))];
    return [
      { value: 'all', label: 'Todos los juegos' },
      ...ids.map((id) => ({ value: id, label: GAMES.find((g) => g.id === id)?.name ?? id })),
    ];
  });

  protected readonly shown = computed(() => {
    const game = this.game();
    const list = this.gradings().filter((g) => game === 'all' || g.gameId === game);
    return sortGraded(list, this.sort(), (g) => this.valueOf(g));
  });

  protected infoOf(g: Grading): GradedCardInfo | undefined {
    return this.cards.hasValue() ? this.cards.value().get(g.id) : undefined;
  }

  private valueOf(g: Grading): number {
    const c = this.infoOf(g);
    if (!c) return 0;
    const f = GRADING_CONFIG.marketFactor[g.grade ?? 1] ?? GRADING_CONFIG.marketBase;
    return this.values.suggested({ gameId: g.gameId as GameId, expansionId: g.expansionId, rarity: c.card.rarity, tier: c.tier }) * f;
  }

  protected ariaFor(g: Grading, c: GradedCardInfo): string {
    const n = g.grade ?? 1;
    return `${c.card.name}, ${c.expansionName}, ${GRADE_WORDS[n]} ${n}${g.listingId ? ', en venta' : ''}`;
  }
}
