import { isTopCaseRarity } from '../../../core/data/adapters/cs2/cs2-rarities';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cs2RarityKey } from '../../../core/data/adapters/cs2/cs2-rarities';
import { Card } from '../../../core/models';
import { Wear, wearOf } from '../../../core/pack/cs2-wear';
import { cs2Img } from './cs2-img';

/**
 * Arma en una rejilla (inventario, resumen ×10), con la forma de una carta (63:88) para mezclarse con ellas
 * (diseño `docs/diseno-cajas/project/ArmaTile`): el arma recta sobre el color de su rareza, desgaste, ★ en cuchillos
 * y guantes, «ST» si es StatTrak™ y la barra de color abajo.
 */
@Component({
  selector: 'app-arma-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'alt()',
    '[attr.data-cs]': 'key()',
    '[class.is-special]': 'special()',
    '[class.is-missing]': 'missing()',
    '[class.is-wide]': 'wide()',
  },
  template: `
    <span class="hatch" aria-hidden="true"></span>
    <img [src]="src()" alt="" loading="lazy" decoding="async" draggable="false" />
    <div class="tags">
      @if (special()) {
        <span class="tag star">★</span>
      }
      @if (wear(); as w) {
        <span class="tag mono" [attr.title]="w.label">{{ w.code }}</span>
      }
    </div>
    @if (stattrak()) {
      <span class="tag st mono">ST</span>
    }
    <span class="bar"></span>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      width: 100%;
      aspect-ratio: 63 / 88;
      border-radius: 11px;
      overflow: hidden;
      color: var(--text);
      background:
        radial-gradient(95% 55% at 50% 58%, color-mix(in srgb, var(--cs) 33%, transparent), transparent 72%),
        linear-gradient(180deg, color-mix(in srgb, var(--cs) 34%, var(--bg)), color-mix(in srgb, var(--cs) 10%, var(--bg)));
      box-shadow:
        inset 0 0 0 1px rgba(255, 255, 255, 0.09),
        0 10px 24px rgba(0, 0, 0, 0.5);
    }
    /* Apaisada (resumen en ordenador): el arma luce más. */
    :host(.is-wide) {
      aspect-ratio: 4 / 3;
    }
    :host(.is-wide) img {
      width: 86%;
    }
    :host(.is-special) {
      box-shadow:
        inset 0 0 0 1.5px rgba(242, 193, 78, 0.75),
        0 10px 24px rgba(0, 0, 0, 0.5);
    }
    :host(.is-missing) img {
      filter: grayscale(1) brightness(0.45);
    }
    .hatch {
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.025) 0 2px, transparent 2px 9px);
    }
    /* Arma recta (girada, como en el diseño, quedaba «tumbada»). */
    img {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 118%;
      height: auto;
      aspect-ratio: 4 / 3;
      object-fit: contain;
      transform: translate(-50%, -50%);
      filter: drop-shadow(0 6px 6px rgba(0, 0, 0, 0.6));
      user-select: none;
    }
    .tags {
      position: absolute;
      left: 6%;
      top: 5%;
      display: flex;
      gap: 3px;
    }
    .tag {
      height: 17px;
      padding: 0 5px;
      border-radius: 5px;
      background: rgba(10, 12, 18, 0.82);
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      display: flex;
      align-items: center;
    }
    .mono {
      font-family: var(--font-mono);
    }
    .star {
      color: #f7d774;
      font-size: 10px;
      font-weight: 800;
    }
    .st {
      position: absolute;
      right: 6%;
      top: 5%;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--stattrak) 60%, transparent);
      color: var(--stattrak);
    }
    .bar {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 4px;
      background: var(--cs);
    }
  `,
})
export class ArmaTileComponent {
  readonly card = input.required<Card>();
  /** Float del objeto (desgaste); sin él no se enseña. */
  readonly float = input<number | null | undefined>(null);
  readonly stattrak = input(false);
  /** Te falta (gris). */
  readonly missing = input(false);
  /** Apaisada (4:3) en vez de con forma de carta. */
  readonly wide = input(false);

  protected readonly key = computed(() => cs2RarityKey(this.card().rarity));
  protected readonly special = computed(() => isTopCaseRarity(this.card().rarity));
  protected readonly src = computed(() => cs2Img(this.card().imageSmall, 256));
  protected readonly wear = computed((): Wear | null => {
    const f = this.float();
    return f === null || f === undefined ? null : wearOf(f);
  });
  protected readonly alt = computed(() => {
    const c = this.card();
    const w = this.wear();
    return `${c.name}, ${c.rarity}${w ? `, ${w.label}` : ''}${this.stattrak() ? ', StatTrak' : ''}${this.missing() ? ', te falta' : ''}`;
  });
}
