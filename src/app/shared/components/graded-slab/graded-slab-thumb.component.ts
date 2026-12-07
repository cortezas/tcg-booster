import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { GRADE_WORDS, clampGrade, gradeLook } from '../../../core/grading/grading';
import { RarityTier } from '../../../core/models';

/**
 * Funda tasada en pequeño para rejillas (inventario, mercadillo, muro, vitrina): sin 3D ni bucle, con un brillo fijo,
 * la etiqueta con la nota y, si se pide, un pie con nombre, subtítulo y chip de la nota. El ancho lo pone quien la usa
 * (`width` del elemento); todo lo de dentro escala con él (container queries).
 * Diseño: Claude Design, tablero «Miniatura».
 */
@Component({
  selector: 'app-graded-slab-thumb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-tier]': 'tier()',
    '[class.has-foot]': 'foot()',
  },
  template: `
    <div class="sl">
      <div class="card">
        <img [src]="image()" alt="" loading="lazy" decoding="async" />
      </div>
      <div class="lab" [class.is-gold]="look() === 'gold'" [class.is-silver]="look() === 'silver'">
        <div class="t"><b>Bóveda</b><span>{{ name() }}</span></div>
        <div class="n">{{ g() }}</div>
      </div>
      <div class="gloss"></div>
    </div>
    @if (foot()) {
      <div class="info">
        <div class="nm">{{ name() }}</div>
        <div class="row">
          <span class="sub">{{ sub() }}</span>
          <span class="chip-g" [class.is-gold]="look() === 'gold'" [class.is-silver]="look() === 'silver'">{{ g() }} · {{ word() }}</span>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
      container-type: inline-size;
    }
    :host(.has-foot) {
      padding: 12px;
      border-radius: var(--radius);
      background: var(--bg-elev);
      border: 1px solid var(--border-soft);
    }
    .sl {
      --w: 100cqw;
      position: relative;
      width: 100%;
      aspect-ratio: 3.1 / 5.4;
      border-radius: calc(var(--w) * 0.055);
      background: linear-gradient(180deg, var(--bg-elev-2), var(--bg-elev));
      box-shadow:
        inset 0 0 0 1px rgb(255 255 255 / 0.26),
        inset 0 0 0 calc(var(--w) * 0.03) rgb(205 214 230 / 0.06),
        0 8px 18px rgb(0 0 0 / 0.45);
      transition: transform var(--dur-2) ease;
      transform: perspective(600px) rotateX(0deg) rotateY(0deg);
    }
    @media (hover: hover) {
      :host(:hover) .sl {
        transform: perspective(600px) rotateX(4deg) rotateY(-8deg);
      }
    }
    .sl::before {
      content: '';
      position: absolute;
      inset: calc(var(--w) * 0.035);
      border-radius: calc(var(--w) * 0.035);
      border: 1px solid rgb(255 255 255 / 0.1);
      pointer-events: none;
    }
    .card {
      position: absolute;
      left: 10%;
      right: 10%;
      bottom: 4.5%;
      aspect-ratio: 63 / 88;
      border-radius: calc(var(--w) * 0.03);
      overflow: hidden;
      background: var(--bg-elev-3);
      box-shadow: 0 0 0 calc(var(--w) * 0.012) color-mix(in srgb, var(--tier) 70%, transparent);
    }
    .card img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .lab {
      position: absolute;
      left: 7%;
      right: 7%;
      top: 4.5%;
      height: 19.5%;
      border-radius: calc(var(--w) * 0.025);
      background: var(--accent);
      color: var(--accent-ink);
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 calc(var(--w) * 0.05);
      gap: 4px;
      overflow: hidden;
    }
    .lab.is-gold {
      background: var(--bg-elev);
      color: color-mix(in srgb, var(--tier-hyper) 55%, white);
      box-shadow: inset 0 0 0 1.5px var(--tier-hyper);
    }
    .lab.is-silver {
      box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--text-dim) 85%, white);
    }
    .t {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .t b {
      font: 800 calc(var(--w) * 0.052) / 1 var(--font-body);
      letter-spacing: 0.12em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .t span {
      font: 700 calc(var(--w) * 0.068) / 1.1 var(--font-display);
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .n {
      font: 800 calc(var(--w) * 0.2) / 1 var(--font-display);
      letter-spacing: -0.03em;
    }
    .lab.is-gold .n {
      background: var(--tier-hyper-fill);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .gloss {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: linear-gradient(
        115deg,
        transparent 30%,
        rgb(255 255 255 / 0.22) 42%,
        rgb(255 255 255 / 0.04) 50%,
        transparent 58%,
        transparent 70%,
        rgb(255 255 255 / 0.08) 74%,
        transparent 78%
      );
      pointer-events: none;
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 7px;
      min-width: 0;
    }
    .nm {
      font: 600 13px/1.25 var(--font-body);
      color: var(--text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .sub {
      font: 500 11px/1.2 var(--font-mono);
      color: var(--text-faint);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }
    .chip-g {
      flex: none;
      display: inline-flex;
      align-items: center;
      height: 22px;
      padding: 0 8px;
      border-radius: 999px;
      font: 700 11px/1 var(--font-body);
      letter-spacing: 0.04em;
      border: 1px solid var(--border);
      color: var(--text);
      white-space: nowrap;
    }
    .chip-g.is-gold {
      border: 0;
      background: var(--tier-hyper-fill);
      color: var(--accent-ink);
    }
    .chip-g.is-silver {
      border-color: color-mix(in srgb, var(--text-dim) 85%, white);
    }
  `,
})
export class GradedSlabThumbComponent {
  readonly image = input.required<string>();
  readonly name = input.required<string>();
  readonly grade = input(10);
  readonly tier = input<RarityTier>('common');
  /** Pie con nombre, subtítulo y chip de la nota. */
  readonly foot = input(false, { transform: booleanAttribute });
  readonly sub = input('');

  protected readonly g = computed(() => clampGrade(this.grade()));
  protected readonly look = computed(() => gradeLook(this.g()));
  protected readonly word = computed(() => GRADE_WORDS[this.g()]);
}
