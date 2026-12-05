import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Etiqueta encima de la carta: «Te falta» (`me`) o «Le falta» (`them`) en los cambios. */
export interface PickBadge {
  text: string;
  kind: 'me' | 'them';
}

import { HoloCardComponent } from '../holo-card/holo-card.component';
import { RarityLabelPipe } from '../../pipes/rarity-label.pipe';
import { TradeItem } from './trade-item';

/**
 * Carta que se elige para un cambio o para vender (fase 13): carta + ×N + nombre + rareza + valor ✦. Seleccionada:
 * anillo perla de 3 px con halo y marca ✓. Es un botón con `aria-pressed` (Espacio/Intro la marcan).
 */
@Component({
  selector: 'app-pick-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HoloCardComponent, RarityLabelPipe],
  template: `
    @let c = item();
    <button
      type="button"
      class="pick"
      [class.sel]="selected()"
      [attr.aria-pressed]="selected()"
      [attr.aria-label]="c.name + (badge() ? ', ' + badge()!.text.toLowerCase() : '') + ', ' + (c.rarity | rarityLabel) + (c.count ? ', ' + c.count + ' copias' : '') + ', vale ' + c.value + ' de polvo'"
      (click)="toggle.emit()"
    >
      <span class="cw">
        <app-holo-card [card]="c" [tier]="c.tier" [gyro]="false" [interactive]="false" calm />
        @if (c.count) { <span class="qty num" aria-hidden="true">×{{ c.count }}</span> }
        @if (badge(); as b) { <span class="badge-tag" [class.badge-tag--them]="b.kind === 'them'" aria-hidden="true">{{ b.text }}</span> }
        @if (selected()) {
          <span class="selmark" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
        }
      </span>
      <b class="name">{{ c.name }}</b>
      @if (showMeta()) {
        <span class="meta">
          <span class="rarity-pill" [attr.data-tier]="c.tier">{{ c.rarity | rarityLabel }}</span>
          <span class="num val">✦ {{ c.value.toLocaleString('es-ES') }}</span>
        </span>
      }
    </button>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      // Listas largas de repetidas (vender, cambios): fuera de pantalla ni se maqueta ni se pinta; cartas quietas.
      content-visibility: auto;
      contain-intrinsic-size: auto 200px;
      overflow-clip-margin: 16px;
    }
    .pick {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      text-align: left;
      cursor: pointer;

      &:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 4px;
        border-radius: 6px;
      }
    }
    .cw {
      position: relative;
      display: block;

      app-holo-card {
        border-radius: 5px;
        transition:
          translate var(--dur-2) var(--ease-out),
          box-shadow var(--dur-2);
      }
    }
    .pick:hover .cw app-holo-card {
      translate: 0 -4px;
    }
    .sel .cw app-holo-card {
      box-shadow:
        0 0 0 3px var(--accent),
        0 0 22px rgb(244 241 234 / 0.35),
        0 8px 20px rgb(0 0 0 / 0.45);
    }
    .qty {
      position: absolute;
      right: 5px;
      bottom: 5px;
      z-index: 6;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgb(10 12 18 / 0.85);
      color: var(--text);
      font-size: 11px;
      font-weight: 700;
    }
    .badge-tag {
      position: absolute;
      left: 5px;
      top: 5px;
      z-index: 6;
      padding: 2px 7px;
      border-radius: 999px;
      background: var(--accent);
      color: var(--accent-ink);
      font-size: 10.5px;
      font-weight: 700;
      box-shadow: 0 2px 6px rgb(0 0 0 / 0.45);

      &--them {
        background: rgb(10 12 18 / 0.88);
        color: var(--text);
        box-shadow: inset 0 0 0 1px var(--border), 0 2px 6px rgb(0 0 0 / 0.45);
      }
    }
    .selmark {
      position: absolute;
      right: -6px;
      top: -6px;
      z-index: 9;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--accent);
      color: var(--bg);
      box-shadow: 0 0 0 3px var(--bg);
      animation: sel-pop 0.25s var(--ease-out);
    }
    @keyframes sel-pop {
      from {
        transform: scale(0.4);
      }
    }
    .name {
      font-size: 12.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    // Rareza y valor en dos líneas: en 3-4 columnas no caben juntos sin cortar la rareza.
    .meta {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 1px;
      margin-top: -3px;
      min-width: 0;

      .rarity-pill {
        font-size: 11px;
        gap: 5px;
        // En bloque (no flex) para que text-overflow ponga «…» en las rarezas largas.
        display: block;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;

        &::before {
          display: inline-block;
          width: 7px;
          height: 7px;
          margin-right: 5px;
          vertical-align: 1px;
        }
      }
    }
    .val {
      flex: none;
      font-size: 11px;
      color: var(--text-faint);
    }
    @media (prefers-reduced-motion: reduce) {
      .selmark {
        animation: none;
      }
    }
  `,
})
export class PickCardComponent {
  /** «Te falta» / «Le falta» (cambios). */
  readonly badge = input<PickBadge | null>(null);
  readonly item = input.required<TradeItem>();
  readonly selected = input(false);
  /** Rareza y valor debajo (en el selector compacto de vender se puede quitar). */
  readonly showMeta = input(true);
  readonly toggle = output<void>();
}
