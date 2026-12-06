import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cs2RarityKey } from '../../../core/data/adapters/cs2/cs2-rarities';
import { Card } from '../../../core/models';
import { cs2Img } from './cs2-img';

/**
 * Tarjeta del «Contenido de la caja» (diseño `docs/diseno-cajas/project/SkinCard`): el arma sobre un degradado de su
 * rareza, barra de color y «Arma | Skin». Check si la tienes; gris y apagada si te falta; «ST™» si tienes una StatTrak.
 * `special`: la tarjeta dorada «★ Objeto excepcional» con interrogación (no se enseña qué cuchillo sale).
 */
@Component({
  selector: 'app-skin-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'alt()',
    '[attr.data-cs]': "special() ? 'rare-special' : key()",
    '[class.is-missing]': '!have()',
    '[class.is-special]': 'special()',
  },
  template: `
    <div class="art">
      @if (special()) {
        <span class="star" aria-hidden="true">★</span>
        <span class="q" aria-hidden="true">?</span>
      } @else if (card(); as c) {
        <img [src]="src()" alt="" loading="lazy" decoding="async" draggable="false" />
      }
      @if (stattrak() && have() && !special()) {
        <span class="st">ST™</span>
      }
      @if (have()) {
        <span class="check" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0A0C12" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
      } @else if (!special()) {
        <span class="ring" aria-hidden="true"></span>
      }
    </div>
    <span class="bar"></span>
    <div class="name">
      @if (special()) {
        <strong>★ Objeto excepcional</strong><span class="sub">{{ sub() }}</span>
      } @else {
        <span class="weapon">{{ weapon() }} | </span>{{ skin() }}
      }
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      border-radius: 12px;
      overflow: hidden;
      background: var(--bg-elev);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07);
      color: var(--text);
      content-visibility: auto;
      contain-intrinsic-size: auto 150px;
    }
    .art {
      position: relative;
      aspect-ratio: 16 / 10;
      display: grid;
      place-items: center;
      background:
        radial-gradient(70% 85% at 50% 100%, color-mix(in srgb, var(--cs) 44%, transparent), transparent 72%),
        linear-gradient(180deg, color-mix(in srgb, var(--cs) 38%, var(--bg)), color-mix(in srgb, var(--cs) 12%, var(--bg)));
    }
    img {
      position: absolute;
      inset: 4% 7% 6%;
      width: 86%;
      height: 90%;
      object-fit: contain;
      filter: drop-shadow(0 4px 5px rgba(0, 0, 0, 0.55));
      user-select: none;
    }
    .bar {
      display: block;
      height: 3px;
      background: var(--cs);
    }
    .name {
      padding: 7px 9px 9px;
      min-height: 32px;
      font-size: 12px;
      line-height: 1.3;
    }
    .weapon {
      color: var(--text-dim);
    }
    .st,
    .check,
    .ring {
      position: absolute;
      top: 6px;
    }
    .st {
      left: 6px;
      height: 18px;
      padding: 0 5px;
      border-radius: 5px;
      background: rgba(10, 12, 18, 0.82);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--stattrak) 60%, transparent);
      color: var(--stattrak);
      font: 700 9.5px/18px var(--font-mono);
    }
    .check,
    .ring {
      right: 6px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
    }
    .check {
      display: grid;
      place-items: center;
      background: #f4f1ea;
    }
    .ring {
      border: 1.5px solid #3a4055;
    }
    :host(.is-missing:not(.is-special)) {
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.04);
      .art {
        opacity: 0.7;
      }
      img {
        filter: grayscale(1) brightness(0.5);
      }
      .bar {
        background: color-mix(in srgb, var(--cs) 25%, transparent);
      }
      .name {
        color: #8a90a4;
      }
      .weapon {
        color: #7d849a;
      }
    }
    :host(.is-special) {
      background: linear-gradient(180deg, #1e1a10, var(--bg-elev));
      box-shadow:
        inset 0 0 0 1px rgba(242, 193, 78, 0.6),
        0 0 18px rgba(242, 193, 78, 0.16);
      .art {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        background: radial-gradient(60% 80% at 50% 55%, rgba(242, 193, 78, 0.34), transparent 72%);
      }
      .name {
        display: flex;
        flex-direction: column;
        gap: 1px;
      }
      strong {
        color: #f7d774;
      }
      .sub {
        color: var(--text-dim);
        font-size: 11px;
      }
    }
    .star {
      font-size: 12px;
      line-height: 1;
      color: var(--tier-cs-rare-special);
    }
    .q {
      font: 700 34px/1.05 var(--font-display);
      color: #f7d774;
      text-shadow: 0 0 18px rgba(242, 193, 78, 0.55);
    }
  `,
})
export class SkinCardComponent {
  readonly card = input<Card | null>(null);
  readonly have = input(false);
  /** Tienes alguna copia StatTrak™. */
  readonly stattrak = input(false);
  /** Tarjeta «★ Objeto excepcional». */
  readonly special = input(false);
  /** Texto bajo «★ Objeto excepcional» (p. ej. «3 de 52 · cuchillo o guante»). */
  readonly sub = input('Cuchillo o guante');

  protected readonly key = computed(() => cs2RarityKey(this.card()?.rarity ?? ''));
  protected readonly src = computed(() => cs2Img(this.card()?.imageSmall, 256));
  protected readonly weapon = computed(() => this.card()?.cs2?.weapon ?? this.card()?.supertype ?? '');
  protected readonly skin = computed(() => this.card()?.cs2?.skin ?? this.card()?.typeLine ?? '');
  protected readonly alt = computed(() =>
    this.special()
      ? `Objeto excepcional: cuchillo o guante sorpresa${this.have() ? ', ya tienes alguno' : ''}`
      : `${this.weapon()} | ${this.skin()}, ${this.card()?.rarity ?? ''}, ${this.have() ? 'la tienes' : 'te falta'}`,
  );
}
