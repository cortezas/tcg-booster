import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CardValuesService } from '../../core/economy/card-values.service';
import { GRADE_WORDS, Grading, gradedStats, showcaseTop } from '../../core/grading/grading';
import { GradingService } from '../../core/grading/grading.service';
import { GameId } from '../../core/models';
import { GradedSlabThumbComponent } from '../../shared/components/graded-slab/graded-slab-thumb.component';
import { GradedCardInfo, resolveGradedCards } from './graded-grid.component';

/**
 * Vitrina de fundas del perfil: las 3 mejores (nota y, a igualdad, valor) y el resumen (tasadas, gemas, media).
 * `owner` = nombre del amigo (sus fundas se abren solo para mirarlas); sin él, son las tuyas.
 */
@Component({
  selector: 'app-graded-showcase',
  imports: [GradedSlabThumbComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gs">
      @if (top().length) {
        <ul class="gs__top" role="list">
          @for (g of top(); track g.id) {
            <li>
              @if (infoOf(g); as c) {
                <button type="button" class="gs__item" [attr.aria-label]="'Ver la funda: ' + c.card.name + ', ' + words[g.grade ?? 1] + ' ' + g.grade" (click)="openOne(g)">
                  <app-graded-slab-thumb [image]="c.card.imageSmall" [name]="c.card.name" [grade]="g.grade ?? 1" [tier]="c.tier" />
                </button>
              } @else {
                <div class="gs__sk skeleton" aria-hidden="true"></div>
              }
            </li>
          }
          @for (e of empty(); track e) { <li class="gs__slot" aria-hidden="true"></li> }
        </ul>
        <dl class="gs__stats">
          <div><dt>Tasadas</dt><dd class="num">{{ stats().total }}</dd></div>
          <div><dt>Gemas</dt><dd class="num">{{ stats().gems }}</dd></div>
          <div><dt>Nota media</dt><dd class="num">{{ avgText() }}</dd></div>
        </dl>
        @if (!owner()) {
          <a class="gs__more" routerLink="/inventario" [queryParams]="{ ver: 'tasadas' }">Ver todas mis fundas</a>
        }
      } @else {
        <p class="gs__empty">
          {{ owner() ? owner() + ' aún no ha tasado ninguna carta.' : 'Tasa una repetida desde su ficha y tus mejores fundas saldrán aquí.' }}
        </p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .gs {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .gs__top {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      max-width: 520px;
    }
    .gs__item {
      display: block;
      width: 100%;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      border-radius: 12px;
    }
    .gs__item:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 3px;
    }
    .gs__sk,
    .gs__slot {
      aspect-ratio: 3.1 / 5.4;
      border-radius: 12px;
    }
    .gs__slot {
      border: 1px dashed var(--border);
    }
    .gs__stats {
      margin: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      max-width: 520px;
    }
    .gs__stats div {
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--bg-elev);
    }
    .gs__stats dt {
      font-size: 0.75rem;
      color: var(--text-dim);
    }
    .gs__stats dd {
      margin: 2px 0 0;
      font-size: 1.15rem;
      font-weight: 700;
    }
    .gs__more {
      align-self: flex-start;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
      color: var(--text-dim);
      font-size: 0.88rem;
      font-weight: 600;
      text-underline-offset: 3px;
    }
    .gs__more:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 2px;
    }
    .gs__empty {
      margin: 0;
      color: var(--text-faint);
      font-size: 0.88rem;
    }
  `,
})
export class GradedShowcaseComponent {
  private readonly catalog = inject(CatalogService);
  private readonly values = inject(CardValuesService);
  private readonly grading = inject(GradingService);

  readonly gradings = input.required<readonly Grading[]>();
  readonly owner = input<string | null>(null);
  protected readonly words = GRADE_WORDS;

  protected readonly cards = resource({
    params: () => this.gradings(),
    loader: ({ params }) => resolveGradedCards(this.catalog, params),
  });

  protected readonly stats = computed(() => gradedStats(this.gradings()));
  protected readonly avgText = computed(() =>
    this.stats().avg.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  );
  protected readonly top = computed(() => showcaseTop(this.gradings(), (g) => this.valueOf(g)));
  protected readonly empty = computed(() => Array.from({ length: Math.max(0, 3 - this.top().length) }, (_, i) => i));

  protected infoOf(g: Grading): GradedCardInfo | undefined {
    return this.cards.hasValue() ? this.cards.value().get(g.id) : undefined;
  }

  private valueOf(g: Grading): number {
    const c = this.infoOf(g);
    return c ? this.values.craft({ gameId: g.gameId as GameId, expansionId: g.expansionId, rarity: c.card.rarity, tier: c.tier }) : 0;
  }

  protected openOne(g: Grading): void {
    const owner = this.owner();
    if (owner) this.grading.view(g, owner);
    else this.grading.openReveal(g.id);
  }
}
