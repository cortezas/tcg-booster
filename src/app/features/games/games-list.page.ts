import { ChangeDetectionStrategy, Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

@Component({
  selector: 'app-games-list-page',
  imports: [RouterLink, ProgressBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games-list.page.html',
  styleUrl: './games-list.page.scss',
})
export class GamesListPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);

  protected readonly active = this.catalog.games.filter((g) => g.enabled);
  protected readonly upcoming = this.catalog.games.filter((g) => !g.enabled);

  /** Expansiones del juego principal (para contar y calcular el progreso global). */
  private readonly expansions = resource({
    params: () => this.active[0]?.id,
    loader: ({ params }) => (params ? this.catalog.expansions(params) : Promise.resolve([])),
  });

  protected readonly expansionCount = computed(() =>
    this.expansions.hasValue() ? this.expansions.value().length : null,
  );
  protected readonly eraCount = computed(() =>
    this.expansions.hasValue() ? new Set(this.expansions.value().map((e) => e.series)).size : null,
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

  /** Último sobre abierto, para "seguir donde lo dejaste". */
  protected readonly last = resource({
    params: () => this.collection.packsOpened(),
    loader: async () => (await this.collection.getOpenings(1))[0] ?? null,
  });

  protected readonly lastPct = computed(() => {
    const o = this.last.hasValue() ? this.last.value() : null;
    if (!o || !this.expansions.hasValue()) return null;
    const exp = this.expansions.value().find((e) => e.id === o.expansionId);
    if (!exp?.totalCards) return null;
    const owned = this.collection.uniqueByExpansion().get(exp.id) ?? 0;
    return Math.floor((owned / exp.totalCards) * 100);
  });
}
