import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';

import { NgTemplateOutlet } from '@angular/common';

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
/** Tope de polvo en un cambio (el mismo que en el servidor). */
export const MAX_DUST = 5_000_000;

/** «12.500», «12500», «12 500» → 12500 (solo dígitos; tope `MAX_DUST`). */
export function parseDust(v: string): number {
  const n = Number(String(v).replace(/\D/g, '').slice(0, 9));
  return Number.isFinite(n) ? Math.min(n, MAX_DUST) : 0;
}

/** 1.000 (con punto también en 4 cifras, como el resto del polvo de la app). */
function fmtDust(n: number): string {
  return n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
}

@Component({
  selector: 'app-trade-mesa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardSpreadComponent, MesaRowComponent, NgTemplateOutlet, TradeBalanceComponent],
  template: `
    @if (sent()) {
      <div class="sent">
        <span class="badge wait"><span class="pulse-dot" aria-hidden="true"></span>Esperando a {{ friend() }}</span>
        <div class="fans">
          <app-card-spread [cards]="spread(give())" [cardWidth]="54" still role="img" [attr.aria-label]="'Das ' + give().length" />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
          <app-card-spread [cards]="spread(get())" [cardWidth]="54" still role="img" [attr.aria-label]="'Recibes ' + get().length" />
        </div>
        <p class="dim small">
          Das {{ give().length }}@if (giveDust()) { + ✦ {{ fmt(giveDust()) }} } · recibes {{ get().length }}@if (getDust()) { + ✦ {{ fmt(getDust()) }} }.
          Te avisamos cuando responda; también lo verás en Cambios.
        </p>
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
        <span class="side-r">
          @if (dustEnabled() && !getDust() && editing() !== 'get') {
            <button type="button" class="dust-add" (click)="startDust('get')" [attr.aria-label]="'Pedir polvo a ' + friend()">+ Polvo</button>
          }
          <span class="num dim">✦ {{ fmt(getValue()) }}</span>
        </span>
      </div>
      @for (c of get(); track c.id) {
        <app-mesa-row [item]="c" (remove)="remove.emit({ side: 'get', id: c.id })" />
      } @empty {
        <button type="button" class="slot" (click)="pick.emit('get')">Elige en «Te puede dar»</button>
      }
      <ng-container *ngTemplateOutlet="dustRow; context: { side: 'get', amount: getDust() }" />

      <app-trade-balance class="bal" [give]="giveValue()" [get]="getValue()" />

      <div class="side-h">
        <span class="eyebrow"><span class="av av--me" aria-hidden="true">T</span>Das · {{ give().length }}</span>
        <span class="side-r">
          @if (dustEnabled() && !giveDust() && editing() !== 'give') {
            <button type="button" class="dust-add" (click)="startDust('give')" aria-label="Dar polvo">+ Polvo</button>
          }
          <span class="num dim">✦ {{ fmt(giveValue()) }}</span>
        </span>
      </div>
      @for (c of give(); track c.id) {
        <app-mesa-row [item]="c" (remove)="remove.emit({ side: 'give', id: c.id })" />
      } @empty {
        <button type="button" class="slot" (click)="pick.emit('give')">Elige en «Le puedes dar»</button>
      }
      <ng-container *ngTemplateOutlet="dustRow; context: { side: 'give', amount: giveDust() }" />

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

    <ng-template #dustRow let-side="side" let-amount="amount">
      @if (editing() === side) {
        <form class="dust-edit" (submit)="$event.preventDefault(); confirmDust()">
          <label class="dust-edit__l" [attr.for]="'dust-' + side">{{ side === 'give' ? 'Polvo que das' : 'Polvo que pides' }}</label>
          <div class="dust-edit__row">
            <span class="dust-edit__ico" aria-hidden="true">✦</span>
            <input
              [id]="'dust-' + side"
              class="dust-edit__in num"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              [value]="draft()"
              (input)="setDraft($any($event.target).value)"
              (keydown.escape)="editing.set(null)"
            />
            <button type="submit" class="btn btn--primary btn--sm" [disabled]="!draftOk()">Añadir</button>
            <button type="button" class="dust-line__x" (click)="editing.set(null)" aria-label="Cancelar">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <div class="chip-row dust-edit__chips">
            @for (q of QUICK; track q) {
              <button type="button" class="chip" (click)="setDraft(String(q))">{{ fmt(q) }}</button>
            }
          </div>
          @if (side === 'give' && draftNum() > myDust()) {
            <p class="dust-edit__err small" role="alert">Solo tienes ✦ {{ fmt(myDust()) }}.</p>
          } @else if (side === 'give') {
            <p class="faint small">Tienes ✦ {{ fmt(myDust()) }}. Se paga cuando {{ friend() }} acepte.</p>
          } @else {
            <p class="faint small">Lo paga {{ friend() }} si acepta.</p>
          }
        </form>
      } @else if (amount > 0) {
        <div class="dust-line">
          <span class="dust-line__ico" aria-hidden="true">✦</span>
          <b class="num">{{ fmt(amount) }}</b>
          <span class="dim">de polvo</span>
          <button type="button" class="dust-line__x" (click)="dust.emit({ side: side, amount: 0 })" [attr.aria-label]="'Quitar el polvo de ' + (side === 'give' ? 'lo que das' : 'lo que pides')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      }
    </ng-template>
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
    .side-r {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .dust-add {
      border: 1px solid var(--border);
      background: none;
      color: var(--dust);
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      min-height: 28px;

      &:hover {
        border-color: var(--dust);
      }
    }
    .dust-line {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 6px 0 12px;
      border-radius: 12px;
      background: var(--bg-elev-2);
      font-size: 14px;

      &__ico {
        color: var(--dust);
      }
      &__x {
        margin-left: auto;
        width: 36px;
        height: 36px;
        display: grid;
        place-items: center;
        border: 0;
        background: none;
        color: var(--text-faint);
        border-radius: 10px;
        cursor: pointer;

        &:hover {
          color: var(--text);
        }
      }
    }
    .dust-edit {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: 12px;
      background: var(--bg-elev-2);
      border: 1px solid var(--border);

      &__l {
        font-size: 12px;
        color: var(--text-dim);
      }
      &__row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      &__ico {
        color: var(--dust);
      }
      &__in {
        flex: 1 1 120px;
        min-width: 0;
        font-size: 16px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid var(--border);
        background: var(--bg);
        color: var(--text);
      }
      &__chips {
        display: flex;
        flex-wrap: wrap;
        overflow: visible;
        gap: 6px;
      }
      &__err {
        color: var(--danger-text);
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
  /** Polvo que das / que pides (solo uno de los dos > 0). */
  readonly giveDust = input(0);
  readonly getDust = input(0);
  /** Tu polvo (tope de lo que puedes dar). */
  readonly myDust = input(0);
  /** Sin la migración del polvo en el servidor no se ofrece. */
  readonly dustEnabled = input(false);
  readonly dust = output<{ side: MesaSide; amount: number }>();

  protected readonly QUICK = [500, 1000, 2500, 5000, 10000] as const;
  protected readonly String = String;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly editing = signal<MesaSide | null>(null);
  protected readonly draft = signal('');
  protected readonly draftNum = computed(() => parseDust(this.draft()));
  protected readonly draftOk = computed(() => {
    const n = this.draftNum();
    return n > 0 && n <= MAX_DUST && (this.editing() !== 'give' || n <= this.myDust());
  });
  protected startDust(side: MesaSide): void {
    this.draft.set('');
    this.editing.set(side);
    // El campo aparece al pintar: se enfoca después (en el móvil abre el teclado numérico).
    setTimeout(() => (this.host.nativeElement.querySelector(`#dust-${side}`) as HTMLInputElement | null)?.focus());
  }
  protected setDraft(v: string): void {
    const n = parseDust(v);
    this.draft.set(n ? fmtDust(n) : '');
  }
  protected confirmDust(): void {
    const side = this.editing();
    if (!side || !this.draftOk()) return;
    this.dust.emit({ side, amount: this.draftNum() });
    this.editing.set(null);
  }

  protected readonly getValue = computed(() => itemsValue(this.get()) + this.getDust());
  protected readonly giveValue = computed(() => itemsValue(this.give()) + this.giveDust());
  protected readonly ok = computed(() => mesaOk(this.giveValue(), this.getValue()));
  protected readonly canSend = computed(
    () => (this.get().length > 0 || this.give().length > 0) && this.ok() && this.giveDust() <= this.myDust(),
  );
  protected readonly blockedText = computed(() =>
    !this.get().length && !this.give().length
      ? 'Elige cartas para proponer'
      : this.giveDust() > this.myDust()
        ? 'No tienes tanto polvo'
        : 'Equilibra el cambio para enviarlo',
  );

  protected spread(items: readonly TradeItem[]): SpreadCard[] {
    return items.slice(0, 3).map((c) => ({ key: c.id, card: c, tier: c.tier }));
  }
  protected fmt(n: number): string {
    return fmtDust(n);
  }
}
