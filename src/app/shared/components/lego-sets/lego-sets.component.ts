import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../../core/data/catalog.service';
import { LegoSet, LegoSetStatus, legoSetStatus, loadLegoSets, setsCompletedBy } from '../../../core/data/lego';
import { CollectionService } from '../../../core/collection/collection.service';
import { LegoBuildsService } from '../../../core/data/lego-builds.service';

interface Item extends LegoSetStatus {
  set: LegoSet;
}

/**
 * Tira de sets de LEGO con su estado (bolsas que tienes, listo para montar, a medias, montado) y acceso directo a
 * `/montar/<set>`. Va en la colección de cada expansión de LEGO y al terminar un sobre (los que ese sobre ha
 * completado). En el ordenador se desplaza con flechas (en el móvil, con el dedo). La foto 3D solo sale en los que ya puedes montar o has montado; el resto, en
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
          @if (ready() > 0 && !newBags()) {
            <span class="badge badge--active">{{ ready() === 1 ? '1 listo para montar' : ready() + ' listos para montar' }}</span>
          }
        </div>
        <div class="ls__wrap">
        @if (canLeft()) {
          <button type="button" class="ls__arrow ls__arrow--l" aria-label="Ver sets anteriores" (click)="scroll(-1)">‹</button>
        }
        <ul class="ls__row" role="list" #row (scroll)="measure()">
          @for (it of items(); track it.set.id) {
            <li>
              <a
                class="ls__it"
                [class.is-ready]="it.state === 'lista'"
                [class.is-half]="it.state === 'medias'"
                [class.is-done]="it.state === 'montado'"
                [routerLink]="['/montar', it.set.id]"
                [attr.aria-label]="it.set.name + ': ' + label(it)"
              >
                <span class="ls__img" [class.is-sil]="it.state === 'falta'">
                  <img [src]="it.set.photo" alt="" loading="lazy" decoding="async" />
                </span>
                <span class="ls__n">{{ it.set.name }}</span>
                <!-- A medias: piezas colocadas; si no, bolsas que tienes. -->
                <span class="ls__bar" aria-hidden="true"><span [style.width.%]="it.state === 'medias' ? (it.placed / it.set.pieces) * 100 : (it.bagsOwned / it.set.bagIds.length) * 100"></span></span>
                <span class="ls__s" [class.ls__s--go]="it.state === 'lista'" [class.ls__s--half]="it.state === 'medias'">{{ label(it) }}</span>
              </a>
            </li>
          }
        </ul>
        @if (canRight()) {
          <button type="button" class="ls__arrow ls__arrow--r" aria-label="Ver más sets" (click)="scroll(1)">›</button>
        }
        </div>
      </section>
    }
  `,
  styleUrl: './lego-sets.component.scss',
})
export class LegoSetsComponent {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly builds = inject(LegoBuildsService);

  /** Solo los sets de esta expansión (null: todas). */
  readonly expansionId = input<string | null>(null);
  /** Al terminar un sobre: las bolsas nuevas que ha dado; solo salen los sets que ha completado. */
  readonly newBags = input<readonly string[] | null>(null);
  readonly title = input('');

  private readonly sets = signal<LegoSet[]>([]);

  protected readonly items = computed((): Item[] => {
    const entries = this.collection.entries();
    this.builds.builds();
    const exp = this.expansionId();
    const fresh = this.newBags();
    const only = fresh ? setsCompletedBy(this.sets(), new Set(fresh), (id) => entries.get(id)?.count ?? 0) : null;
    const order = { lista: 0, medias: 1, falta: 2, montado: 3 } as const;
    const out = this.sets()
      .filter((s) => (!exp || s.expansionId === exp) && (!only || only.includes(s.id)))
      .map((set) => ({ set, ...legoSetStatus(set, (id) => entries.get(id)?.count ?? 0, this.builds.best(set.id), this.builds.placed(set.id)) }))
      // Primero lo que puedes montar ya; luego lo que te falta (lo más cerca de completar antes).
      .sort((a, b) => order[a.state] - order[b.state] || a.missing - b.missing);
    return out;
  });
  protected readonly ready = computed(() => this.items().filter((i) => i.state === 'lista' || i.state === 'medias').length);
  protected readonly heading = computed(() => this.title() || 'Sets de esta expansión');

  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  /** Flechas: solo si hay más sets a ese lado. */
  protected readonly canLeft = signal(false);
  protected readonly canRight = signal(false);

  constructor() {
    afterRenderEffect(() => {
      this.items();
      this.measure();
    });
    loadLegoSets(this.catalog)
      .then(({ sets }) => this.sets.set(sets))
      .catch(() => this.sets.set([]));
  }

  protected measure(): void {
    const el = this.row()?.nativeElement;
    if (!el) return;
    this.canLeft.set(el.scrollLeft > 4);
    this.canRight.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  /** Una «página» de sets a la izquierda o a la derecha. */
  protected scroll(dir: -1 | 1): void {
    const el = this.row()?.nativeElement;
    el?.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  }

  protected label(it: Item): string {
    if (it.state === 'montado') return 'Montado';
    if (it.state === 'medias') return `Seguir · ${it.placed}/${it.set.pieces}`;
    if (it.state === 'lista') return '¡Móntalo!';
    return it.missing === 1 ? 'Te falta 1 bolsa' : `Te faltan ${it.missing} bolsas`;
  }
}
