import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { pullScore } from '../../../core/pack/pack-opener';
import { RevealItem } from './reveal-item';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';

@Component({
  selector: 'app-pack-summary',
  imports: [HoloCardComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      @if (god()) {
        <span class="god" role="status">Sobre dios · todas holo o mejor</span>
      }
      <span class="eyebrow">Resumen del sobre</span>
      <h2 class="title">
        @if (newCount() > 0) {
          {{ newCount() }} {{ newCount() === 1 ? 'carta nueva' : 'cartas nuevas' }}
        } @else {
          Sin novedades esta vez
        }
      </h2>
      @if (sorted()[0]; as best) {
        <p class="best" [attr.data-tier]="best.pulled.tier">
          Mejor carta: <strong>{{ best.pulled.card.name }} · {{ best.pulled.card.rarity | rarityLabel }}</strong>
        </p>
      }
    </header>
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
            <span class="badge badge--new">¡NUEVA!</span>
          }
          <span class="cell__name">{{ item.pulled.card.name }}</span>
        </li>
      }
    </ul>
    <div class="actions">
      <button type="button" class="btn btn--primary" (click)="again.emit()">Abrir otro sobre</button>
      <button type="button" class="btn btn--ghost" (click)="collection.emit()">Ver colección</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .head {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 20px;
    }
    .god {
      align-self: flex-start;
      padding: 6px 12px;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.8rem;
      letter-spacing: 0.04em;
      color: #1a1405;
      background: var(--tier-hyper-fill);
      box-shadow: 0 0 24px rgb(242 193 78 / 0.45);
    }
    .title {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 1.6rem;
      letter-spacing: -0.02em;
    }
    .best {
      margin: 0;
      color: var(--text-dim);
    }
    .best strong {
      color: var(--tier);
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
    .badge--new {
      position: absolute;
      top: -6px;
      right: -4px;
      padding: 3px 7px;
      font-size: 0.6rem;
      z-index: 2;
    }
    .is-best .badge--new {
      font-size: 0.75rem;
      padding: 5px 10px;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 28px;
      @media (min-width: 640px) {
        flex-direction: row;
        justify-content: center;
      }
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
  readonly god = input(false);
  readonly again = output<void>();
  readonly collection = output<void>();

  /** La mejor carta primero (destacada), luego el resto de mejor a peor. */
  protected readonly sorted = computed(() =>
    [...this.items()].sort((a, b) => pullScore(b.pulled) - pullScore(a.pulled)),
  );
  protected readonly newCount = computed(() => this.items().filter((i) => i.isNew).length);
}
