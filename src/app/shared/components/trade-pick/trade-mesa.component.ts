import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { CardSpreadComponent, SpreadCard } from '../card-spread/card-spread.component';
import { TradeBalanceComponent } from '../trade-balance/trade-balance.component';
import { MesaRowComponent } from './mesa-row.component';
import { TradeItem } from './trade-item';
import { itemsValue, mesaOk } from './trade-values';

export type MesaSide = 'get' | 'give';

/**
 * La mesa de Cambios en vertical (fase 13): Recibes → balance → Das → botón. Vacía, huecos discontinuos; regalo
 * permitido; pasado 2× el botón se bloquea. `sent` = «Esperando a <amigo>» con los dos abanicos y «Cancelar propuesta».
 */
@Component({
  selector: 'app-trade-mesa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardSpreadComponent, MesaRowComponent, TradeBalanceComponent],
  template: `
    @if (sent()) {
      <div class="sent">
        <span class="badge wait"><span class="pulse-dot" aria-hidden="true"></span>Esperando a {{ friend() }}</span>
        <div class="fans">
          <app-card-spread [cards]="spread(give())" [cardWidth]="54" still role="img" [attr.aria-label]="'Das ' + give().length" />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
          <app-card-spread [cards]="spread(get())" [cardWidth]="54" still role="img" [attr.aria-label]="'Recibes ' + get().length" />
        </div>
        <p class="dim small">Das {{ give().length }} · recibes {{ get().length }}. Te avisamos cuando responda; también lo verás en Cambios.</p>
        <button type="button" class="btn btn--line-danger btn--sm" [disabled]="busy()" (click)="cancel.emit()">Cancelar propuesta</button>
      </div>
    } @else {
      <div class="head">
        <b class="display">Tu propuesta a {{ friend() }}</b>
        @if (get().length || give().length) {
          <button type="button" class="btn btn--ghost btn--sm" (click)="clear.emit()">Vaciar</button>
        }
      </div>

      <div class="side-h">
        <span class="eyebrow"><span class="av" aria-hidden="true">{{ friend().slice(0, 1).toUpperCase() }}</span>Recibes · {{ get().length }}</span>
        <span class="num dim">✦ {{ fmt(getValue()) }}</span>
      </div>
      @for (c of get(); track c.id) {
        <app-mesa-row [item]="c" (remove)="remove.emit({ side: 'get', id: c.id })" />
      } @empty {
        <button type="button" class="slot" (click)="pick.emit('get')">Elige en «Te puede dar»</button>
      }

      <app-trade-balance class="bal" [give]="giveValue()" [get]="getValue()" />

      <div class="side-h">
        <span class="eyebrow"><span class="av av--me" aria-hidden="true">T</span>Das · {{ give().length }}</span>
        <span class="num dim">✦ {{ fmt(giveValue()) }}</span>
      </div>
      @for (c of give(); track c.id) {
        <app-mesa-row [item]="c" (remove)="remove.emit({ side: 'give', id: c.id })" />
      } @empty {
        <button type="button" class="slot" (click)="pick.emit('give')">Elige en «Le puedes dar»</button>
      }

      @if (canSend()) {
        <button type="button" class="btn btn--primary go" [disabled]="busy()" (click)="send.emit()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
          {{ busy() ? 'Enviando…' : 'Proponer cambio' }}
        </button>
      } @else {
        <button type="button" class="btn btn--ghost go" disabled>{{ blockedText() }}</button>
      }
      <p class="faint small center">Solo repetidas: cada uno se queda al menos con una copia.</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }
    .dim {
      color: var(--text-dim);
    }
    .faint {
      color: var(--text-faint);
    }
    .small {
      font-size: 12px;
      margin: 0;
    }
    .center {
      text-align: center;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;

      .display {
        font-size: 16px;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
    .side-h {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;

      .eyebrow {
        display: flex;
        align-items: center;
        gap: 6px;
      }
    }
    .av {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--bg-elev-3);
      color: var(--text);
      font: 700 9px var(--font-display);
      letter-spacing: 0;

      &--me {
        box-shadow: 0 0 0 1.5px var(--dust);
      }
    }
    .slot {
      min-height: 48px;
      border-radius: 12px;
      border: 1px dashed var(--border);
      background: none;
      color: var(--text-faint);
      font-size: 12.5px;
      cursor: pointer;

      &:hover {
        color: var(--text-dim);
        border-color: var(--text-faint);
      }
    }
    .bal {
      padding: 6px 0;
    }
    .go {
      min-height: 52px;
      margin-top: 4px;
      gap: 8px;
    }
    .sent {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 6px 0;
      text-align: center;

      .dim {
        font-size: 13px;
      }
    }
    .wait {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgb(91 200 245 / 0.12);
      color: var(--accent-2);
    }
    .fans {
      display: flex;
      align-items: center;
      gap: 14px;
      color: var(--text-faint);

      app-card-spread {
        width: 110px;
      }
    }
  `,
})
export class TradeMesaComponent {
  readonly friend = input.required<string>();
  readonly get = input.required<readonly TradeItem[]>();
  readonly give = input.required<readonly TradeItem[]>();
  readonly sent = input(false);
  readonly busy = input(false);
  readonly remove = output<{ side: MesaSide; id: string }>();
  readonly pick = output<MesaSide>();
  readonly clear = output<void>();
  readonly send = output<void>();
  readonly cancel = output<void>();

  protected readonly getValue = computed(() => itemsValue(this.get()));
  protected readonly giveValue = computed(() => itemsValue(this.give()));
  protected readonly ok = computed(() => mesaOk(this.giveValue(), this.getValue()));
  protected readonly canSend = computed(() => (this.get().length > 0 || this.give().length > 0) && this.ok());
  protected readonly blockedText = computed(() =>
    !this.get().length && !this.give().length ? 'Elige cartas para proponer' : 'Equilibra el cambio para enviarlo',
  );

  protected spread(items: readonly TradeItem[]): SpreadCard[] {
    return items.slice(0, 3).map((c) => ({ key: c.id, card: c, tier: c.tier }));
  }
  protected fmt(n: number): string {
    return n.toLocaleString('es-ES');
  }
}
