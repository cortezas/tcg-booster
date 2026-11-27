import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { pullScore } from '../../../core/pack/pack-opener';
import { RevealItem } from './reveal-item';

@Component({
  selector: 'app-pack-summary',
  imports: [HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="title">
      @if (newCount() > 0) {
        {{ newCount() }} {{ newCount() === 1 ? 'carta nueva' : 'cartas nuevas' }} 🎉
      } @else {
        Sin novedades esta vez
      }
    </h2>
    <ul class="grid">
      @for (item of sorted(); track $index) {
        <li class="cell" [class.is-best]="$first">
          <app-holo-card
            [card]="item.pulled.card"
            [tier]="item.pulled.tier"
            [reverse]="item.pulled.reverse"
            [gyro]="$first"
          />
          @if (item.isNew) {
            <span class="badge-new">¡NUEVA!</span>
          }
          <span class="cell__name">{{ item.pulled.card.name }}</span>
        </li>
      }
    </ul>
    <div class="actions">
      <button type="button" class="btn btn--primary" (click)="again.emit()">Abrir otro sobre</button>
      <button type="button" class="btn" (click)="collection.emit()">Ver colección</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .title {
      text-align: center;
      font-size: 1.25rem;
      margin-bottom: 16px;
    }
    .grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px 10px;
      @media (min-width: 640px) {
        grid-template-columns: repeat(5, 1fr);
      }
    }
    .cell {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 4px;
      animation: rise 0.4s backwards;
    }
    .cell.is-best {
      grid-column: 1 / -1;
      width: min(60%, 260px);
      justify-self: center;
    }
    @for $i from 1 through 11 {
      .cell:nth-child(#{$i}) {
        animation-delay: #{$i * 40}ms;
      }
    }
    .cell__name {
      font-size: 0.72rem;
      color: var(--text-dim);
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .badge-new {
      position: absolute;
      top: -6px;
      right: -4px;
      padding: 3px 7px;
      border-radius: 999px;
      font-size: 0.62rem;
      font-weight: 900;
      color: #1b1300;
      background: linear-gradient(135deg, #fff27a, #ffb020);
      box-shadow: 0 3px 10px rgb(255 176 32 / 0.5);
    }
    .is-best .badge-new {
      font-size: 0.8rem;
      padding: 5px 10px;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 24px;
    }
    @keyframes rise {
      from {
        opacity: 0;
        transform: translateY(16px);
      }
    }
  `,
})
export class PackSummaryComponent {
  readonly items = input.required<RevealItem[]>();
  readonly again = output<void>();
  readonly collection = output<void>();

  /** La mejor carta primero (destacada), luego el resto de mejor a peor. */
  protected readonly sorted = computed(() =>
    [...this.items()].sort((a, b) => pullScore(b.pulled) - pullScore(a.pulled)),
  );
  protected readonly newCount = computed(() => this.items().filter((i) => i.isNew).length);
}
