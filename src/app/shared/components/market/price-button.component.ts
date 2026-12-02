import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { dustText, priceMode } from './market';

/**
 * Botón de precio de un anuncio (fase 13): perla con ✦ si te llega el polvo, «Te faltan N» si no, «1.400 · Editar»
 * si es tuyo. 40 px (44 en el móvil), a todo el ancho.
 */
@Component({
  selector: 'app-price-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (mode()) {
      @case ('buy') {
        <button type="button" class="pbtn pbtn--buy" [disabled]="busy()" [attr.aria-label]="'Comprar ' + name() + ' por ' + priceTxt() + ' de polvo'" (click)="pressed.emit()">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" /></svg>
          <span class="num">{{ priceTxt() }}</span>
        </button>
      }
      @case ('short') {
        <button type="button" class="pbtn pbtn--short" [attr.aria-label]="name() + ': ' + priceTxt() + ' de polvo, te faltan ' + shortTxt()" (click)="pressed.emit()">
          <span class="num dust">{{ priceTxt() }}</span> · Te faltan {{ shortTxt() }}
        </button>
      }
      @default {
        <button type="button" class="pbtn pbtn--own" [attr.aria-label]="'Tu anuncio de ' + name() + ' a ' + priceTxt() + ' de polvo: editar'" (click)="pressed.emit()">
          <span class="num dust">{{ priceTxt() }}</span> · Editar
        </button>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .pbtn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      min-height: 40px;
      padding: 0 10px;
      border-radius: 10px;
      border: 1px solid transparent;
      font: 700 13px var(--font-mono);
      white-space: nowrap;
      overflow: hidden;
      cursor: pointer;
      transition: background var(--dur-1), border-color var(--dur-1), transform var(--dur-1);

      &:active:not(:disabled) {
        transform: scale(0.98);
      }
      &:disabled {
        opacity: 0.6;
        cursor: default;
      }
      @media (max-width: 1023px) {
        min-height: 44px;
      }
    }
    .pbtn--buy {
      background: var(--accent);
      color: var(--bg);
    }
    .pbtn--short,
    .pbtn--own {
      background: none;
      border-color: var(--border);
      font: 600 12.5px var(--font-body);

      &:hover {
        background: var(--bg-elev-2);
      }
    }
    .pbtn--short {
      color: var(--text-dim);
    }
    .pbtn--own {
      color: var(--text);
    }
    .dust {
      color: var(--dust);
      font-family: var(--font-mono);
    }
  `,
})
export class PriceButtonComponent {
  readonly price = input.required<number>();
  readonly dust = input.required<number>();
  readonly mine = input(false);
  readonly name = input('');
  readonly busy = input(false);
  readonly pressed = output<void>();

  protected readonly mode = computed(() => priceMode(this.price(), this.dust(), this.mine()));
  protected readonly priceTxt = computed(() => dustText(this.price()));
  protected readonly shortTxt = computed(() => dustText(Math.max(0, this.price() - this.dust())));
}
