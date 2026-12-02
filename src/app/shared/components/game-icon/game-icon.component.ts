import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { SHOWCASE } from '../../../core/data/showcase';
import { gameAbbr } from '../../../core/data/game-meta';
import { Game } from '../../../core/models';

/**
 * Icono de un juego: la ilustración de su carta destacada (el centro del primer trío del escaparate), recortada, con
 * la abreviatura encima, como las fichas de "Todos los juegos". Sin escaparate (o si la imagen falla), la abreviatura
 * sobre el color del juego. El tamaño lo pone quien lo usa (`width`/`height`).
 */
@Component({
  selector: 'app-game-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.--game]': 'game().accentColor',
    '[class.has-art]': '!!art()',
  },
  template: `
    @if (art(); as a) {
      <img [src]="a" alt="" loading="lazy" decoding="async" (error)="failed.set(true)" />
    }
    <span>{{ abbr() }}</span>
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      flex: none;
      overflow: hidden;
      border-radius: 10px;
      font-family: var(--font-display);
      font-size: 0.6875rem;
      font-weight: 700;
      color: var(--game);
      background: linear-gradient(160deg, color-mix(in srgb, var(--game) 22%, transparent), var(--bg-elev-2));
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--game) 30%, transparent);
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: 50% 28%;
      transform: scale(1.4);
    }
    :host(.has-art)::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, transparent 30%, rgb(10 12 18 / 0.85));
    }
    span {
      position: relative;
      z-index: 1;
    }
    :host(.has-art) span {
      align-self: end;
      font-size: 0.5625rem;
      margin-bottom: 3px;
      color: #fff;
      text-shadow: 0 1px 4px rgb(0 0 0 / 0.9);
    }
  `,
})
export class GameIconComponent {
  readonly game = input.required<Game>();
  protected readonly failed = signal(false);
  protected readonly abbr = computed(() => gameAbbr(this.game()));
  protected readonly art = computed(() => {
    if (this.failed()) return null;
    const trio = SHOWCASE[this.game().id]?.[0];
    return trio?.[1]?.imageSmall ?? trio?.[0]?.imageSmall ?? null;
  });
}
