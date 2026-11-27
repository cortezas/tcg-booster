import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Card, CollectionEntry, RarityTier } from '../../../core/models';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';

/** Vista ampliada de una carta (inclinable con el dedo o el giroscopio). */
@Component({
  selector: 'app-card-detail',
  imports: [HoloCardComponent, DatePipe, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="card().name">
      <app-holo-card class="card" [card]="card()" [tier]="tier()" highRes touchTilt />
      <div class="info">
        <h2>{{ card().name }}</h2>
        <p class="rarity" [attr.data-tier]="tier()"><span class="dot"></span>{{ card().rarity | rarityLabel }} <span class="num muted">· {{ card().number }}</span></p>
        @if (entry(); as e) {
          <p class="muted">Tienes <strong class="num">{{ e.count }}</strong> · desde {{ e.firstObtainedAt | date: 'd MMM y' }}</p>
        }
      </div>
      <button type="button" class="btn" (click)="closed.emit()">Cerrar</button>
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 80;
      display: grid;
      place-items: center;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgb(6 7 11 / 0.9);
      backdrop-filter: blur(6px);
      animation: fade 0.2s ease;
    }
    .sheet {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      padding: 16px;
      animation: zoom 0.3s cubic-bezier(0.3, 1.4, 0.5, 1);
    }
    .card {
      width: min(80vw, 360px, calc((100dvh - 220px) * 63 / 88));
    }
    .info {
      text-align: center;
    }
    .info h2 {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 1.3rem;
    }
    .info p {
      margin: 6px 0 0;
    }
    .rarity {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-weight: 600;
      color: var(--tier);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--tier-fill);
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    @keyframes zoom {
      from {
        transform: scale(0.85);
        opacity: 0;
      }
    }
  `,
})
export class CardDetailComponent {
  readonly card = input.required<Card>();
  readonly tier = input.required<RarityTier>();
  readonly entry = input<CollectionEntry | undefined>();
  readonly closed = output<void>();
}
