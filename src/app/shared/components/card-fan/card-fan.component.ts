import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

import { RarityTier } from '../../../core/models';
import { HoloCardComponent, HoloCardData } from '../holo-card/holo-card.component';

export interface FanCard {
  /** Clave estable: al cambiar, la carta entra con animación. */
  key: string;
  card: HoloCardData;
  tier: RarityTier;
}

/**
 * Abanico de 3 cartas reales con efecto holo y halo del color de su rareza.
 * Orden [izquierda, centro, derecha]: la del centro queda delante y más grande.
 * Con `still` (prefers-reduced-motion) no hay inclinación ni animación de entrada.
 */
@Component({
  selector: 'app-card-fan',
  imports: [HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.fan--sm]': "size() === 'sm'", '[class.fan--still]': 'still()', 'aria-hidden': 'true' },
  template: `
    @for (c of cards().slice(0, 3); track c.key; let i = $index) {
      <div [class]="'fan__card fan__card--' + i" [attr.data-tier]="c.tier">
        <app-holo-card
          [card]="c.card"
          [tier]="c.tier"
          [interactive]="!still() && size() === 'lg'"
          [gyro]="!still()"
        />
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      width: 250px;
      height: 190px;
      pointer-events: none;
    }
    :host(.fan--sm) {
      width: 120px;
      height: 84px;
    }
    .fan__card {
      position: absolute;
      top: 0;
      width: 104px;
      border-radius: 4.6% / 3.4%;
      transform-origin: 50% 90%;
      transition: transform var(--dur-3) var(--ease-out);
      animation: fan-in 700ms var(--ease-out) both;
      /* Halo del color de la rareza (fuera de la carta: no rompe el 3D del holo). */
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier) 55%, transparent),
        0 0 28px 2px color-mix(in srgb, var(--tier) 42%, transparent),
        0 18px 30px -12px rgb(0 0 0 / 0.8);
    }
    .fan__card--0 {
      left: 0;
      top: 34px;
      transform: rotate(-15deg);
      z-index: 1;
      animation-delay: 60ms;
    }
    .fan__card--1 {
      left: 64px;
      top: 6px;
      width: 120px;
      transform: rotate(-2deg);
      z-index: 2;
    }
    .fan__card--2 {
      left: 146px;
      top: 30px;
      transform: rotate(13deg);
      z-index: 1;
      animation-delay: 120ms;
    }
    /* Las cartas especiales/hiper llevan un halo algo más vivo. */
    .fan__card[data-tier='special'],
    .fan__card[data-tier='hyper'] {
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier) 70%, transparent),
        0 0 36px 4px color-mix(in srgb, var(--tier) 55%, transparent),
        0 18px 30px -12px rgb(0 0 0 / 0.8);
    }
    :host(:not(.fan--sm)) .fan__card app-holo-card {
      pointer-events: auto;
    }

    :host(.fan--sm) .fan__card {
      width: 46px;
    }
    :host(.fan--sm) .fan__card--0 {
      left: 4px;
      top: 18px;
    }
    :host(.fan--sm) .fan__card--1 {
      left: 34px;
      top: 2px;
      width: 52px;
    }
    :host(.fan--sm) .fan__card--2 {
      left: 70px;
      top: 16px;
    }
    :host(.fan--sm) .fan__card {
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier) 55%, transparent),
        0 0 14px color-mix(in srgb, var(--tier) 40%, transparent);
    }

    :host(.fan--still) .fan__card {
      animation: none;
    }

    @keyframes fan-in {
      from {
        opacity: 0;
        translate: 0 14px;
        scale: 0.94;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .fan__card {
        animation: none;
        transition: none;
      }
    }
  `,
})
export class CardFanComponent {
  readonly cards = input.required<readonly FanCard[]>();
  readonly size = input<'lg' | 'sm'>('lg');
  /** Sin movimiento: ni inclinación ni animaciones (prefers-reduced-motion). */
  readonly still = input(false, { transform: booleanAttribute });
}
