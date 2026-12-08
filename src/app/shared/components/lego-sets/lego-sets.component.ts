import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../../core/data/catalog.service';
import { LegoSet, LegoSetStatus, legoSetStatus, loadLegoSets, setsCompletedBy } from '../../../core/data/lego';
import { CollectionService } from '../../../core/collection/collection.service';
import { readBest, readSave } from '../../../features/bloques/bloques-save';

interface Item extends LegoSetStatus {
  set: LegoSet;
}

/**
 * Tira de sets de LEGO con su estado (bolsas que tienes, listo para montar, a medias, montado) y acceso directo a
 * `/montar/<set>`. Va en la colección de cada expansión de LEGO, en Juegos (solo los listos) y al terminar un sobre
 * (los que ese sobre ha completado). La foto 3D solo sale en los que ya puedes montar o has montado; el resto, en
 * silueta (sin destripar el set).
 */
@Component({
  selector: 'app-lego-sets',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (items().length) {
      <section class="ls" [attr.aria-label]="heading()">
        <div class="ls__head">
          <h2 class="ls__t">{{ heading() }}</h2>
          @if (ready() > 0 && !onlyReady() && !newBags()) {
            <span class="badge badge--active">{{ ready() === 1 ? '1 listo para montar' : ready() + ' listos para montar' }}</span>
          }
        </div>
        <ul class="ls__row" role="list">
          @for (it of items(); track it.set.id) {
            <li>
              <a
                class="ls__it"
                [class.is-ready]="it.state === 'lista' || it.state === 'medias'"
                [class.is-done]="it.state === 'montado'"
                [routerLink]="['/montar', it.set.id]"
                [attr.aria-label]="it.set.name + ': ' + label(it)"
              >
                <span class="ls__img" [class.is-sil]="it.state === 'falta'">
                  @if (photos()[it.set.id]; as p) { <img [src]="p" alt="" /> } @else { <span class="skeleton ls__sk"></span> }
                </span>
                <span class="ls__n">{{ it.set.name }}</span>
                <span class="ls__bar" aria-hidden="true"><span [style.width.%]="(it.bagsOwned / it.set.bagIds.length) * 100"></span></span>
                <span class="ls__s" [class.ls__s--go]="it.state !== 'falta'">{{ label(it) }}</span>
              </a>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styleUrl: './lego-sets.component.scss',
})
export class LegoSetsComponent {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);

  /** Solo los sets de esta expansión (null: todas). */
  readonly expansionId = input<string | null>(null);
  /** Solo los que ya puedes montar (o tienes a medias). */
  readonly onlyReady = input(false, { transform: booleanAttribute });
  /** Al terminar un sobre: las bolsas nuevas que ha dado; solo salen los sets que ha completado. */
  readonly newBags = input<readonly string[] | null>(null);
  readonly title = input('');

  private readonly sets = signal<LegoSet[]>([]);
  protected readonly photos = signal<Record<string, string>>({});
  private readonly asked = new Set<string>();

  protected readonly items = computed((): Item[] => {
    const entries = this.collection.entries();
    const exp = this.expansionId();
    const fresh = this.newBags();
    const only = fresh ? setsCompletedBy(this.sets(), new Set(fresh), (id) => entries.get(id)?.count ?? 0) : null;
    const order = { lista: 0, medias: 1, falta: 2, montado: 3 } as const;
    const out = this.sets()
      .filter((s) => (!exp || s.expansionId === exp) && (!only || only.includes(s.id)))
      .map((set) => ({ set, ...legoSetStatus(set, (id) => entries.get(id)?.count ?? 0, readBest(set.id), readSave(set.id)?.placed.length ?? 0) }))
      .filter((it) => !this.onlyReady() || it.state === 'lista' || it.state === 'medias')
      // Primero lo que puedes montar ya; luego lo que te falta (lo más cerca de completar antes).
      .sort((a, b) => order[a.state] - order[b.state] || a.missing - b.missing);
    queueMicrotask(() => this.loadPhotos(out));
    return out;
  });
  protected readonly ready = computed(() => this.items().filter((i) => i.state === 'lista' || i.state === 'medias').length);
  protected readonly heading = computed(() => this.title() || (this.onlyReady() ? 'Listos para montar' : 'Sets de esta expansión'));

  constructor() {
    loadLegoSets(this.catalog)
      .then(({ sets }) => this.sets.set(sets))
      .catch(() => this.sets.set([]));
  }

  protected label(it: Item): string {
    if (it.state === 'montado') return 'Montado';
    if (it.state === 'medias') return 'Seguir montando';
    if (it.state === 'lista') return '¡Móntalo!';
    return it.missing === 1 ? 'Te falta 1 bolsa' : `Te faltan ${it.missing} bolsas`;
  }

  /** Fotos (caché en localStorage tras la primera vez), una a una. */
  private async loadPhotos(items: Item[]): Promise<void> {
    const todo = items.filter((i) => !this.asked.has(i.set.id));
    if (!todo.length) return;
    for (const i of todo) this.asked.add(i.set.id);
    const { renderSetThumb } = await import('../../../features/bloques/bloques-viewer');
    for (const i of todo) {
      try {
        const png = await renderSetThumb(i.set.file);
        this.photos.update((p) => ({ ...p, [i.set.id]: png }));
      } catch {
        /* sin foto: se queda el hueco */
      }
    }
  }
}
