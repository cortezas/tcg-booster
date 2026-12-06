import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { SeriesLabelPipe, seriesLabel } from '../../shared/pipes/series-label.pipe';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { isNewExpansion } from '../../core/data/new-expansion';
import { CollectionService } from '../../core/collection/collection.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { Expansion, GameId } from '../../core/models';
import { activeEvent, flashbackExpansionId } from '../../core/economy/events';

interface SeriesGroup {
  series: string;
  expansions: Expansion[];
}

@Component({
  selector: 'app-expansions-list-page',
  imports: [RouterLink, ProgressBarComponent, SeriesLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './expansions-list.page.html',
  styleUrl: './expansions-list.page.scss',
})
export class ExpansionsListPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  /** Fecha de hoy al abrir la pantalla (para la etiqueta «Nueva»). */
  private readonly today = new Date();

  /** Parámetro de ruta */
  readonly gameId = input.required<GameId>();

  protected readonly game = computed(() => this.catalog.game(this.gameId()));

  protected readonly expansions = resource({
    params: () => this.gameId(),
    loader: ({ params }) => this.catalog.expansions(params),
  });

  /** Miércoles flashback: expansión antigua con doble de hits hoy. */
  protected readonly flashbackId = computed(() =>
    activeEvent()?.id === 'flashback' && this.expansions.hasValue()
      ? flashbackExpansionId(this.gameId(), this.expansions.value())
      : null,
  );

  protected readonly query = signal('');
  /** Logos que no han cargado: se muestran las iniciales. */
  protected readonly brokenLogos = signal<ReadonlySet<string>>(new Set());
  protected readonly seriesFilter = signal<string | null>(null);

  /** Todas las eras, en el orden de los datos (más recientes primero). */
  protected readonly allSeries = computed(() => {
    const list = this.expansions.hasValue() ? this.expansions.value() : [];
    return [...new Set(list.map((e) => e.series))];
  });

  /** Agrupadas por serie (una sola vez cada una, en orden de aparición), con búsqueda y filtro de era. */
  protected readonly groups = computed<SeriesGroup[]>(() => {
    const list = this.expansions.hasValue() ? this.expansions.value() : [];
    const q = normalize(this.query().trim());
    const series = this.seriesFilter();
    const groups: SeriesGroup[] = [];
    const bySeries = new Map<string, SeriesGroup>();
    for (const e of list) {
      if (series && e.series !== series) continue;
      if (
        q &&
        !normalize(e.name).includes(q) &&
        !normalize(e.series).includes(q) &&
        !normalize(seriesLabel(e.series)).includes(q)
      ) {
        continue;
      }
      const group = bySeries.get(e.series);
      if (group) group.expansions.push(e);
      else {
        const created = { series: e.series, expansions: [e] };
        bySeries.set(e.series, created);
        groups.push(created);
      }
    }
    return groups;
  });

  /** Progreso de una era completa (cartas únicas / total). */
  protected seriesPercent(group: SeriesGroup): number {
    let owned = 0;
    let total = 0;
    for (const e of group.expansions) {
      owned += this.owned(e.id);
      total += e.totalCards;
    }
    return total ? Math.floor((owned / total) * 100) : 0;
  }

  protected toggleSeries(series: string | null): void {
    this.seriesFilter.update((s) => (s === series ? null : series));
  }

  protected markLogoBroken(id: string): void {
    this.brokenLogos.update((s) => new Set(s).add(id));
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter((w) => /[A-Za-z0-9]/.test(w[0] ?? ''))
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

  protected hideImage(event: Event): void {
    (event.target as HTMLElement).style.display = 'none';
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected owned(expansionId: string): number {
    return this.collection.uniqueByExpansion().get(expansionId) ?? 0;
  }

  /** Salió hace poco (etiqueta «Nueva»). */
  protected isNew(expansion: Expansion): boolean {
    return isNewExpansion(expansion.releaseDate, this.today);
  }

  protected percent(expansion: Expansion): number {
    return expansion.totalCards ? Math.floor((this.owned(expansion.id) / expansion.totalCards) * 100) : 0;
  }
}

/** Minúsculas y sin tildes, para buscar "pokemon" o "escarlata" sin acentos. */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
