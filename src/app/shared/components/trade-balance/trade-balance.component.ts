import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { MAX_TRADE_RATIO } from '../../../core/social/trade-balance';

/** A partir de aquí se avisa «Cerca del límite». */
const NEAR = 1.6;
/** La pista llega a 3× (de 2× a 3× es el tramo prohibido). */
const TRACK_MAX = 3;

/** Texto del balance (puro, para los tests y el `aria-label`). */
export function balanceText(give: number, get: number, asker: string | null): string {
  if (give <= 0 && get <= 0) return 'Elige cartas para ver si el cambio es justo';
  if (get <= 0) return 'Es un regalo: no se pide nada a cambio';
  const ratio = give > 0 ? get / give : Infinity;
  if (ratio > MAX_TRADE_RATIO) return asker ? `${asker} pide más del doble de lo que da` : 'Pides más del doble de lo que das';
  const x = ratio.toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + '×';
  const tail = asker ? `${asker} pide ${x} lo que da` : `pides ${x} lo que das`;
  return (ratio >= NEAR ? 'Cerca del límite · ' : 'Cambio justo · ') + tail;
}

/**
 * Balance de un cambio (rediseño fase 12): pista de 0× a 3× con el tramo prohibido desde 2× y su tope rojo, y el
 * marcador en «lo que se pide / lo que se da». Regalar (pedir 0) siempre vale. El texto dice el ratio, no solo el color.
 */
@Component({
  selector: 'app-trade-balance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-over]': 'over()' },
  template: `
    <div class="bal" aria-hidden="true">
      <i [style.left.%]="pos()"></i>
      <s></s>
    </div>
    <p class="bal__txt">{{ text() }}</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 8px;
      min-width: 0;
    }
    .bal {
      position: relative;
      height: 8px;
      border-radius: 4px;
      background: linear-gradient(90deg, var(--bg-elev-3) 0 66.6%, rgb(255 122 122 / 0.28) 66.6% 100%);
    }
    .bal i {
      position: absolute;
      top: 50%;
      width: 16px;
      height: 16px;
      margin: -8px 0 0 -8px;
      border-radius: 50%;
      background: var(--accent);
      box-shadow:
        0 0 0 3px var(--bg-elev),
        0 2px 8px rgb(0 0 0 / 0.5);
      transition: left var(--dur-3) var(--ease-out);
    }
    .bal s {
      position: absolute;
      top: -4px;
      bottom: -4px;
      left: 66.6%;
      width: 2px;
      border-radius: 1px;
      background: var(--danger);
    }
    :host(.is-over) .bal i {
      background: var(--danger);
    }
    .bal__txt {
      margin: 0;
      font-size: 12px;
      line-height: 1.35;
      color: var(--text-dim);
      text-align: center;
    }
    :host(.is-over) .bal__txt {
      color: var(--danger-text);
      font-weight: 600;
    }
    @media (prefers-reduced-motion: reduce) {
      .bal i {
        transition: none;
      }
    }
  `,
})
export class TradeBalanceComponent {
  /** Valor de lo que se da (quien propone). */
  readonly give = input.required<number>();
  /** Valor de lo que se pide. */
  readonly get = input.required<number>();
  /** Quién pide: `null` = tú («pides … lo que das»); un nombre = el amigo («dani pide … lo que da»). */
  readonly asker = input<string | null>(null);

  private readonly ratio = computed(() => {
    const r = this.get();
    if (r <= 0) return 0;
    return this.give() > 0 ? r / this.give() : Infinity;
  });
  protected readonly over = computed(() => this.ratio() > MAX_TRADE_RATIO);
  protected readonly pos = computed(() => Math.min(98, Math.max(2, (Math.min(this.ratio(), TRACK_MAX) / TRACK_MAX) * 100)));
  protected readonly text = computed(() => balanceText(this.give(), this.get(), this.asker()));
}
