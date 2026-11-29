import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';

import { FeedbackService } from '../../../shared/services/feedback.service';

/**
 * Caja de sobres (booster box): se ve la caja con la ilustración de la expansión; al tocarla se levanta la tapa,
 * asoman las filas de sobres, sube uno y empieza la tanda de 36. Con prefers-reduced-motion, sin animación.
 */
@Component({
  selector: 'app-booster-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-open]': 'open()', '[style.--box-color]': 'color()' },
  template: `
    <button type="button" class="scene" [disabled]="open()" (click)="start()" [attr.aria-label]="'Abrir la caja de ' + name()">
      <div class="box">
        <div class="box__top">
          <div class="box__inside">
            @for (r of rows; track r) {
              <span class="box__row" [style.--r]="r">
                @for (c of cols; track c) {
                  <i [style.background-image]="artUrl() ? 'url(' + artUrl() + ')' : null"></i>
                }
              </span>
            }
          </div>
          <div class="box__lid">
            <div class="box__lid-face" [style.background-image]="artUrl() ? 'url(' + artUrl() + ')' : null"></div>
            <span class="box__lid-title">{{ name() }}</span>
          </div>
        </div>
        <div class="box__front" [style.background-image]="artUrl() ? 'url(' + artUrl() + ')' : null">
          <span class="box__game">{{ gameName() }}</span>
          <strong class="box__name">{{ name() }}</strong>
          <span class="box__count"><span class="num">36</span> sobres · caja de expansión</span>
        </div>
        <div class="box__side"></div>
        <div class="box__pack" [style.background-image]="artUrl() ? 'url(' + artUrl() + ')' : null"></div>
      </div>
      <div class="box__shadow" aria-hidden="true"></div>
    </button>
    <p class="hint">{{ open() ? 'Abriendo la caja…' : 'Toca la caja para abrirla' }}</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
      --box-color: #6b5cff;
    }
    .scene {
      position: relative;
      width: 280px;
      height: 300px;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      perspective: 800px;
      -webkit-tap-highlight-color: transparent;
    }
    .scene:focus-visible {
      outline: 2px solid var(--focus);
      outline-offset: 6px;
      border-radius: 16px;
    }
    .box {
      position: absolute;
      left: 20px;
      right: 20px;
      bottom: 34px;
      height: 170px;
      transform-style: preserve-3d;
      animation: box-float 3.4s ease-in-out infinite;
    }
    /* Cara de arriba (vista en perspectiva): dentro, las filas de sobres; encima, la tapa con bisagra atrás. */
    .box__top {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 100%;
      height: 110px;
      transform-origin: 50% 100%;
      transform: rotateX(64deg);
      transform-style: preserve-3d;
    }
    .box__inside {
      position: absolute;
      inset: 0;
      background: #07080d;
      box-shadow: inset 0 0 0 4px color-mix(in srgb, var(--box-color) 60%, #000);
      display: flex;
      flex-direction: column;
      justify-content: space-evenly;
      padding: 8px 10px;
      overflow: hidden;
    }
    .box__row {
      display: flex;
      gap: 3px;
      height: 22%;
    }
    .box__row i {
      flex: 1;
      border-radius: 2px;
      background-color: var(--box-color);
      background-size: 600% auto;
      background-position: 50% 30%;
      box-shadow: inset 0 -6px 8px rgb(0 0 0 / 0.45);
    }
    .box__lid {
      position: absolute;
      inset: -3px;
      transform-origin: 50% 0;
      transform-style: preserve-3d;
      transition: transform 0.9s cubic-bezier(0.3, 1.2, 0.4, 1);
    }
    .box__lid-face {
      position: absolute;
      inset: 0;
      border-radius: 4px;
      background-color: var(--box-color);
      background-size: cover;
      background-position: 50% 30%;
      box-shadow:
        inset 0 0 0 3px rgb(255 255 255 / 0.25),
        inset 0 0 40px rgb(0 0 0 / 0.55);
      backface-visibility: hidden;
    }
    .box__lid-title {
      position: absolute;
      inset: auto 8px 10px;
      text-align: center;
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 0.9rem;
      color: #fff;
      text-shadow: 0 2px 6px rgb(0 0 0 / 0.8);
      backface-visibility: hidden;
    }
    .box__front {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      gap: 2px;
      padding: 14px;
      border-radius: 4px 4px 10px 10px;
      text-align: left;
      background-color: var(--box-color);
      background-size: cover;
      background-position: 50% 20%;
      box-shadow:
        inset 0 0 0 3px rgb(255 255 255 / 0.18),
        inset 0 -90px 60px -20px rgb(0 0 0 / 0.85);
    }
    .box__game {
      font-size: 0.62rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgb(255 255 255 / 0.75);
    }
    .box__name {
      font-family: var(--font-display);
      font-size: 1.15rem;
      line-height: 1.1;
      color: #fff;
    }
    .box__count {
      font-size: 0.72rem;
      color: rgb(255 255 255 / 0.8);
    }
    /* Canto derecho (grosor). */
    .box__side {
      position: absolute;
      top: 0;
      right: -18px;
      width: 18px;
      height: 100%;
      transform-origin: 0 50%;
      transform: skewY(-28deg);
      background: color-mix(in srgb, var(--box-color) 55%, #000);
      border-radius: 0 4px 6px 0;
    }
    /* El sobre que sale de la caja al abrirla. */
    .box__pack {
      position: absolute;
      left: 50%;
      bottom: 100%;
      width: 82px;
      height: 128px;
      margin-left: -41px;
      border-radius: 6px;
      background-color: var(--box-color);
      background-size: 232% auto;
      background-position: 50% 17%;
      box-shadow:
        inset 0 0 0 2px rgb(255 255 255 / 0.35),
        0 10px 30px rgb(0 0 0 / 0.6);
      opacity: 0;
      transform: translateY(40px) scale(0.6);
    }
    .box__shadow {
      position: absolute;
      left: 40px;
      right: 40px;
      bottom: 14px;
      height: 26px;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(0 0 0 / 0.6), transparent);
    }
    .hint {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 600;
    }

    /* ── Apertura ── */
    :host(.is-open) .box {
      animation: box-shake 0.35s ease-in-out;
    }
    :host(.is-open) .box__lid {
      transform: rotateX(-125deg);
    }
    :host(.is-open) .box__pack {
      animation: pack-rise 1.1s 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.1) forwards;
    }
    :host(.is-open) .box__row {
      animation: rows-glow 1.2s 0.5s ease-out;
    }
    @keyframes box-float {
      50% {
        transform: translateY(-6px);
      }
    }
    @keyframes box-shake {
      25% {
        transform: translateX(-4px) rotate(-1deg);
      }
      75% {
        transform: translateX(4px) rotate(1deg);
      }
    }
    @keyframes pack-rise {
      0% {
        opacity: 0;
        transform: translateY(60px) scale(0.6);
      }
      30% {
        opacity: 1;
      }
      100% {
        opacity: 1;
        transform: translateY(-40px) scale(1.15) rotate(-4deg);
      }
    }
    @keyframes rows-glow {
      40% {
        filter: brightness(1.8);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .box,
      :host(.is-open) .box,
      :host(.is-open) .box__pack,
      :host(.is-open) .box__row {
        animation: none;
      }
      .box__lid {
        transition: none;
      }
    }
  `,
})
export class BoosterBoxComponent {
  private readonly feedback = inject(FeedbackService);

  readonly name = input.required<string>();
  readonly gameName = input<string>('');
  readonly artUrl = input<string | null>(null);
  readonly color = input('#6b5cff');
  /** La caja se ha abierto (tras la animación): empieza la tanda. */
  readonly opened = output<void>();

  protected readonly open = signal(false);
  protected readonly rows = [0, 1, 2, 3];
  protected readonly cols = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  protected start(): void {
    if (this.open()) return;
    this.open.set(true);
    this.feedback.tear();
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => this.opened.emit(), reduce ? 200 : 1900);
  }
}
