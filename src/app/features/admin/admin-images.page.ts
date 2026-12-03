import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { DropdownComponent } from '../../shared/components/dropdown/dropdown.component';

import { CardImagesService } from '../../core/data/card-images.service';
import { CatalogService } from '../../core/data/catalog.service';
import { cardsightBase } from '../../core/data/adapters/wwe/wwe.adapter';
import { APP_CONFIG } from '../../core/config/app-config';
import { Card, Expansion } from '../../core/models';

/** Juegos con fotos subidas por el admin (sin imágenes con permiso para todos). */
export const PHOTO_GAMES = [
  { id: 'wwe', name: 'WWE' },
  { id: 'topps-nba', name: 'NBA · Topps' },
] as const;
type PhotoGame = (typeof PHOTO_GAMES)[number]['id'];

type Filter = 'missing' | 'cardsight' | 'own' | 'all';
/** De dónde sale la imagen de una carta: foto subida, CardSight o ninguna (dibujo propio). */
type Source = 'own' | 'cardsight' | 'none';

/** Clave para casar el nombre del archivo con el número de carta: sin mayúsculas, guiones ni ceros a la izquierda. */
export function numberKey(n: string): string {
  return n.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(^|[A-Z])0+(?=\d)/g, '$1');
}

/**
 * Admin → Imágenes (WWE, Topps NBA): subir la foto de cada carta. Toca una carta para subir la suya, o elige varias
 * fotos a la vez nombradas con el número de la carta ("12.jpg", "226.webp") y se asignan solas a la expansión elegida.
 * La foto subida manda sobre la de CardSight, así que también sirve para sustituir esas; al quitarla vuelve la de CardSight.
 */
@Component({
  selector: 'app-admin-images-page',
  imports: [RouterLink, DropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page admin-images">
      <header class="page-header">
        <a class="back-link" routerLink="/perfil" aria-label="Volver al perfil"></a>
        <div class="titles">
          <span class="eyebrow">Administración</span>
          <h1>Imágenes</h1>
        </div>
      </header>

      <div class="chip-row" role="group" aria-label="Juego">
        @for (g of games; track g.id) {
          <button type="button" class="chip" [class.active]="game() === g.id" [attr.aria-pressed]="game() === g.id" [disabled]="busy()" (click)="pick(g.id)">{{ g.name }}</button>
        }
      </div>

      @if (expansionOptions().length > 1) {
        <div class="exp">
          <app-dropdown label="Expansión" [options]="expansionOptions()" [value]="expansionId() ?? ''" (changed)="pickExpansion($any($event))" />
        </div>
      }

      <p class="muted small intro">
        Se guardan en un almacenamiento privado: solo las ven los usuarios con cuenta. Para subir muchas de golpe,
        elige la expansión y nombra cada foto con el número de la carta tal cual sale en la app (por ejemplo <span class="num">12.jpg</span>,
        <span class="num">AD-1.jpg</span> o <span class="num">V-25.webp</span>). Tu foto sustituye a la de CardSight;
        si la quitas, vuelve la de CardSight.
      </p>

      <label class="btn btn--primary bulk" [class.busy]="busy()">
        <input type="file" accept="image/*" multiple class="visually-hidden" [disabled]="busy()" (change)="bulk($event)" />
        {{ busy() ? progressText() : 'Subir varias por número' }}
      </label>
      @if (message(); as m) {
        <p class="small msg" [class.msg--error]="m.error" role="status">{{ m.text }}</p>
      }

      @if (data.isLoading() && !data.hasValue()) {
        <div class="grid" aria-busy="true" aria-label="Cargando cartas">
          @for (i of [1, 2, 3, 4, 5, 6]; track i) { <span class="skeleton cell"></span> }
        </div>
      } @else if (data.error()) {
        <div class="empty-state">
          <h2>No se pudieron cargar las cartas</h2>
          <p>Comprueba la conexión e inténtalo otra vez.</p>
          <button type="button" class="btn btn--ghost" (click)="data.reload()">Reintentar</button>
        </div>
      } @else {
        <div class="chip-row" role="group" aria-label="Mostrar">
          <button type="button" class="chip" [class.active]="filter() === 'missing'" [attr.aria-pressed]="filter() === 'missing'" (click)="filter.set('missing')">
            Sin foto <span class="num">{{ count().none }}</span>
          </button>
          @if (count().cardsight) {
            <button type="button" class="chip" [class.active]="filter() === 'cardsight'" [attr.aria-pressed]="filter() === 'cardsight'" (click)="filter.set('cardsight')">
              De CardSight <span class="num">{{ count().cardsight }}</span>
            </button>
          }
          <button type="button" class="chip" [class.active]="filter() === 'own'" [attr.aria-pressed]="filter() === 'own'" (click)="filter.set('own')">
            Tuyas <span class="num">{{ count().own }}</span>
          </button>
          <button type="button" class="chip" [class.active]="filter() === 'all'" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">
            Todas <span class="num">{{ cards().length }}</span>
          </button>
        </div>
        <ul class="grid">
          @for (c of shown(); track c.id) {
            <li>
              @let src = source(c);
              <label class="cell" [attr.aria-label]="(src === 'none' ? 'Subir foto de ' : 'Cambiar la foto de ') + c.name + ', número ' + c.number">
                <input type="file" accept="image/*" class="visually-hidden" [disabled]="busy()" (change)="one(c, $event)" />
                <img [src]="c.imageSmall" alt="" loading="lazy" decoding="async" />
                @if (src === 'own') { <span class="badge badge--complete">Tuya</span> }
                @if (src === 'cardsight') { <span class="badge">CardSight</span> }
              </label>
              @if (src === 'own') {
                <button type="button" class="remove" [disabled]="busy()" [attr.aria-label]="'Quitar foto de ' + c.name" (click)="removePhoto(c)">Quitar</button>
              }
            </li>
          } @empty {
            <li class="empty-state wide">
              <h2>No hay ninguna aquí</h2>
              <p>Puedes cambiar cualquiera desde "Todas".</p>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .intro {
      margin: 0 0 14px;
    }
    .exp {
      width: min(100%, 320px);
      margin-bottom: 12px;
    }
    .bulk {
      width: 100%;
      margin-bottom: 8px;
    }
    .busy {
      opacity: 0.7;
      pointer-events: none;
    }
    label.btn:focus-within,
    .cell:focus-within {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }
    .msg {
      margin: 0 0 12px;
      color: var(--complete);
    }
    .msg--error {
      color: #ffc9c9;
    }
    .chip-row {
      margin: 12px 0;
    }
    .grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    @media (min-width: 720px) {
      .grid {
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
    }
    .cell {
      position: relative;
      display: block;
      aspect-ratio: 5 / 7;
      border-radius: 8px;
      overflow: hidden;
      cursor: pointer;
      background: var(--bg-elev-2);
    }
    .cell img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .cell .badge {
      position: absolute;
      left: 6px;
      bottom: 6px;
    }
    li {
      display: grid;
      gap: 4px;
    }
    .remove {
      min-height: 32px;
      border: 0;
      border-radius: 8px;
      background: var(--bg-elev-2);
      color: var(--text-dim);
      font: 600 0.75rem var(--font-body);
      cursor: pointer;
    }
    .wide {
      grid-column: 1 / -1;
    }
  `,
})
export class AdminImagesPage {
  private readonly catalog = inject(CatalogService);
  private readonly images = inject(CardImagesService);

  protected readonly games = PHOTO_GAMES;
  protected readonly game = signal<PhotoGame>('wwe');
  protected readonly filter = signal<Filter>('missing');
  protected readonly busy = signal(false);
  private readonly done = signal(0);
  private readonly total = signal(0);
  protected readonly message = signal<{ text: string; error: boolean } | null>(null);
  /** Cartas a las que se ha subido foto en esta visita (además de las que ya tenían). */
  private readonly uploaded = signal<ReadonlySet<string>>(new Set());

  protected readonly data = resource({
    params: () => this.game(),
    loader: async ({ params: game }) => {
      const expansions = await this.catalog.expansions(game);
      const lists = await Promise.all(expansions.map((e) => this.catalog.cards(game, e.id)));
      return { expansions, cards: lists.flat() };
    },
  });

  /** Expansión elegida (por defecto, la primera): la subida en lote solo busca números en ella. */
  private readonly chosenExpansion = signal<string | null>(null);
  private readonly expansions = computed<Expansion[]>(() => (this.data.hasValue() ? this.data.value().expansions : []));
  protected readonly expansionId = computed(() => {
    const id = this.chosenExpansion();
    const list = this.expansions();
    return list.some((e) => e.id === id) ? id : (list[0]?.id ?? null);
  });
  protected readonly expansionOptions = computed(() => this.expansions().map((e) => ({ value: e.id, label: e.name })));

  protected pickExpansion(id: string): void {
    this.chosenExpansion.set(id);
    this.message.set(null);
  }

  protected pick(game: PhotoGame): void {
    this.game.set(game);
    this.chosenExpansion.set(null);
    this.uploaded.set(new Set());
    this.message.set(null);
  }

  protected readonly cards = computed<Card[]>(() => {
    if (!this.data.hasValue()) return [];
    const exp = this.expansionId();
    return this.data.value().cards.filter((c) => c.expansionId === exp);
  });
  private readonly csBase = cardsightBase(inject(APP_CONFIG).supabase.url);
  protected source(c: Card): Source {
    if (this.uploaded().has(c.id)) return 'own';
    if (c.imageSmall.startsWith('data:')) return 'none';
    return c.imageSmall.startsWith(this.csBase) ? 'cardsight' : 'own';
  }
  protected readonly count = computed(() => {
    const n = { own: 0, cardsight: 0, none: 0 };
    for (const c of this.cards()) n[this.source(c)]++;
    return n;
  });
  protected readonly shown = computed(() => {
    const f = this.filter();
    if (f === 'all') return this.cards();
    const want: Source = f === 'missing' ? 'none' : f;
    return this.cards().filter((c) => this.source(c) === want);
  });
  protected readonly progressText = computed(() => `Subiendo ${this.done()} de ${this.total()}…`);

  protected async one(card: Card, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.run([{ card, file }]);
  }

  protected async removePhoto(card: Card): Promise<void> {
    this.busy.set(true);
    try {
      await this.images.remove(this.game(), card.expansionId, card.id);
      this.uploaded.update((s) => {
        const next = new Set(s);
        next.delete(card.id);
        return next;
      });
      this.catalog.forget(this.game(), card.expansionId);
      this.message.set({ text: `Foto de ${card.name} quitada.`, error: false });
      this.data.reload();
    } catch {
      this.message.set({ text: 'No se pudo quitar la foto.', error: true });
    } finally {
      this.busy.set(false);
    }
  }

  protected async bulk(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    const byNumber = new Map(this.cards().map((c) => [numberKey(c.number), c]));
    const jobs: { card: Card; file: File }[] = [];
    const unknown: string[] = [];
    for (const file of files) {
      // El número es lo primero del nombre: "251.jpg", "AD-1 Cooper Flagg.png", "v-25.webp", "012.jpg".
      const stem = file.name.replace(/\.[^.]+$/, '').trim().split(/[\s_]+/)[0] ?? '';
      const card = byNumber.get(numberKey(stem));
      if (card) jobs.push({ card, file });
      else unknown.push(file.name);
    }
    await this.run(jobs, unknown);
  }

  private async run(jobs: { card: Card; file: File }[], unknown: string[] = []): Promise<void> {
    if (!jobs.length) {
      if (unknown.length) this.message.set({ text: `Ninguna foto tiene un número de carta válido en el nombre.`, error: true });
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    this.done.set(0);
    this.total.set(jobs.length);
    const failed: string[] = [];
    const expansions = new Set<string>();
    for (const { card, file } of jobs) {
      try {
        await this.images.upload(this.game(), card.expansionId, card.id, file);
        expansions.add(card.expansionId);
        this.uploaded.update((s) => new Set(s).add(card.id));
      } catch {
        failed.push(card.number);
      }
      this.done.update((n) => n + 1);
    }
    for (const e of expansions) this.catalog.forget(this.game(), e);
    this.busy.set(false);
    const ok = jobs.length - failed.length;
    const parts = [`${ok} ${ok === 1 ? 'foto subida' : 'fotos subidas'}`];
    if (failed.length) parts.push(`fallaron: ${failed.join(', ')}`);
    if (unknown.length) parts.push(`sin número válido: ${unknown.slice(0, 5).join(', ')}${unknown.length > 5 ? '…' : ''}`);
    this.message.set({ text: parts.join(' · ') + '.', error: failed.length > 0 });
    this.data.reload();
  }
}
