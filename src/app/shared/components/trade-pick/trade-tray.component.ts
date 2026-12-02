import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { CardSpreadComponent, SpreadCard } from '../card-spread/card-spread.component';
import { TradeItem } from './trade-item';
import { balancePos, itemsValue, mesaOk } from './trade-values';

/**
 * Bandeja del modo cambio en el móvil (fase 13), 60 px flotando sobre las pestañas: mini abanico, «Recibes 2 · Das 1»,
 * balance de 6 px y «Ver mesa» (abre la mesa en una hoja). Enviada: «Propuesta enviada · esperando a <amigo>».
 */
@Component({
  selector: 'app-trade-tray',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardSpreadComponent],
  template: `
    @if (sent()) {
      <div class="tray" role="status">
        <span class="pulse-dot" aria-hidden="true"></span>
        <span class="t"><b>Propuesta enviada</b><span class="dim"> · esperando a {{ friend() }}</span></span>
        <button type="button" class="btn btn--line-danger btn--sm" [disabled]="busy()" (click)="cancel.emit()">Cancelar</button>
      </div>
    } @else {
      <button type="button" class="tray" aria-label="Abrir la mesa de cambio" (click)="openMesa.emit()">
        <span class="fan" aria-hidden="true">
          @if (fanCards().length) { <app-card-spread [cards]="fanCards()" [cardWidth]="26" still /> }
        </span>
        <span class="t col">
          <b>Recibes {{ get().length }} · Das {{ give().length }}</b>
          <span class="bal" [class.over]="!ok()" aria-hidden="true"><i [style.left.%]="pos()"></i><s></s></span>
        </span>
        <span class="btn btn--primary btn--sm go">
          Ver mesa
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
        </span>
      </button>
    }
  `,
  styles: `
    :host {
      position: fixed;
      left: 10px;
      right: 10px;
      bottom: calc(var(--tabbar-h, 64px) + 12px + env(safe-area-inset-bottom));
      z-index: 60;
      display: block;
    }
    .tray {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-height: 60px;
      padding: 8px 8px 8px 12px;
      border-radius: 18px;
      border: 1px solid #3a4158;
      background: rgb(35 40 56 / 0.96);
      box-shadow: 0 16px 40px rgb(0 0 0 / 0.55);
      backdrop-filter: blur(12px);
      color: var(--text);
      text-align: left;
      font: inherit;
      animation: pair-in 0.3s var(--ease-out);
    }
    button.tray {
      cursor: pointer;
    }
    .fan {
      flex: none;
      width: 52px;
      display: flex;
      justify-content: center;
    }
    .t {
      flex: 1;
      min-width: 0;
      font-size: 13px;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .dim {
      color: var(--text-dim);
    }
    .bal {
      position: relative;
      display: block;
      height: 6px;
      border-radius: 3px;
      background: linear-gradient(90deg, var(--bg-elev-3) 0 66.6%, rgb(255 122 122 / 0.28) 66.6% 100%);

      i {
        position: absolute;
        top: 50%;
        width: 12px;
        height: 12px;
        margin: -6px 0 0 -6px;
        border-radius: 50%;
        background: var(--accent);
        box-shadow: 0 0 0 2px rgb(35 40 56);
        transition: left var(--dur-3) var(--ease-out);
      }
      &.over i {
        background: var(--danger);
      }
    }
    .go {
      flex: none;
      gap: 6px;
      pointer-events: none;
    }
    @media (min-width: 1024px) {
      :host {
        display: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .tray {
        animation: none;
      }
    }
  `,
})
export class TradeTrayComponent {
  readonly friend = input.required<string>();
  readonly get = input.required<readonly TradeItem[]>();
  readonly give = input.required<readonly TradeItem[]>();
  readonly sent = input(false);
  readonly busy = input(false);
  readonly openMesa = output<void>();
  readonly cancel = output<void>();

  private readonly getValue = computed(() => itemsValue(this.get()));
  private readonly giveValue = computed(() => itemsValue(this.give()));
  protected readonly ok = computed(() => mesaOk(this.giveValue(), this.getValue()));
  protected readonly pos = computed(() => balancePos(this.giveValue(), this.getValue()));
  protected readonly fanCards = computed((): SpreadCard[] =>
    [...this.get(), ...this.give()].slice(0, 3).map((c) => ({ key: c.id, card: c, tier: c.tier })),
  );
}
