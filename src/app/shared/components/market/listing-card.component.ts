import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, output } from '@angular/core';

import { HoloCardComponent } from '../holo-card/holo-card.component';
import { RarityLabelPipe } from '../../pipes/rarity-label.pipe';
import { TimeAgoPipe } from '../../pipes/time-ago.pipe';
import { PriceButtonComponent } from './price-button.component';
import { ListingView, listingFlag } from './market';
import { GRADE_WORDS, clampGrade } from '../../../core/grading/grading';

/**
 * Carta en venta (fase 13): la carta con su holo, `flag` (Te falta / La tienes ×N / Tu anuncio) y Chollo, nombre,
 * rareza · expansión, vendedor · hace cuánto y el botón de precio. `flying` = «¡Comprada!» (vuela a Inventario);
 * `gone` = llegas tarde (apagada).
 */
@Component({
  selector: 'app-listing-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HoloCardComponent, PriceButtonComponent, RarityLabelPipe, TimeAgoPipe],
  host: { '[class.gone]': 'gone()', '[class.is-flying]': 'flying()' },
  template: `
    @let l = listing();
    <button type="button" class="lst" [class.fly]="flying()" [attr.aria-label]="'Ver ' + l.name + (l.grade ? ', funda tasada ' + gradeText() : '') + ', ' + flagText() + (l.deal ? ', chollo' : '')" (click)="open.emit()">
      <app-holo-card [card]="l" [tier]="l.tier" [reverse]="l.reverse" [gyro]="false" calm />
      <span class="flag" [class]="'flag flag--' + flag()" aria-hidden="true">{{ flagText() }}</span>
      @if (l.deal && !l.mine) { <span class="flag flag--deal" aria-hidden="true">Chollo</span> }
      @if (l.grade) {
        <span class="grade" [class.grade--gold]="l.grade === 10" [class.grade--silver]="l.grade === 9" aria-hidden="true">{{ gradeText() }}</span>
      }
      @if (flying()) { <span class="stamp stamp-in" aria-hidden="true">¡Comprada!</span> }
    </button>
    <div class="info">
      <b class="name">{{ l.name }}</b>
      <span class="ra">
        <span class="rarity-pill" [attr.data-tier]="l.tier">{{ l.rarity | rarityLabel }}@if (l.reverse) { · inversa }</span>
        <span class="faint set"> · {{ l.expansionName }}</span>
      </span>
      <span class="faint who">
        <span class="av" aria-hidden="true">{{ l.mine ? 'T' : l.seller.slice(0, 1).toUpperCase() }}</span>
        {{ l.mine ? 'tú' : l.seller }} · {{ l.createdAt | timeAgo }}
      </span>
    </div>
    <app-price-button [price]="l.price" [dust]="dust()" [mine]="l.mine" [name]="l.name" [busy]="busy()" (pressed)="buy.emit()" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
      // Rejilla de hasta cientos de anuncios: lo que no se ve ni se maqueta ni se pinta (como el inventario). El margen
      // deja ver el halo y la subida al pasar el ratón; al volar a Inventario se quita (si no, se recortaría).
      content-visibility: auto;
      contain-intrinsic-size: auto 320px;
      overflow-clip-margin: 16px;
    }
    :host(.is-flying) {
      content-visibility: visible;
    }
    .lst {
      position: relative;
      display: block;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;
      border-radius: 6px;

      app-holo-card {
        transition: translate var(--dur-2) var(--ease-out);
      }
      &:hover app-holo-card {
        translate: 0 -4px;
      }
      &:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 4px;
      }
    }
    .grade {
      position: absolute;
      left: 6px;
      bottom: 6px;
      z-index: 8;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgb(10 12 18 / 0.86);
      box-shadow: inset 0 0 0 1px var(--border);
      color: var(--text);
      font: 800 11px var(--font-display);
      letter-spacing: 0.02em;
      white-space: nowrap;
    }
    .grade--gold {
      background: var(--tier-hyper-fill);
      box-shadow: none;
      color: #1a1406;
    }
    .grade--silver {
      box-shadow: inset 0 0 0 1px rgb(220 226 236 / 0.8);
    }
    .stamp {
      position: absolute;
      left: 50%;
      top: 40%;
      translate: -50% 0;
      z-index: 9;
      padding: 6px 12px;
      border-radius: 10px;
      border: 2px solid var(--accent);
      background: rgb(10 12 18 / 0.85);
      color: var(--accent);
      font: 800 15px var(--font-display);
      white-space: nowrap;
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .name {
      font-size: 13.5px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ra {
      display: flex;
      min-width: 0;
      font-size: 11.5px;
      white-space: nowrap;

      .rarity-pill {
        font-size: 11.5px;
        gap: 5px;
        flex: none;
        max-width: 70%;
        overflow: hidden;
        text-overflow: ellipsis;

        &::before {
          width: 7px;
          height: 7px;
        }
      }
    }
    .set {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .faint {
      color: var(--text-faint);
    }
    .who {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
    }
    .av {
      flex: none;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--bg-elev-3);
      color: var(--text);
      font: 700 9px var(--font-display);
    }
  `,
})
export class ListingCardComponent {
  readonly listing = input.required<ListingView>();
  readonly dust = input.required<number>();
  readonly busy = input(false);
  readonly flying = input(false, { transform: booleanAttribute });
  readonly gone = input(false, { transform: booleanAttribute });
  readonly open = output<void>();
  readonly buy = output<void>();

  protected readonly flag = computed(() => listingFlag(this.listing()));
  protected readonly gradeText = computed(() => {
    const n = clampGrade(this.listing().grade ?? 1);
    return `${GRADE_WORDS[n].toUpperCase()} ${n}`;
  });
  protected readonly flagText = computed(() => {
    const l = this.listing();
    return this.flag() === 'mine' ? 'Tu anuncio' : this.flag() === 'need' ? 'Te falta' : `La tienes ×${l.owned}`;
  });
}
