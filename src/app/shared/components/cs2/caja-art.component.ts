import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { cs2Img } from './cs2-img';

/**
 * Arte de una caja de armas (diseño `docs/diseno-cajas/project/CajaArt`): la foto real de la caja sobre un halo de su
 * color. Si la foto no carga, la caja dibujada del diseño con la abreviatura del nombre.
 */
@Component({
  selector: 'app-caja-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': "'Caja ' + name()",
    '[style.--w.px]': 'width()',
    '[style.--c]': 'color()',
    '[style.--z]': 'zoom()',
    '[class.is-glow]': 'glow()',
  },
  template: `
    @if (!failed() && image()) {
      <img [src]="src()" alt="" draggable="false" decoding="async" [attr.loading]="eager() ? null : 'lazy'" (error)="failed.set(true)" />
    } @else {
      <div class="box" aria-hidden="true">
        <span class="handle"></span>
        <span class="body"></span>
        <span class="lid"></span>
        <span class="badge">{{ abbr() }}</span>
      </div>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-grid;
      place-items: center;
      width: var(--w);
      aspect-ratio: 200 / 144;
      flex: none;
      --c: #7fb2c9;
    }
    :host(.is-glow)::before {
      content: '';
      position: absolute;
      inset: -6% -10% -14%;
      background: radial-gradient(55% 55% at 50% 58%, color-mix(in srgb, var(--c) 55%, transparent), transparent 72%);
      filter: blur(6px);
      pointer-events: none;
    }
    img {
      position: relative;
      width: 100%;
      height: 100%;
      object-fit: contain;
      transform: scale(var(--z, 1));
      filter: drop-shadow(0 calc(var(--w) * 0.06) calc(var(--w) * 0.08) rgba(0, 0, 0, 0.55));
      user-select: none;
    }
    .box {
      position: relative;
      width: 100%;
      height: 100%;
      container-type: inline-size;
    }
    .handle {
      position: absolute;
      left: 34%;
      top: 1.4%;
      width: 32%;
      height: 16.7%;
      border-radius: 6.5cqw 6.5cqw 0 0;
      box-shadow: inset 0 0 0 3cqw color-mix(in srgb, var(--c) 30%, #0a0c12);
    }
    .body {
      position: absolute;
      left: 3%;
      top: 12.5%;
      width: 94%;
      height: 84.7%;
      border-radius: 8cqw;
      background: linear-gradient(165deg, color-mix(in srgb, var(--c) 55%, #fff) 0%, var(--c) 34%, color-mix(in srgb, var(--c) 30%, #0a0c12) 100%);
      box-shadow:
        inset 0 0 0 1px rgba(255, 255, 255, 0.2),
        inset 0 -5cqw 0 rgba(0, 0, 0, 0.24),
        0 9cqw 20cqw rgba(0, 0, 0, 0.55);
    }
    .lid {
      position: absolute;
      left: 3%;
      top: 37.5%;
      width: 94%;
      height: 2%;
      background: rgba(6, 7, 11, 0.5);
    }
    .badge {
      position: absolute;
      left: 36%;
      top: 48.6%;
      width: 28%;
      aspect-ratio: 1;
      border-radius: 7cqw;
      background: #0a0c12;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 55%, #fff);
      display: grid;
      place-items: center;
      font: 700 8.5cqw/1 var(--font-display);
      color: color-mix(in srgb, var(--c) 55%, #fff);
    }
  `,
})
export class CajaArtComponent {
  readonly name = input.required<string>();
  readonly image = input<string | null | undefined>(null);
  /** Ancho en px (alto = 72 %). */
  readonly width = input(240);
  /** Color del halo y de la caja de reserva. */
  readonly color = input('#7fb2c9');
  readonly glow = input(true);
  /** Amplía la foto dentro de su hueco (la de Steam trae mucho margen transparente). */
  readonly zoom = input(1);
  /** Cabecera de la página: sin `loading="lazy"`. */
  readonly eager = input(false);

  protected readonly failed = signal(false);
  protected readonly src = computed(() => cs2Img(this.image(), this.width() > 200 ? 512 : 256));
  /** «Fever Case» → «FC»; «Operation Breakout Weapon Case» → «OB». */
  protected readonly abbr = computed(() =>
    this.name()
      .replace(/\b(Weapon|Case|CS:GO)\b/gi, '')
      .split(/[\s&-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'CS',
  );
}
