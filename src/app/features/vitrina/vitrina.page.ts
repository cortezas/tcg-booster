import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { LegoSet, bagProgress, loadLegoSets } from '../../core/data/lego';
import { LEGO_RARITY_TIERS } from '../../core/data/adapters/lego/lego-rarities';
import { CollectionService } from '../../core/collection/collection.service';
import { RarityTier } from '../../core/models';
import { clock, readBest, readSave } from '../bloques/bloques-save';
import type { BloquesViewer } from '../bloques/bloques-viewer';

type ItemState = 'montado' | 'medias' | 'lista' | 'falta';

interface ShelfItem {
  set: LegoSet;
  state: ItemState;
  tier: RarityTier;
  best: number | null;
  placed: number;
  bagsOwned: number;
}

interface Shelf {
  title: string;
  items: ShelfItem[];
  built: number;
}

/** Estado de un set en la vitrina (puro, para los tests). */
export function shelfState(best: number | null, placed: number, missingBags: number): ItemState {
  if (best) return 'montado';
  if (missingBags > 0) return 'falta';
  return placed > 0 ? 'medias' : 'lista';
}

/**
 * Vitrina (08-12-2026, en el menú lateral; en pruebas solo el admin): el sitio para ver lo que has «construido».
 * Hoy, los sets de LEGO por tema (montados, a medias, listos y los que te faltan); pensada para que entren más cosas.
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
  protected readonly clock = clock;

  protected readonly sets = signal<LegoSet[]>([]);
  protected readonly expansionId = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly photos = signal<Record<string, string>>({});
  protected readonly selected = signal<ShelfItem | null>(null);

  protected readonly shelves = computed((): Shelf[] => {
    const entries = this.collection.entries();
    const by = new Map<string, ShelfItem[]>();
    for (const set of this.sets()) {
      const bags = bagProgress(set.bagIds, (id) => entries.get(id)?.count ?? 0);
      const best = readBest(set.id);
      const placed = readSave(set.id)?.placed.length ?? 0;
      const item: ShelfItem = {
        set,
        state: shelfState(best, placed, bags.missing),
        tier: LEGO_RARITY_TIERS[set.rarity] ?? 'common',
        best,
        placed,
        bagsOwned: bags.owned,
      };
      by.set(set.theme, [...(by.get(set.theme) ?? []), item]);
    }
    const order: Record<ItemState, number> = { montado: 0, medias: 1, lista: 2, falta: 3 };
    return [...by.entries()].map(([title, items]) => ({
      title,
      items: items.sort((a, b) => order[a.state] - order[b.state]),
      built: items.filter((i) => i.state === 'montado').length,
    }));
  });
  protected readonly built = computed(() => this.shelves().reduce((n, s) => n + s.built, 0));
  /** Sin ninguna bolsa: vitrina vacía. */
  protected readonly empty = computed(() => this.shelves().every((s) => s.items.every((i) => i.state === 'falta' && !i.bagsOwned)));

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('cv');
  protected viewer: BloquesViewer | null = null;
  private viewId = 0;

  constructor() {
    loadLegoSets(this.catalog)
      .then(({ sets, expansionId }) => {
        this.sets.set(sets);
        this.expansionId.set(expansionId);
        void this.loadPhotos(sets);
      })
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

  /** Fotos de los sets, una a una (cada una abre y cierra su WebGL). */
  private async loadPhotos(sets: LegoSet[]): Promise<void> {
    const { renderSetThumb } = await import('../bloques/bloques-viewer');
    for (const s of sets) {
      try {
        const png = await renderSetThumb(s.file);
        this.photos.update((p) => ({ ...p, [s.id]: png }));
      } catch {
        /* sin foto: se queda la bolsa */
      }
    }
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
