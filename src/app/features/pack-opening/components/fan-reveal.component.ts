import { ChangeDetectionStrategy, Component, computed, HostListener, inject, input, output, signal } from '@angular/core';

import { tierScore } from '../../../core/models';
import { backVariant, CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { RarityFxComponent } from './rarity-fx.component';
import { FX_ENTRY, FX_REVEAL_MS } from './rarity-fx';
import { RevealItem } from './reveal-item';

/**
 * Apertura en abanico (fase 8, opción "Elegir el orden" en Ajustes): las cartas boca abajo en abanico y tú eliges cuál
 * revelar. La tocada sube, se revela en grande con su firma y queda boca arriba en el abanico. Las de ultra o mejor
 * laten por el borde con su color y las raras/holo tienen el borde algo más claro; no se dice cuál es cuál.
 */
@Component({
  selector: 'app-fan-reveal',
  imports: [HoloCardComponent, CardBackComponent, RarityFxComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="count num" aria-live="polite">{{ upCount() }} de {{ items().length }} reveladas</p>

    <div class="focus">
      @if (focused(); as f) {
        @for (k of [focusKey()]; track k) {
          <div class="focus__card" [attr.data-tier]="f.item.pulled.tier">
            <app-rarity-fx layer="back" [tier]="f.item.pulled.tier" phase="reveal" />
            <div class="focus__entry" [attr.data-entry]="entryOf(f.item)">
              <app-holo-card [card]="f.item.pulled.card" [tier]="f.item.pulled.tier" [reverse]="f.item.pulled.reverse" [interactive]="true" highRes />
            </div>
            @if (f.item.isNew) { <span class="badge-new">¡NUEVA!</span> }
            <app-rarity-fx layer="front" [tier]="f.item.pulled.tier" phase="reveal" />
          </div>
          <p class="focus__name">
            <strong>{{ f.item.pulled.card.name }}</strong>
            <span class="focus__rarity" [attr.data-tier]="f.item.pulled.tier">{{ f.item.pulled.card.rarity | rarityLabel }}@if (f.item.pulled.reverse) { · holo inverso }</span>
          </p>
        }
      } @else {
        <p class="focus__hint muted">Toca una carta para revelarla. Tú eliges el orden.</p>
      }
    </div>

    <div class="fan" role="group" aria-label="Cartas del sobre">
      @for (c of cards(); track c.i) {
        <button
          type="button"
          class="fan__card"
          [class.is-up]="c.up"
          [class.is-focus]="c.focus"
          [attr.data-tier]="c.up ? c.item.pulled.tier : null"
          [style.--a]="c.a + 'deg'"
          [attr.aria-label]="c.up ? c.item.pulled.card.name + ', ' + (c.item.pulled.card.rarity | rarityLabel) : 'Carta ' + (c.i + 1) + ', boca abajo. Toca para revelarla'"
          (click)="tap(c.i)"
        >
          @if (c.up) {
            <img [src]="c.item.pulled.card.imageSmall" alt="" draggable="false" />
          } @else {
            <app-card-back [gameId]="gameId()" [variant]="variantOf(c.item)" />
          }
        </button>
      }
    </div>

    <button type="button" class="btn btn--primary next" (click)="allUp() ? finished.emit() : revealAll()">
      {{ allUp() ? 'Ver el resumen' : 'Revelar el resto' }}
    </button>
  `,
  styleUrl: './fan-reveal.component.scss',
})
export class FanRevealComponent {
  private readonly feedback = inject(FeedbackService);
  readonly items = input.required<RevealItem[]>();
  readonly gameId = input<string>();
  readonly finished = output<void>();

  protected readonly up = signal<ReadonlySet<number>>(new Set());
  protected readonly focus = signal<number>(-1);
  /** Cambia en cada revelado para recrear las capas (las animaciones de una vez vuelven a empezar). */
  protected readonly focusKey = signal(0);
  /** Solo la que se acaba de revelar lleva la entrada animada; volver a tocar una ya revelada solo la enseña. */
  private readonly entering = signal(-1);

  protected readonly upCount = computed(() => this.up().size);
  protected readonly allUp = computed(() => this.up().size >= this.items().length);
  protected readonly focused = computed(() => {
    const i = this.focus();
    const item = this.items()[i];
    return item ? { i, item } : null;
  });

  protected readonly cards = computed(() => {
    const items = this.items();
    const n = items.length;
    const up = this.up();
    return items.map((item, i) => {
      const s = tierScore(item.pulled.tier);
      return {
        i,
        item,
        up: up.has(i),
        focus: this.focus() === i,
        a: Math.round((i - (n - 1) / 2) * 7.5 * 10) / 10,
        // Pista sin spoiler: ultra o mejor laten con su color; rara y holo, borde algo más claro.
        omen: s >= tierScore('ultra') ? 'hit' : s >= tierScore('rare') ? 'warm' : 'none',
      };
    });
  });

  protected variantOf(item: RevealItem): string | null {
    return backVariant(item.pulled.card);
  }

  protected entryOf(item: RevealItem): string | null {
    if (this.entering() !== this.focus()) return null;
    const entry = FX_ENTRY[item.pulled.tier];
    return entry === 'flip' ? 'pop' : entry;
  }

  protected tap(i: number): void {
    if (this.up().has(i)) {
      this.focus.set(i);
      this.entering.set(-1);
      this.focusKey.update((k) => k + 1);
      return;
    }
    const item = this.items()[i];
    this.up.update((s) => new Set(s).add(i));
    this.focus.set(i);
    this.entering.set(i);
    this.focusKey.update((k) => k + 1);
    this.feedback.reveal(item.pulled.tier);
    this.feedback.song(item.pulled.card.vinyl?.preview);
    setTimeout(() => this.entering() === i && this.entering.set(-1), FX_REVEAL_MS[item.pulled.tier]);
  }

  /** Revela todas las que faltan; se enseña la mejor. */
  protected revealAll(): void {
    const items = this.items();
    const all = new Set(items.map((_, i) => i));
    const best = items.reduce((b, it, i) => (tierScore(it.pulled.tier) > tierScore(items[b].pulled.tier) ? i : b), 0);
    this.up.set(all);
    this.focus.set(best);
    this.entering.set(best);
    this.focusKey.update((k) => k + 1);
    this.feedback.reveal(items[best].pulled.tier);
    this.feedback.song(items[best].pulled.card.vinyl?.preview);
  }

  /** Teclado: Espacio/Intro revela la siguiente de izquierda a derecha (o acaba). */
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return;
    // También con la tecla mantenida: si no, cada repetición de Espacio desplaza la pantalla.
    e.preventDefault();
    if (e.repeat) return;
    const next = this.items().findIndex((_, i) => !this.up().has(i));
    if (next >= 0) this.tap(next);
    else this.finished.emit();
  }
}
