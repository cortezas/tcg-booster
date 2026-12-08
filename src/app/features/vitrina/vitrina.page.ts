import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { LegoSet, LegoSetState, bagProgress, loadLegoSets, shelfState } from '../../core/data/lego';
import { LEGO_RARITY_TIERS } from '../../core/data/adapters/lego/lego-rarities';
import { CollectionService } from '../../core/collection/collection.service';
import { RarityTier } from '../../core/models';
import { clock } from '../bloques/bloques-save';
import { LegoBuildsService } from '../../core/data/lego-builds.service';
import type { BloquesViewer } from '../bloques/bloques-viewer';

interface ShelfItem {
  set: LegoSet;
  state: LegoSetState;
  tier: RarityTier;
  best: number | null;
  placed: number;
  bagsOwned: number;
}

export { shelfState };

/**
 * Vitrina (08-12-2026, en el menú lateral; en pruebas solo el admin): el sitio para ver lo que has «construido».
 * Hoy, los sets de LEGO: tus cifras, los montados (foto de verdad en su pedestal), los que tienes en marcha y los que
 * te faltan (en silueta, filtrados por tema). Pensada para que entren más cosas.
 */
@Component({
  selector: 'app-vitrina-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vitrina.page.html',
  styleUrl: './vitrina.page.scss',
  host: { '(document:keydown.escape)': 'close()', '(window:resize)': 'viewer?.resize()' },
})
export class VitrinaPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly builds = inject(LegoBuildsService);
  protected readonly clock = clock;

  protected readonly sets = signal<LegoSet[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly selected = signal<ShelfItem | null>(null);

  /** Todos los sets con su estado. */
  private readonly items = computed((): ShelfItem[] => {
    const entries = this.collection.entries();
    this.builds.builds();
    return this.sets().map((set) => {
      const bags = bagProgress(set.bagIds, (id) => entries.get(id)?.count ?? 0);
      const best = this.builds.best(set.id);
      const placed = this.builds.placed(set.id);
      return {
        set,
        state: shelfState(best, placed, bags.missing),
        tier: LEGO_RARITY_TIERS[set.rarity] ?? 'common',
        best,
        placed,
        bagsOwned: bags.owned,
      };
    });
  });
  protected readonly total = computed(() => this.items().length);
  /** Montados: los más grandes primero. */
  protected readonly built = computed(() =>
    this.items()
      .filter((i) => i.state === 'montado')
      .sort((a, b) => b.set.pieces - a.set.pieces),
  );
  protected readonly piecesBuilt = computed(() => this.built().reduce((n, i) => n + i.set.pieces, 0));
  /** En marcha: a medias primero (lo más avanzado antes) y luego los listos para montar. */
  protected readonly active = computed(() =>
    this.items()
      .filter((i) => i.state === 'medias' || i.state === 'lista')
      .sort((a, b) => (a.state === b.state ? b.placed / b.set.pieces - a.placed / a.set.pieces : a.state === 'medias' ? -1 : 1)),
  );
  /** Por conseguir: lo más cerca de completar primero. */
  protected readonly pendingAll = computed(() =>
    this.items()
      .filter((i) => i.state === 'falta')
      .sort((a, b) => b.bagsOwned / b.set.bagIds.length - a.bagsOwned / a.set.bagIds.length || a.set.bagIds.length - b.set.bagIds.length),
  );
  /** Filtro por tema de «Por conseguir» ('' = todos). */
  protected readonly theme = signal('');
  protected readonly themes = computed(() => {
    const by = new Map<string, number>();
    for (const i of this.pendingAll()) by.set(i.set.theme, (by.get(i.set.theme) ?? 0) + 1);
    return [...by.entries()].map(([name, count]) => ({ name, count }));
  });
  protected readonly pending = computed(() => {
    const t = this.theme();
    return t ? this.pendingAll().filter((i) => i.set.theme === t) : this.pendingAll();
  });

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('cv');
  protected viewer: BloquesViewer | null = null;
  private viewId = 0;

  constructor() {
    loadLegoSets(this.catalog)
      .then(({ sets }) => this.sets.set(sets))
      .catch(() => this.error.set(true))
      .finally(() => this.loading.set(false));

    // Ver en grande: el set montado en 3D, girable y con zoom.
    effect(() => {
      const it = this.selected();
      const cv = this.canvas()?.nativeElement;
      untracked(() => void this.show(it, cv));
    });
    inject(DestroyRef).onDestroy(() => this.viewer?.dispose());
  }

  private async show(it: ShelfItem | null, cv: HTMLCanvasElement | undefined): Promise<void> {
    const id = ++this.viewId;
    this.viewer?.dispose();
    this.viewer = null;
    if (!it || !cv) return;
    const { createBloquesViewer } = await import('../bloques/bloques-viewer');
    const v = await createBloquesViewer(cv, it.set.file);
    if (id !== this.viewId) return v.dispose();
    this.viewer = v;
    v.stopBuild();
    v.setAutoRotate(true);
    v.resize();
    v.resetView();
  }

  protected open(it: ShelfItem): void {
    this.selected.set(it);
  }

  protected close(): void {
    this.selected.set(null);
  }
}
