import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { CardBackService } from './card-back.service';

/** Variante de dorso de una carta: los líderes de One Piece llevan el dorso rojo. */
export function backVariant(card: { supertype: string }): string | null {
  return /^leader$/i.test(card.supertype) ? 'leader' : null;
}

/**
 * Dorso de carta. Si el juego tiene imagen propia (`public/backs/<gameId>.jpg`) se usa;
 * si no, el dorso "TB". El borde y el halo toman --tier del ancestro con data-tier
 * (así la carta boca abajo ya insinúa su rareza), también sobre la imagen.
 */
@Component({
  selector: 'app-card-back',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="back" [class.back--image]="!!src()">
      @if (src(); as url) {
        <img class="back__img" [src]="url" alt="" draggable="false" />
      } @else {
        <div class="back__emblem"><span>TB</span></div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      aspect-ratio: 63 / 88;
    }
    .back {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: var(--radius-card);
      overflow: hidden;
      background: repeating-conic-gradient(from 0deg at 50% 50%, #141826 0 6deg, #10131d 6deg 12deg);
      box-shadow:
        inset 0 0 0 2px var(--tier, #2c3245),
        inset 0 0 0 6px #0a0c12,
        inset 0 0 0 7px rgb(255 255 255 / 0.06);
      display: grid;
      place-items: center;
    }
    .back__img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      user-select: none;
    }
    /* Con imagen, el marco de rareza va por encima de ella. */
    .back--image::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 2px var(--tier, transparent);
      pointer-events: none;
    }
    .back__emblem {
      width: 34%;
      aspect-ratio: 1;
      border-radius: 28%;
      display: grid;
      place-items: center;
      background: #0a0c12;
      box-shadow:
        inset 0 0 0 1px var(--tier, #3a4157),
        0 0 24px color-mix(in srgb, var(--tier, transparent) 45%, transparent);
    }
    .back__emblem span {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: clamp(0.8rem, 5vw, 1.5rem);
      color: var(--tier, var(--text-dim));
    }
  `,
})
export class CardBackComponent {
  private readonly backs = inject(CardBackService);

  /** Juego de la carta; sin él (o sin imagen) se usa el dorso "TB". */
  readonly gameId = input<string>();
  /** Variante de dorso por tipo de carta (p. ej. 'leader' en One Piece). */
  readonly variant = input<string | null>(null);

  protected readonly src = computed(() => this.backs.url(this.gameId(), this.variant()));
}
