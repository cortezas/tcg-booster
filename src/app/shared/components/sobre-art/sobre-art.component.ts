import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Sobre ilustrado del rediseño v2 (`SobreArt.dc.html`): envoltorio del color de la expansión con rayas, bordes dentados,
 * abreviatura, nombre y nº de cartas. `premium` añade la pastilla PREMIUM y `flat` quita el halo (para listas).
 * Escala con `width` (todo va en unidades del contenedor). Para Expansión, Tienda, Juegos y Apertura.
 */
@Component({
  selector: 'app-sobre-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'label()',
    '[style.width.px]': 'width()',
    '[style.--c]': 'color()',
    '[class.flat]': 'flat()',
  },
  template: `
    <div class="pack" aria-hidden="true">
      <span class="stripes"></span>
      <span class="crimp crimp--top"></span>
      <span class="crimp crimp--bottom"></span>
      @if (premium()) { <span class="premium">PREMIUM</span> }
      <span class="center">
        <span class="badge">{{ abbr() }}</span>
        <span class="name">{{ name() }}</span>
        <span class="count">{{ count() }} cartas</span>
      </span>
      <span class="sheen"></span>
    </div>
  `,
  styles: `
    :host {
      display: block;
      flex: none;
      container-type: inline-size;
      aspect-ratio: 230 / 350;
    }
    .pack {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      border-radius: 7.8cqw;
      background: linear-gradient(
        165deg,
        color-mix(in srgb, var(--c) 28%, #120b08),
        #0e0a0c 60%,
        color-mix(in srgb, var(--c) 22%, var(--bg))
      );
      box-shadow:
        inset 0 0 0 1px color-mix(in srgb, var(--c) 50%, transparent),
        0 10cqw 22cqw rgb(0 0 0 / 0.6),
        0 0 17cqw color-mix(in srgb, var(--c) 20%, transparent);
    }
    :host(.flat) .pack {
      box-shadow:
        inset 0 0 0 1px color-mix(in srgb, var(--c) 50%, transparent),
        0 2.6cqw 6cqw rgb(0 0 0 / 0.6);
    }
    .stripes {
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        135deg,
        color-mix(in srgb, var(--c) 7%, transparent) 0 0.9cqw,
        transparent 0.9cqw 6cqw
      );
    }
    .crimp {
      position: absolute;
      left: 0;
      right: 0;
      background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.07) 0 1.7cqw, transparent 1.7cqw 3.5cqw);
    }
    .crimp--top {
      top: 0;
      height: 13cqw;
      box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--c) 50%, transparent);
    }
    .crimp--bottom {
      bottom: 0;
      height: 9.6cqw;
      box-shadow: inset 0 1px 0 color-mix(in srgb, var(--c) 50%, transparent);
    }
    .center {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 83cqw;
      transform: translate(-50%, -50%);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6cqw;
    }
    .badge {
      width: 33cqw;
      height: 33cqw;
      border-radius: 9.6cqw;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg);
      box-shadow:
        inset 0 0 0 1px var(--c),
        0 0 10cqw color-mix(in srgb, var(--c) 20%, transparent);
      color: var(--c);
      font: 700 8.7cqw var(--font-display);
    }
    .name {
      font: 700 7.4cqw/1.24 var(--font-display);
      text-align: center;
      text-transform: uppercase;
      color: var(--accent);
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .count {
      font: 500 5.2cqw var(--font-mono);
      color: color-mix(in srgb, var(--accent) 60%, transparent);
    }
    .premium {
      position: absolute;
      left: 50%;
      top: 19cqw;
      transform: translateX(-50%);
      padding: 1.3cqw 4.3cqw;
      border-radius: 999px;
      background: var(--elite);
      color: #2a1e00;
      font: 800 4.8cqw var(--font-body);
      letter-spacing: 0.1em;
    }
    .sheen {
      position: absolute;
      top: -17cqw;
      bottom: -17cqw;
      left: 0;
      width: 30cqw;
      background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.14), transparent);
      animation: sheen 5.5s ease-in-out infinite;
    }
    :host(.flat) .sheen {
      display: none;
    }
    @keyframes sheen {
      0% {
        transform: translateX(-120%) rotate(18deg);
      }
      60%,
      100% {
        transform: translateX(420%) rotate(18deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .sheen {
        display: none;
      }
    }
  `,
})
export class SobreArtComponent {
  /** Ancho en px (el alto sale de la proporción 230:350). */
  readonly width = input(150);
  /** Color del sobre (el de la expansión o el del juego). */
  readonly color = input('#ff8a5b');
  readonly name = input.required<string>();
  readonly abbr = input('TB');
  readonly count = input(10);
  readonly premium = input(false);
  readonly flat = input(false);

  protected readonly label = computed(
    () => `Sobre de ${this.name()}, ${this.count()} cartas${this.premium() ? ', premium' : ''}`,
  );
}
