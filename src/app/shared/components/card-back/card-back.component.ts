import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Dorso propio de carta. El borde y el halo toman --tier del ancestro
 * con data-tier (así la carta boca abajo ya insinúa su rareza).
 */
@Component({
  selector: 'app-card-back',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="back"><div class="back__emblem"><span>TB</span></div></div>`,
  styles: `
    :host {
      display: block;
      aspect-ratio: 63 / 88;
    }
    .back {
      width: 100%;
      height: 100%;
      border-radius: var(--radius-card);
      background: repeating-conic-gradient(from 0deg at 50% 50%, #141826 0 6deg, #10131d 6deg 12deg);
      box-shadow:
        inset 0 0 0 2px var(--tier, #2c3245),
        inset 0 0 0 6px #0a0c12,
        inset 0 0 0 7px rgb(255 255 255 / 0.06);
      display: grid;
      place-items: center;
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
export class CardBackComponent {}
