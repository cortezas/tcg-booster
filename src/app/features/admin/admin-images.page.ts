import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { DropdownComponent } from '../../shared/components/dropdown/dropdown.component';

import { CardImagesService, backId } from '../../core/data/card-images.service';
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
/** Qué cara se sube: la de delante o el dorso (`<id>__back`). */
type Side = 'front' | 'back';

/** Clave para casar el nombre del archivo con el número de carta: sin mayúsculas, guiones ni ceros a la izquierda. */
export function numberKey(n: string): string {
  return n.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(^|[A-Z])0+(?=\d)/g, '$1');
}

/**
 * Admin → Imágenes (WWE, Topps NBA): subir la foto de cada carta. Toca una carta para subir la suya, o elige varias
 * fotos a la vez nombradas con el número de la carta ("12.jpg", "226.webp") y se asignan solas a la expansión elegida.
 * La foto subida manda sobre la de CardSight, así que también sirve para sustituir esas; al quitarla vuelve la de CardSight.
 * Pegar: copia una imagen en otra web (clic derecho → Copiar imagen) y Ctrl+V la sube a la carta marcada (la del ratón
 * o la primera de la lista) y salta a la siguiente. «Detrás» sube el dorso de cada carta (la ficha lo enseña al girarla).
 */
@Component({
  selector: 'app-admin-images-page',
  imports: [RouterLink, DropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:paste)': 'onPaste($event)' },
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

      <div class="chip-row" role="group" aria-label="Cara de la carta">
        <button type="button" class="chip" [class.active]="side() === 'front'" [attr.aria-pressed]="side() === 'front'" [disabled]="busy()" (click)="pickSide('front')">Delante</button>
        <button type="button" class="chip" [class.active]="side() === 'back'" [attr.aria-pressed]="side() === 'back'" [disabled]="busy()" (click)="pickSide('back')">Detrás (dorso)</button>
      </div>

      <p class="muted small intro">
        Se guardan en un almacenamiento privado: solo las ven los usuarios con cuenta.
        <strong>Lo más rápido:</strong> en otra web, clic derecho en la carta → «Copiar imagen» y aquí <span class="num">Ctrl+V</span>:
        va a la carta marcada (pasa el ratón por encima para elegir otra) y salta sola a la siguiente.
        También puedes subir muchas de golpe nombrando cada foto con el número de la carta (<span class="num">12.jpg</span>,
        <span class="num">BT-3.jpg</span>).
        @if (side() === 'front') { Tu foto sustituye a la de CardSight; si la quitas, vuelve la de CardSight. }
        @else { El dorso se ve en la ficha al girar la carta. }
      </p>

      <label class="btn btn--primary bulk" [class.busy]="busy()">
        <input type="file" accept="image/*" multiple class="visually-hidden" [disabled]="busy()" (change)="bulk($event)" />
        {{ busy() ? progressText() : side() === 'back' ? 'Subir varios dorsos por número' : 'Subir varias por número' }}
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
            {{ side() === 'back' ? 'Sin dorso' : 'Sin foto' }} <span class="num">{{ count().none }}</span>
          </button>
          @if (side() === 'front' && count().cardsight) {
            <button type="button" class="chip" [class.active]="filter() === 'cardsight'" [attr.aria-pressed]="filter() === 'cardsight'" (click)="filter.set('cardsight')">
              De CardSight <span class="num">{{ count().cardsight }}</span>
            </button>
          }
          <button type="button" class="chip" [class.active]="filter() === 'own'" [attr.aria-pressed]="filter() === 'own'" (click)="filter.set('own')">
            {{ side() === 'back' ? 'Con dorso' : 'Tuyas' }} <span class="num">{{ count().own }}</span>
          </button>
          <button type="button" class="chip" [class.active]="filter() === 'all'" [attr.aria-pressed]="filter() === 'all'" (click)="filter.set('all')">
            Todas <span class="num">{{ cards().length }}</span>
          </button>
        </div>
        @if (target(); as t) {
          <div class="paste-bar" role="status">
            <span>Pegar {{ side() === 'back' ? 'el dorso' : 'la foto' }} en <strong>#{{ t.number }} {{ t.name }}</strong></span>
            <span class="kbd num">Ctrl+V</span>
            @if (canReadClipboard) {
              <button type="button" class="btn btn--ghost btn--s" [disabled]="busy()" (click)="pasteButton()">Pegar</button>
            }
          </div>
        }
        <ul class="grid">
          @for (c of shown(); track c.id) {
            <li (mouseenter)="targetId.set(c.id)" (focusin)="targetId.set(c.id)">
              @let src = source(c);
              @let what = side() === 'back' ? 'el dorso' : 'la foto';
              <label class="cell" [class.cell--target]="target()?.id === c.id" [attr.aria-label]="(src === 'none' ? 'Subir ' : 'Cambiar ') + what + ' de ' + c.name + ', número ' + c.number">
                <input type="file" accept="image/*" class="visually-hidden" [disabled]="busy()" (change)="one(c, $event)" />
                @if (side() === 'back') {
                  <img [src]="c.imageBack || c.imageSmall" [class.ghost]="src === 'none'" alt="" loading="lazy" decoding="async" />
                } @else {
                  <img [src]="c.imageSmall" alt="" loading="lazy" decoding="async" />
                }
                <span class="num-tag num">#{{ c.number }}</span>
                @if (src === 'own') { <span class="badge badge--complete">{{ side() === 'back' ? 'Dorso' : 'Tuya' }}</span> }
                @if (src === 'cardsight') { <span class="badge">CardSight</span> }
              </label>
              @if (src === 'own') {
                <button type="button" class="remove" [disabled]="busy()" [attr.aria-label]="'Quitar ' + what + ' de ' + c.name" (click)="removePhoto(c)">Quitar</button>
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
    .cell--target {
      outline: 3px solid var(--accent-2);
      outline-offset: 2px;
    }
    .cell img.ghost {
      opacity: 0.35;
      filter: grayscale(1);
    }
    .num-tag {
      position: absolute;
      right: 6px;
      top: 6px;
      padding: 1px 6px;
      border-radius: 6px;
      background: rgb(0 0 0 / 0.7);
      color: #fff;
      font-size: 0.7rem;
    }
    .paste-bar {
      position: sticky;
      top: 8px;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--bg-elev-2);
      border: 1px solid var(--accent-2);
      font-size: 0.85rem;
    }
    .kbd {
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--bg);
      color: var(--text-dim);
      font-size: 0.75rem;
    }
  `,
})
export class AdminImagesPage {
  private readonly catalog = inject(CatalogService);
  private readonly images = inject(CardImagesService);

  protected readonly games = PHOTO_GAMES;
  protected readonly game = signal<PhotoGame>('wwe');
  protected readonly filter = signal<Filter>('missing');
  protected readonly side = signal<Side>('front');
  /** Carta a la que va lo que se pegue: la del ratón / foco; si no, la primera de la lista. */
  protected readonly targetId = signal<string | null>(null);
  protected readonly target = computed<Card | null>(() => {
    const list = this.shown();
    return list.find((c) => c.id === this.targetId()) ?? list[0] ?? null;
  });
  /** Botón «Pegar» (lee el portapapeles sin teclado); no existe en todos los navegadores. */
  protected readonly canReadClipboard = typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function';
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

  protected pickSide(side: Side): void {
    this.side.set(side);
    if (side === 'back' && this.filter() === 'cardsight') this.filter.set('missing');
    this.targetId.set(null);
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
  /** Id con el que se guarda la imagen de la cara elegida. */
  private key(c: Card): string {
    return this.side() === 'back' ? backId(c.id) : c.id;
  }
  protected source(c: Card): Source {
    if (this.uploaded().has(this.key(c))) return 'own';
    if (this.side() === 'back') return c.imageBack ? 'own' : 'none';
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
      const key = this.key(card);
      await this.images.remove(this.game(), card.expansionId, key);
      this.uploaded.update((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
      this.catalog.forget(this.game(), card.expansionId);
      this.message.set({ text: `${this.side() === 'back' ? 'Dorso' : 'Foto'} de ${card.name} quitad${this.side() === 'back' ? 'o' : 'a'}.`, error: false });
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
        const key = this.key(card);
        await this.images.upload(this.game(), card.expansionId, key, file);
        expansions.add(card.expansionId);
        this.uploaded.update((s) => new Set(s).add(key));
      } catch {
        failed.push(card.number);
      }
      this.done.update((n) => n + 1);
    }
    for (const e of expansions) this.catalog.forget(this.game(), e);
    this.busy.set(false);
    const ok = jobs.length - failed.length;
    const parts =
      jobs.length === 1 && ok === 1
        ? [`Subida a #${jobs[0].card.number} ${jobs[0].card.name}`]
        : [`${ok} ${ok === 1 ? 'foto subida' : 'fotos subidas'}`];
    if (failed.length) parts.push(`fallaron: ${failed.join(', ')}`);
    if (unknown.length) parts.push(`sin número válido: ${unknown.slice(0, 5).join(', ')}${unknown.length > 5 ? '…' : ''}`);
    this.message.set({ text: parts.join(' · ') + '.', error: failed.length > 0 });
    this.data.reload();
  }

  // ── Pegar (Ctrl+V o botón) ──

  protected onPaste(event: ClipboardEvent): void {
    const el = event.target;
    if (el instanceof Element && el.closest('input[type="text"], input[type="search"], textarea, [contenteditable]')) return;
    const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
    event.preventDefault();
    void this.pasteFile(file ?? null);
  }

  protected async pasteButton(): Promise<void> {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return this.pasteFile(new File([await item.getType(type)], 'pegada', { type }));
      }
      await this.pasteFile(null);
    } catch {
      this.message.set({ text: 'El navegador no ha dejado leer el portapapeles. Prueba con Ctrl+V.', error: true });
    }
  }

  private async pasteFile(file: File | null): Promise<void> {
    if (this.busy()) return;
    const card = this.target();
    if (!card) return;
    if (!file) {
      this.message.set({ text: 'No hay ninguna imagen copiada: en la otra web, clic derecho en la carta → «Copiar imagen».', error: true });
      return;
    }
    // La siguiente de la lista (en «Sin foto» la actual desaparece al subirla).
    const list = this.shown();
    const next = list[list.findIndex((c) => c.id === card.id) + 1] ?? null;
    await this.run([{ card, file }]);
    this.targetId.set(next?.id ?? null);
  }
}
