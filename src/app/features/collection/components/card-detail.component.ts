import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { Card, CollectionEntry, RarityTier } from '../../../core/models';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';

/** Vista ampliada de una carta (inclinable con el dedo o el giroscopio). */
@Component({
  selector: 'app-card-detail',
  imports: [HoloCardComponent, CardBackComponent, DatePipe, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="card().name">
      <button
        type="button"
        class="card"
        [class.is-flipped]="flipped()"
        [attr.data-tier]="tier()"
        [attr.aria-label]="flipped() ? 'Ver la parte delantera' : 'Dar la vuelta a la carta'"
        (click)="flipped.set(!flipped())"
      >
        <span class="card__flipper">
          <app-holo-card class="card__face" [card]="card()" [tier]="tier()" highRes touchTilt />
          <app-card-back class="card__face card__face--back" [gameId]="gameId()" />
        </span>
      </button>
      <p class="tip muted">Toca la carta para darle la vuelta · inclínala para ver el brillo</p>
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
      display: block;
      width: min(80vw, 360px, calc((100dvh - 260px) * 63 / 88));
      aspect-ratio: 63 / 88;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      perspective: 1200px;
      border-radius: 4.6% / 3.4%;
    }
    /* Sin filter aquí: aplanaría el 3D y rompería el giro. */
    .card__flipper {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      transform-style: preserve-3d;
      transition: transform 0.7s cubic-bezier(0.3, 1.3, 0.5, 1);
    }
    .card.is-flipped .card__flipper {
      transform: rotateY(180deg);
    }
    .card__face {
      position: absolute;
      inset: 0;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
    }
    .card__face--back {
      transform: rotateY(180deg);
    }
    .tip {
      margin: -4px 0 0;
      font-size: 0.78rem;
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
  /** Juego de la carta: elige el dorso al darle la vuelta. */
  readonly gameId = input<string>();
  readonly closed = output<void>();

  protected readonly flipped = signal(false);
}
