import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';

import { CollectionService } from '../../../core/collection/collection.service';
import { CardDetailComponent } from '../../collection/components/card-detail.component';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { pullScore } from '../../../core/pack/pack-opener';
import { RevealItem } from './reveal-item';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';

@Component({
  selector: 'app-pack-summary',
  imports: [HoloCardComponent, CardDetailComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="head">
      @if (god()) {
        <span class="god" role="status">Sobre dios · todas holo o mejor</span>
      }
      <span class="eyebrow">
        @if (packs() > 1) { Resumen de {{ packs() }} sobres · {{ items().length }} cartas } @else { Resumen del sobre }
      </span>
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
      @for (item of shown(); track $index) {
        <li
          class="cell"
          [class.is-best]="$first"
          role="button"
          tabindex="0"
          [attr.aria-label]="'Ver ' + item.pulled.card.name + ' en grande'"
          (click)="selected.set(item)"
          (keydown.enter)="selected.set(item)"
        >
          <app-holo-card
            [card]="item.pulled.card"
            [tier]="item.pulled.tier"
            [reverse]="item.pulled.reverse"
            [gyro]="$first"
          />
          @if (item.isNew) {
            <span class="badge badge--new">¡NUEVA!</span>
          }
          @if (item.pulled.reverse) {
            <span class="reverse-tag">Holo inverso</span>
          }
          @if (item.pulled.serial; as n) {
            <span class="serial-tag num">{{ n < 10 ? '0' + n : n }}/10</span>
          }
          <span class="cell__name">{{ item.pulled.card.name }}</span>
        </li>
      }
    </ul>
    @if (hidden() > 0) {
      <p class="more muted">y {{ hidden() }} cartas más (comunes y repetidas)</p>
    }
    <div class="actions">
      <button type="button" class="btn btn--primary" (click)="again.emit()">
        {{ packs() > 1 ? 'Abrir otros ' + packs() : 'Abrir otro sobre' }}
      </button>
      <button type="button" class="btn btn--ghost" (click)="collection.emit()">Ver colección</button>
    </div>

    @if (selected(); as s) {
      <app-card-detail
        [card]="s.pulled.card"
        [tier]="s.pulled.tier"
        [entry]="entries().get(s.pulled.card.id)"
        [gameId]="gameId()"
        (closed)="selected.set(null)"
      />
    }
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
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px 10px;
      @media (min-width: 640px) {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
    }
    .cell {
      position: relative;
      min-width: 0;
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
    @for $i from 1 through 15 {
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
    .serial-tag {
      position: absolute;
      top: 6px;
      left: 6px;
      z-index: 3;
      padding: 1px 7px;
      border-radius: 99px;
      font-size: 0.68rem;
      font-weight: 800;
      color: #1a1200;
      background: linear-gradient(90deg, #fff3b0, #ffd56b);
    }
    .reverse-tag {
      position: absolute;
      left: 4px;
      top: 4px;
      z-index: 2;
      padding: 2px 6px;
      border-radius: 999px;
      font-size: 0.56rem;
      font-weight: 700;
      color: #0a0c12;
      background: linear-gradient(115deg, hsl(190 100% 80%), hsl(300 100% 82%), hsl(50 100% 78%));
    }
    .is-best .reverse-tag {
      font-size: 0.72rem;
      padding: 4px 9px;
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
    .more {
      margin: 16px 0 0;
      text-align: center;
      font-size: 0.85rem;
    }
    /* Botones siempre a mano: pegados abajo aunque el resumen sea largo. */
    .actions {
      position: sticky;
      bottom: 0;
      z-index: 5;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin: 20px calc(var(--page-pad) * -1) 0;
      padding: 18px var(--page-pad) calc(12px + env(safe-area-inset-bottom));
      background: linear-gradient(to bottom, transparent, var(--bg) 34%);
      @media (min-width: 640px) {
        display: flex;
        justify-content: center;
      }
    }
    .cell {
      cursor: pointer;
      border-radius: 8px;
      outline: none;
    }
    .cell:focus-visible {
      box-shadow: 0 0 0 2px var(--focus);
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
  private readonly collectionService = inject(CollectionService);
  protected readonly entries = this.collectionService.entries;

  readonly items = input.required<RevealItem[]>();
  /** Juego del sobre (para el dorso y la ficha de la carta ampliada). */
  readonly gameId = input<string>();
  /** Carta abierta en grande (como en la colección: inclinar, girar, ampliar). */
  protected readonly selected = signal<RevealItem | null>(null);
  readonly god = input(false);
  /** Sobres de la tanda (1 = resumen normal). */
  readonly packs = input(1);
  readonly again = output<void>();
  readonly collection = output<void>();

  /** La mejor carta primero (destacada), luego el resto de mejor a peor. */
  protected readonly sorted = computed(() =>
    [...this.items()].sort((a, b) => pullScore(b.pulled) - pullScore(a.pulled)),
  );
  protected readonly newCount = computed(() => this.items().filter((i) => i.isNew).length);

  /** En tandas se muestran las 15 mejores (siempre todas las nuevas buenas van primero por valor). */
  protected readonly shown = computed(() => (this.packs() > 1 ? this.sorted().slice(0, 15) : this.sorted()));
  protected readonly hidden = computed(() => this.items().length - this.shown().length);
}
