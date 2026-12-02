import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { RarityTier } from '../../../core/models';
import { HoloCardComponent, HoloCardData } from '../holo-card/holo-card.component';

export interface SpreadCard {
  key: string;
  card: HoloCardData;
  tier: RarityTier;
  /** Te falta (gris). */
  missing?: boolean;
  /** Estrellas de fundida (0 = normal). */
  golden?: number;
  /** Boca abajo (sobre del rival): se pinta un dorso. */
  faceDown?: boolean;
}

/**
 * Abanico de 1, 2, 3 o 5 cartas (rediseño fase 12: cambios, duelos y buscador). El tamaño lo pone `cardWidth` (px);
 * 4 se pintan como 3 y con más de 5 salen las 5 primeras. Sin inclinación: el holo es la animación en bucle de cada
 * rareza.
 */
@Component({
  selector: 'app-card-spread',
  imports: [HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[attr.data-n]': 'layout()',
    '[style.--cw.px]': 'cardWidth()',
    '[class.is-still]': 'still()',
  },
  template: `
    @for (c of shown(); track c.key) {
      <div class="spread__card" [attr.data-tier]="c.tier">
        @if (c.faceDown) {
          <span class="spread__back"></span>
        } @else {
          <app-holo-card [card]="c.card" [tier]="c.tier" [missing]="!!c.missing" [golden]="c.golden ?? 0" [interactive]="false" [gyro]="false" />
        }
      </div>
    }
  `,
  styles: `
    :host {
      --cw: 104px;
      position: relative;
      display: block;
      flex: none;
      width: calc(var(--cw) * 2.5);
      height: calc(var(--cw) * 1.62);
      pointer-events: none;
    }
    :host([data-n='1']) {
      width: calc(var(--cw) * 1.2);
      height: calc(var(--cw) * 1.45);
    }
    :host([data-n='2']) {
      width: calc(var(--cw) * 2);
    }
    :host([data-n='5']) {
      width: calc(var(--cw) * 3.2);
      height: calc(var(--cw) * 1.75);
    }
    .spread__card {
      position: absolute;
      left: 50%;
      bottom: 0;
      width: var(--cw);
      transform-origin: 50% 130%;
    }
    .spread__card app-holo-card {
      border-radius: 4.6% / 3.4%;
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier) 45%, transparent),
        0 0 18px color-mix(in srgb, var(--tier) 30%, transparent),
        0 8px 20px rgb(0 0 0 / 0.45);
    }
    .spread__back {
      display: block;
      aspect-ratio: 63 / 88;
      border-radius: 4.6% / 3.4%;
      background: repeating-radial-gradient(circle at 50% 50%, #1d2232 0 6%, #151926 6% 12%);
      box-shadow:
        inset 0 0 0 calc(var(--cw) * 0.03) #232838,
        inset 0 0 0 calc(var(--cw) * 0.036) #3a4158,
        0 8px 20px rgb(0 0 0 / 0.45);
    }
    :host([data-n='1']) .spread__card {
      transform: translateX(-50%);
    }
    :host([data-n='2']) .spread__card:nth-child(1) {
      transform: translateX(-78%) rotate(-9deg);
    }
    :host([data-n='2']) .spread__card:nth-child(2) {
      transform: translateX(-22%) rotate(9deg);
    }
    :host([data-n='3']) .spread__card:nth-child(1) {
      transform: translateX(-95%) rotate(-13deg) translateY(4px);
    }
    :host([data-n='3']) .spread__card:nth-child(2) {
      transform: translateX(-50%) translateY(-6px);
      z-index: 2;
    }
    :host([data-n='3']) .spread__card:nth-child(3) {
      transform: translateX(-5%) rotate(13deg) translateY(4px);
    }
    /* Las de los lados giran y bajan: se sube todo para que el abanico quede dentro de su caja (ni hueco arriba ni
       cartas que se salen por abajo). */
    :host([data-n='2']) .spread__card {
      bottom: calc(var(--cw) * 0.087);
    }
    :host([data-n='3']) .spread__card {
      bottom: calc(var(--cw) * 0.163);
    }
    :host([data-n='5']) .spread__card {
      bottom: calc(var(--cw) * 0.3);
      transform-origin: 50% 160%;
    }
    :host([data-n='5']) .spread__card:nth-child(1) {
      transform: translateX(-50%) rotate(-26deg);
    }
    :host([data-n='5']) .spread__card:nth-child(2) {
      transform: translateX(-50%) rotate(-13deg);
      z-index: 1;
    }
    :host([data-n='5']) .spread__card:nth-child(3) {
      transform: translateX(-50%) translateY(-8px);
      z-index: 3;
    }
    :host([data-n='5']) .spread__card:nth-child(4) {
      transform: translateX(-50%) rotate(13deg);
      z-index: 2;
    }
    :host([data-n='5']) .spread__card:nth-child(5) {
      transform: translateX(-50%) rotate(26deg);
    }
  `,
})
export class CardSpreadComponent {
  readonly cards = input.required<readonly SpreadCard[]>();
  /** Ancho de cada carta en px. */
  readonly cardWidth = input(104);
  readonly still = input(false, { transform: booleanAttribute });

  protected readonly shown = computed(() => {
    const list = this.cards();
    return list.length === 4 ? list.slice(0, 3) : list.slice(0, 5);
  });
  protected readonly layout = computed(() => Math.max(1, this.shown().length));
}
