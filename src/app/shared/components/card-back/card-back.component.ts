import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Dorso genérico de carta (diseño propio, sin marcas). */
@Component({
  selector: 'app-card-back',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="back"><div class="back__emblem"><span>TCG</span></div></div>`,
  styles: `
    :host {
      display: block;
      aspect-ratio: 63 / 88;
    }
    .back {
      width: 100%;
      height: 100%;
      border-radius: 4.5% / 3.3%;
      border: 0.6em solid #20307a;
      border-width: clamp(6px, 4%, 14px);
      background:
        repeating-conic-gradient(from 0deg at 50% 50%, rgb(255 255 255 / 0.05) 0 10deg, transparent 10deg 20deg),
        radial-gradient(circle at 50% 50%, #3f63e0 0%, #213a9c 45%, #121f5c 100%);
      display: grid;
      place-items: center;
      box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.15);
    }
    .back__emblem {
      width: 46%;
      aspect-ratio: 1;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at 35% 30%, #ffe27a, #ffb020 55%, #c46a00);
      box-shadow:
        0 0 0 4px #121f5c,
        0 0 0 7px #ffcb3d,
        0 0 30px rgb(255 200 60 / 0.4);
    }
    .back__emblem span {
      font-weight: 900;
      font-size: clamp(0.7rem, 5vw, 1.6rem);
      letter-spacing: 0.06em;
      color: #121f5c;
    }
  `,
})
export class CardBackComponent {}
