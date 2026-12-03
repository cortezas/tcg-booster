import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { GAMES } from '../../../core/data/games';
import { CardBackService } from './card-back.service';

/**
 * Variante de dorso de una carta: las apaisadas usan el dorso horizontal (`<juego>-h.jpg`, p. ej. `wwe-h.jpg`), los
 * líderes de One Piece llevan el dorso rojo y los cómics, el de su editorial (`comics-marvel.jpg` / `comics-dc.jpg`).
 * Si el juego no tiene esa variante se usa su dorso normal.
 */
export function backVariant(card: { supertype: string; landscape?: boolean }): string | null {
  if (card.landscape) return 'h';
  if (/^leader$/i.test(card.supertype)) return 'leader';
  if (card.supertype === 'Marvel') return 'marvel';
  if (card.supertype === 'DC') return 'dc';
  return null;
}

/**
 * Dorso de carta. Si el juego tiene imagen propia (`public/backs/<gameId>.jpg`) se usa;
 * si no, un dorso propio con el color y el nombre del juego. El borde y el halo toman --tier del ancestro con data-tier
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
        <!-- Sin imagen oficial (Digimon, WWE…): dorso propio con el color y el nombre del juego. -->
        <div class="back__design" [style.--game]="game()?.accentColor ?? '#8a93a8'">
          <svg class="back__rings" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="44" />
            <circle cx="50" cy="50" r="34" />
            <circle cx="50" cy="50" r="24" />
            <path d="M50 6v88M6 50h88M19 19l62 62M81 19L19 81" />
          </svg>
          <div class="back__core">
            <span>{{ monogram() }}</span>
          </div>
          @if (game(); as g) {
            <span class="back__name">{{ g.name }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      aspect-ratio: 63 / 88;
    }
    :host(.landscape) {
      aspect-ratio: 88 / 63;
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
    .back__design {
      position: absolute;
      inset: 7px;
      border-radius: calc(var(--radius-card) - 3px);
      overflow: hidden;
      display: grid;
      place-items: center;
      container-type: inline-size;
      background:
        radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--game) 55%, transparent), transparent 58%),
        repeating-linear-gradient(135deg, rgb(255 255 255 / 0.035) 0 2px, transparent 2px 9px),
        linear-gradient(160deg, color-mix(in srgb, var(--game) 38%, #05060a), #05060a 70%);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--game) 55%, transparent);
    }
    .back__rings {
      position: absolute;
      width: 92%;
      fill: none;
      stroke: color-mix(in srgb, var(--game) 70%, #fff);
      stroke-width: 0.6;
      opacity: 0.5;
    }
    .back__core {
      position: relative;
      width: 38%;
      aspect-ratio: 1;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--game) 40%, #fff), var(--game) 45%, color-mix(in srgb, var(--game) 45%, #000));
      box-shadow:
        0 0 0 3px #0a0c12,
        0 0 0 4px color-mix(in srgb, var(--game) 60%, #fff),
        0 0 28px color-mix(in srgb, var(--game) 70%, transparent);
    }
    .back__core span {
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 11cqi;
      color: #fff;
      text-shadow: 0 2px 6px rgb(0 0 0 / 0.45);
    }
    .back__name {
      position: absolute;
      bottom: 7%;
      left: 8%;
      right: 8%;
      text-align: center;
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 5.2cqi;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: color-mix(in srgb, var(--game) 55%, #fff);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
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
  protected readonly game = computed(() => GAMES.find((g) => g.id === this.gameId()));
  /** Iniciales del juego para el centro del dorso ("DCG" para Digimon Card Game…). */
  protected readonly monogram = computed(() => {
    const name = this.game()?.name ?? 'TCG Booster';
    return name
      .split(/[\s:]+/)
      .filter((w) => /^[A-Za-z]/.test(w) && !/^(of|the|de|la|el|card|game|trading)$/i.test(w))
      .slice(0, 3)
      .map((w) => w[0].toUpperCase())
      .join('');
  });
}
