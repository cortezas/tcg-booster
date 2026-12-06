import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { RarityLabelPipe } from '../../pipes/rarity-label.pipe';
import { IsVinylPipe } from '../../pipes/is-vinyl.pipe';
import { VinylComponent } from '../vinyl/vinyl.component';
import { TradeItem } from './trade-item';

/** Fila de la mesa (fase 13), 48 px: miniatura, nombre, rareza, valor ✦ y quitar ×. */
@Component({
  selector: 'app-mesa-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RarityLabelPipe, VinylComponent, IsVinylPipe],
  template: `
    @let c = item();
    @if (c.rarity | isVinyl) { <app-vinyl mini class="th" [attr.data-tier]="c.tier" [card]="c" /> } @else { <img class="th" [attr.data-tier]="c.tier" [src]="c.imageSmall" alt="" loading="lazy" decoding="async" /> }
    <span class="t">
      <b>{{ c.name }}</b>
      <span class="rarity-pill" [attr.data-tier]="c.tier">{{ c.rarity | rarityLabel }}</span>
    </span>
    <span class="num v">✦ {{ c.value.toLocaleString('es-ES') }}</span>
    @if (removable()) {
      <button type="button" class="x" [attr.aria-label]="'Quitar ' + c.name" (click)="remove.emit()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 48px;
      padding: 4px 4px 4px 6px;
      border-radius: 12px;
      background: var(--bg-elev-2);
      border: 1px solid var(--border-soft);
      animation: pair-in 0.3s var(--ease-out);
    }
    .th {
      flex: none;
      width: 30px;
      aspect-ratio: 63 / 88;
      object-fit: cover;
      border-radius: 3px;
      background: var(--bg-elev-3);
      box-shadow: 0 0 0 1.5px var(--tier, var(--border));
    }
    .t {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;

      b {
        font-size: 13px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .rarity-pill {
        font-size: 11px;
        gap: 5px;

        &::before {
          width: 7px;
          height: 7px;
        }
      }
    }
    .v {
      flex: none;
      font-size: 12px;
      color: var(--text-faint);
    }
    .x {
      flex: none;
      width: 36px;
      height: 36px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 10px;
      background: none;
      color: var(--text-dim);
      cursor: pointer;

      &:hover {
        background: var(--bg-elev-3);
        color: var(--text);
      }
      &:focus-visible {
        outline: 2px solid var(--accent-2);
      }
      @media (max-width: 1023px) {
        width: 44px;
        height: 44px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
    }
  `,
})
export class MesaRowComponent {
  readonly item = input.required<TradeItem>();
  readonly removable = input(true);
  readonly remove = output<void>();
}
