import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Card, CollectionEntry, RarityTier } from '../../../core/models';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';

/** Vista ampliada de una carta (inclinable con el dedo o el giroscopio). */
@Component({
  selector: 'app-card-detail',
  imports: [HoloCardComponent, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="card().name">
      <app-holo-card class="card" [card]="card()" [tier]="tier()" highRes touchTilt />
      <div class="info">
        <h2>{{ card().name }}</h2>
        <p class="muted">#{{ card().number }} · {{ card().rarity }}</p>
        @if (entry(); as e) {
          <p>Tienes <strong>{{ e.count }}</strong> · desde {{ e.firstObtainedAt | date: 'd MMM y' }}</p>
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
      background: rgb(5 4 15 / 0.85);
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
    .info p {
      margin: 4px 0 0;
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
