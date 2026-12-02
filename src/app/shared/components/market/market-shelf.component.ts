import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';

import { HoloCardComponent } from '../holo-card/holo-card.component';
import { ListingView, dustText } from './market';

export interface ShelfTab {
  key: string;
  label: string;
  /** Texto corto para el móvil (si no, el mismo `label`). */
  short?: string;
  items: readonly ListingView[];
}

/**
 * Estante destacado del Mercadillo (fase 13): segmento (Te faltan y están a la venta · Chollos · Recién puestas) con
 * contador y una fila horizontal de cartas de 118 px (98 en el móvil) con el vendedor y el precio. Las pestañas
 * vacías no salen; si están todas vacías, no sale nada.
 */
@Component({
  selector: 'app-market-shelf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HoloCardComponent],
  template: `
    @if (visible().length) {
      @let cur = current();
      <section class="shelf" aria-label="Destacadas">
        <div class="segment" role="tablist" aria-label="Destacadas">
          @for (t of visible(); track t.key) {
            <button type="button" role="tab" class="segment__b" [class.on]="t.key === cur?.key" [attr.aria-selected]="t.key === cur?.key" (click)="active.set(t.key)">
              <span class="lg">{{ t.label }}</span><span class="sm">{{ t.short ?? t.label }}</span>
              <span class="n">{{ t.items.length }}</span>
            </button>
          }
        </div>
        <ul class="row" role="tabpanel">
          @for (l of cur?.items ?? []; track l.id; let i = $index) {
            <li class="pair-in" [style.--d]="i * 30 + 'ms'">
              <button type="button" class="it" [attr.aria-label]="l.name + ', ' + price(l.price) + ' de polvo, vende ' + (l.mine ? 'tú' : l.seller)" (click)="open.emit(l)">
                <app-holo-card [card]="l" [tier]="l.tier" [reverse]="l.reverse" [gyro]="false" [interactive]="false" />
                <span class="meta">
                  <span class="av" aria-hidden="true">{{ l.mine ? 'T' : l.seller.slice(0, 1).toUpperCase() }}</span>
                  <span class="num dust">✦ {{ price(l.price) }}</span>
                </span>
              </button>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .shelf {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 16px 20px 18px;
      border-radius: 20px;
      border: 1px solid var(--border-soft);
      background:
        radial-gradient(60% 120% at 0 0, rgb(244 241 234 / 0.06), transparent 60%),
        var(--bg-elev);
      box-shadow: var(--lift);

      .segment {
        align-self: flex-start;
      }

      // Móvil: todo dentro del marco (segmento a lo ancho y la fila con su margen interior).
      @media (max-width: 1023px) {
        padding: 12px;
        gap: 12px;
        border-radius: 18px;

        .segment {
          align-self: stretch;
          display: flex;

          .segment__b {
            flex: 1 1 auto;
            padding: 0 10px;
          }
        }
      }
    }
    .sm {
      display: none;
    }
    @media (max-width: 1023px) {
      .lg {
        display: none;
      }
      .sm {
        display: inline;
      }
    }
    .row {
      display: flex;
      gap: 14px;
      margin: 0;
      padding: 4px 2px 6px;
      list-style: none;
      overflow-x: auto;
      scrollbar-width: thin;
      scroll-snap-type: x proximity;

      @media (max-width: 1023px) {
        gap: 10px;
        padding: 4px 2px 2px;
        scrollbar-width: none;
      }
    }
    li {
      flex: none;
      width: 118px;
      scroll-snap-align: start;

      @media (max-width: 1023px) {
        width: 98px;
      }
    }
    .it {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;

      app-holo-card {
        transition: translate var(--dur-2) var(--ease-out);
      }
      &:hover app-holo-card {
        translate: 0 -4px;
      }
      &:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 4px;
        border-radius: 6px;
      }
    }
    .meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .av {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--bg-elev-3);
      font: 700 9px var(--font-display);
    }
    .dust {
      color: var(--dust);
      font-size: 12px;
      font-weight: 700;
    }
  `,
})
export class MarketShelfComponent {
  readonly tabs = input.required<readonly ShelfTab[]>();
  readonly open = output<ListingView>();

  protected readonly visible = computed(() => this.tabs().filter((t) => t.items.length));
  protected readonly active = linkedSignal<string | null>(() => this.visible()[0]?.key ?? null);
  protected readonly current = computed(() => this.visible().find((t) => t.key === this.active()) ?? this.visible()[0] ?? null);
  protected price(n: number): string {
    return dustText(n);
  }
}
