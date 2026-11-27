import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { Expansion, GameId } from '../../core/models';

interface SeriesGroup {
  series: string;
  expansions: Expansion[];
}

@Component({
  selector: 'app-expansions-list-page',
  imports: [RouterLink, ProgressBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './expansions-list.page.html',
  styleUrl: './expansions-list.page.scss',
})
export class ExpansionsListPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);

  /** Parámetro de ruta */
  readonly gameId = input.required<GameId>();

  protected readonly game = computed(() => this.catalog.game(this.gameId()));

  protected readonly expansions = resource({
    params: () => this.gameId(),
    loader: ({ params }) => this.catalog.expansions(params),
  });

  /** Agrupadas por serie, conservando el orden (más recientes primero). */
  protected readonly groups = computed<SeriesGroup[]>(() => {
    const list = this.expansions.hasValue() ? this.expansions.value() : [];
    const groups: SeriesGroup[] = [];
    for (const e of list) {
      const last = groups.at(-1);
      if (last?.series === e.series) last.expansions.push(e);
      else groups.push({ series: e.series, expansions: [e] });
    }
    return groups;
  });

  protected owned(expansionId: string): number {
    return this.collection.uniqueByExpansion().get(expansionId) ?? 0;
  }

  protected percent(expansion: Expansion): number {
    return expansion.totalCards ? Math.floor((this.owned(expansion.id) / expansion.totalCards) * 100) : 0;
  }
}
