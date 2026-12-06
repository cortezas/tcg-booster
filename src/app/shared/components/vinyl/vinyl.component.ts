import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Card } from '../../../core/models';

/**
 * Vinilo (juego «Vinilos»): una funda oscura con el disco encima. El acabado es la rareza:
 * negro, de color, transparente (deja ver la portada), con dibujo (la portada impresa en todo el disco), de oro y
 * firmado (con dibujo + firma). La etiqueta del centro es la portada. Ocupa todo el hueco de la carta (5:7).
 */
@Component({
  selector: 'app-vinyl',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-finish]': 'finish()', '[class.spin]': 'spin()' },
  template: `
    <div class="sleeve" [style.--cover]="cover()">
      <div class="disc" [style.--vc]="color()">
        <div class="disc__grooves"></div>
        <div class="disc__sheen"></div>
        <div class="disc__label"></div>
        @if (finish() === 'signed') {
          <svg class="disc__sign" viewBox="0 0 120 60" aria-hidden="true">
            <path d="M6 42c10-22 18-30 22-24s-8 26-2 26 12-30 18-30-4 24 2 24 10-16 16-16-2 14 4 14 14-10 22-12 14 2 26-6" />
          </svg>
        }
        <i class="disc__hole"></i>
      </div>
      <div class="meta">
        <b>{{ card().name }}</b>
        <span>{{ card().typeLine }}@if (card().subtypes?.[0]; as y) { · {{ y }} }</span>
      </div>
    </div>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      display: block;
      container-type: inline-size;
    }
    .sleeve {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6cqw;
      padding: 8cqw 6cqw;
      background:
        radial-gradient(120% 70% at 50% 30%, color-mix(in srgb, var(--tier, #888) 22%, transparent), transparent 70%),
        linear-gradient(180deg, #16171d, #0c0d11);
      overflow: hidden;
    }
    /* La portada, muy difuminada, tiñe el fondo de la funda. */
    .sleeve::before {
      content: '';
      position: absolute;
      inset: -20%;
      background: var(--cover) center / cover;
      filter: blur(18px) saturate(1.2);
      opacity: 0.28;
    }
    .disc {
      position: relative;
      width: 88cqw;
      aspect-ratio: 1;
      border-radius: 50%;
      flex-shrink: 0;
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier, #888) 60%, transparent),
        0 10cqw 18cqw rgb(0 0 0 / 0.55),
        0 0 14cqw color-mix(in srgb, var(--tier, #888) 30%, transparent);
    }
    .disc__grooves,
    .disc__sheen,
    .disc__label {
      position: absolute;
      border-radius: 50%;
    }
    .disc__grooves {
      inset: 0;
      background: repeating-radial-gradient(circle, #0b0b0e 0 0.9cqw, #1c1c22 1.1cqw 1.6cqw);
    }
    .disc__sheen {
      inset: 0;
      background: conic-gradient(from 30deg, transparent 0 9%, rgb(255 255 255 / 0.18) 13%, transparent 19% 59%, rgb(255 255 255 / 0.12) 63%, transparent 69%);
      mix-blend-mode: screen;
    }
    .disc__label {
      inset: 33%;
      background: var(--cover) center / cover;
      box-shadow: 0 0 0 0.8cqw rgb(0 0 0 / 0.5);
    }
    .disc__hole {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 3.2cqw;
      height: 3.2cqw;
      margin: -1.6cqw;
      border-radius: 50%;
      background: #050506;
      box-shadow: 0 0 0 0.5cqw rgb(255 255 255 / 0.15);
    }
    /* De color: el plástico del color del disco. */
    :host([data-finish='color']) .disc__grooves {
      background: repeating-radial-gradient(circle, color-mix(in srgb, var(--vc) 78%, #000) 0 0.9cqw, var(--vc) 1.1cqw 1.6cqw);
    }
    /* Transparente: se ve la portada a través del disco. */
    :host([data-finish='clear']) .disc {
      background: var(--cover) center / cover;
    }
    :host([data-finish='clear']) .disc__grooves {
      background: repeating-radial-gradient(circle, rgb(255 255 255 / 0.32) 0 0.9cqw, rgb(255 255 255 / 0.5) 1.1cqw 1.6cqw);
      backdrop-filter: blur(3px);
    }
    /* Con dibujo y firmado: la portada impresa en todo el disco, con los surcos encima. */
    :host([data-finish='picture']) .disc__grooves,
    :host([data-finish='signed']) .disc__grooves {
      background:
        repeating-radial-gradient(circle, rgb(0 0 0 / 0.16) 0 0.4cqw, transparent 0.6cqw 1.2cqw),
        var(--cover) center / cover;
    }
    :host([data-finish='picture']) .disc__label,
    :host([data-finish='signed']) .disc__label {
      inset: 46%;
      background: rgb(0 0 0 / 0.35);
      box-shadow: none;
    }
    /* De oro: disco dorado con surcos. */
    :host([data-finish='gold']) .disc__grooves {
      background:
        repeating-radial-gradient(circle, rgb(120 84 20 / 0.55) 0 0.5cqw, transparent 0.7cqw 1.4cqw),
        radial-gradient(circle at 35% 30%, #fff4c2, #e5b84a 38%, #9c6b17 70%, #f1cf6a);
    }
    .disc__sign {
      position: absolute;
      left: 18%;
      right: 18%;
      bottom: 12%;
      width: 64%;
      fill: none;
      stroke: #fffaf0;
      stroke-width: 3;
      stroke-linecap: round;
      stroke-linejoin: round;
      filter: drop-shadow(0 0 2px rgb(0 0 0 / 0.7));
    }
    .meta {
      position: relative;
      display: grid;
      gap: 1cqw;
      width: 100%;
      text-align: center;
      line-height: 1.15;
    }
    .meta b {
      font-family: var(--font-display, inherit);
      font-size: max(10px, 7.5cqw);
      color: #fff;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .meta span {
      font-size: max(8px, 5.5cqw);
      color: rgb(255 255 255 / 0.65);
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    /* Girando (revelado y ficha), salvo con movimiento reducido. */
    :host(.spin) .disc__grooves,
    :host(.spin) .disc__label {
      animation: vinyl-spin 4s linear infinite;
    }
    @keyframes vinyl-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host(.spin) .disc__grooves,
      :host(.spin) .disc__label {
        animation: none;
      }
    }
  `,
})
export class VinylComponent {
  readonly card = input.required<Pick<Card, 'name' | 'imageSmall' | 'imageLarge' | 'typeLine' | 'subtypes' | 'vinyl'>>();
  /** Portada grande (ficha). */
  readonly large = input(false);
  readonly spin = input(false);

  protected readonly finish = computed(() => this.card().vinyl?.finish ?? 'black');
  protected readonly color = computed(() => this.card().vinyl?.color ?? '#c0392b');
  protected readonly cover = computed(() => `url("${this.large() ? this.card().imageLarge : this.card().imageSmall}")`);
}
