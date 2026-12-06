import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Card } from '../../../core/models';
import { vinylOf } from '../../../core/data/vinyl';

/**
 * Vinilo (juego «Vinilos»). No parece una carta: la funda cuadrada con la portada abajo y el disco saliendo por
 * arriba (cabe justo en el hueco 5:7 de una carta). El acabado del disco es la rareza: negro, de color, transparente
 * (deja ver la portada), con dibujo (la portada impresa en todo el disco), de oro y firmado (con dibujo + firma de
 * rotulador en la funda). La etiqueta del centro es la portada.
 * `mini`: solo el disco sobre la portada difuminada (miniaturas; el tamaño lo pone la clase de quien la usa).
 */
@Component({
  selector: 'app-vinyl',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-finish]': 'finish()', '[class.spin]': 'spin()', '[class.mini]': 'mini()', role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    <div class="rec" [style.--cover]="cover()">
      <div class="disc" [style.--vc]="color()">
        <div class="disc__grooves"></div>
        <div class="disc__sheen"></div>
        <div class="disc__label"></div>
        <i class="disc__hole"></i>
      </div>
      @if (!mini()) {
        <div class="jacket">
          <i class="jacket__wear"></i>
          @if (finish() === 'signed') {
            <svg class="jacket__sign" viewBox="0 0 120 60" aria-hidden="true">
              <path d="M6 42c10-22 18-30 22-24s-8 26-2 26 12-30 18-30-4 24 2 24 10-16 16-16-2 14 4 14 14-10 22-12 14 2 26-6" />
            </svg>
          }
          @if (finish() === 'gold') {
            <span class="jacket__sticker">Disco de oro</span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      display: block;
      container-type: inline-size;
    }
    .rec {
      position: absolute;
      inset: 0;
    }

    /* ---------- Funda: la portada, cuadrada, abajo ---------- */
    .jacket {
      position: absolute;
      left: 4cqw;
      right: 4cqw;
      bottom: 2cqw;
      aspect-ratio: 1;
      background: var(--cover) center / cover, #15161b;
      border-radius: 1.2cqw;
      box-shadow:
        0 0 0 1px rgb(255 255 255 / 0.08),
        0 4cqw 10cqw -2cqw rgb(0 0 0 / 0.75),
        0 0 12cqw -4cqw color-mix(in srgb, var(--tier, #888) 55%, transparent);
      z-index: 2;
    }
    /* Boca de la funda (sombra donde entra el disco) y cartón con algo de luz. */
    .jacket::before {
      content: '';
      position: absolute;
      inset: 0 0 auto;
      height: 5cqw;
      border-radius: 1.2cqw 1.2cqw 0 0;
      background: linear-gradient(180deg, rgb(0 0 0 / 0.55), transparent);
    }
    .jacket__wear {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: linear-gradient(125deg, rgb(255 255 255 / 0.16), transparent 30% 70%, rgb(0 0 0 / 0.25));
      mix-blend-mode: soft-light;
    }
    .jacket__sign {
      position: absolute;
      left: 14%;
      right: 14%;
      bottom: 8%;
      width: 72%;
      fill: none;
      stroke: #fffaf0;
      stroke-width: 3.2;
      stroke-linecap: round;
      stroke-linejoin: round;
      filter: drop-shadow(0 0 1.5px rgb(0 0 0 / 0.9));
    }
    .jacket__sticker {
      position: absolute;
      right: 5%;
      top: 9%;
      padding: 1.6cqw 3cqw;
      border-radius: 999px;
      font: 700 max(7px, 4.2cqw) / 1 var(--font-display, inherit);
      color: #3a2604;
      background: radial-gradient(circle at 30% 30%, #fff4c2, #e5b84a 55%, #b8862a);
      box-shadow: 0 1cqw 3cqw rgb(0 0 0 / 0.5);
      transform: rotate(8deg);
    }

    /* ---------- Disco: sale por arriba de la funda ---------- */
    .disc {
      position: absolute;
      left: 8cqw;
      width: 84cqw;
      top: 0;
      aspect-ratio: 1;
      border-radius: 50%;
      z-index: 1;
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier, #888) 60%, transparent),
        0 3cqw 8cqw rgb(0 0 0 / 0.6),
        0 0 14cqw -2cqw color-mix(in srgb, var(--tier, #888) 45%, transparent);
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

    /* ---------- Miniatura: solo el disco sobre la portada difuminada ---------- */
    :host(.mini) {
      position: relative;
      inset: auto;
      overflow: hidden;
    }
    :host(.mini) .rec {
      display: grid;
      place-items: center;
      background: linear-gradient(180deg, #16171d, #0c0d11);
      overflow: hidden;
    }
    :host(.mini) .rec::before {
      content: '';
      position: absolute;
      inset: -20%;
      background: var(--cover) center / cover;
      filter: blur(10px) saturate(1.2);
      opacity: 0.3;
    }
    :host(.mini) .disc {
      position: relative;
      left: auto;
      top: auto;
      width: 92cqw;
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--tier, #888) 60%, transparent), 0 4cqw 8cqw rgb(0 0 0 / 0.5);
    }

    /* ---------- Revelado y ficha: el disco sale de la funda y gira ---------- */
    :host(.spin) .disc {
      animation: vinyl-out 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    }
    :host(.spin) .disc__grooves,
    :host(.spin) .disc__label {
      animation: vinyl-spin 4s linear infinite;
    }
    @keyframes vinyl-out {
      from {
        transform: translateY(40cqw);
      }
    }
    @keyframes vinyl-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host(.spin) .disc,
      :host(.spin) .disc__grooves,
      :host(.spin) .disc__label {
        animation: none;
      }
    }
  `,
})
export class VinylComponent {
  readonly card = input.required<Pick<Card, 'name' | 'imageSmall'> & Partial<Pick<Card, 'rarity' | 'imageLarge' | 'typeLine' | 'subtypes' | 'vinyl'>> & { id?: string | number; cardId?: string }>();
  /** Portada grande (ficha). */
  readonly large = input(false);
  readonly spin = input(false);
  /** Solo el disco, sin funda (miniaturas). */
  readonly mini = input(false, { transform: (v: boolean | '') => v !== false });

  private readonly info = computed(() => vinylOf(this.card()));
  protected readonly finish = computed(() => this.info()?.finish ?? 'black');
  protected readonly color = computed(() => this.info()?.color ?? '#c0392b');
  protected readonly cover = computed(() => `url("${(this.large() && this.card().imageLarge) || this.card().imageSmall}")`);
  protected readonly label = computed(() => {
    const c = this.card();
    return [c.name, c.typeLine, c.subtypes?.[0]].filter(Boolean).join(', ');
  });
}
