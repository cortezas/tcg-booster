import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';

import { CardValuesService } from '../../../core/economy/card-values.service';
import { CollectionService } from '../../../core/collection/collection.service';
import { CardDetailComponent, cardNavOf, stepIn } from '../../collection/components/card-detail.component';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { pullScore } from '../../../core/pack/pack-opener';
import { tierScore } from '../../../core/models';
import { RevealItem } from './reveal-item';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';
import { RouterLink } from '@angular/router';
import { euros, PriceFile } from '../../../core/data/card-info.service';
import { summaryStats } from '../summary-stats';

@Component({
  selector: 'app-pack-summary',
  imports: [HoloCardComponent, CardDetailComponent, RarityLabelPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="layout">
    <div class="main">
    <header class="head">
      @if (god()) {
        <span class="god" role="status">Sobre dios · todas holo o mejor</span>
      }
      <span class="eyebrow">
        @if (packs() > 1) {
          Resumen de {{ packs() }} sobres · {{ items().length }} cartas
        } @else {
          Resumen del sobre
        }
      </span>
      <h2 class="title">
        @if (newCount() > 0) {
          {{ newCount() }} {{ newCount() === 1 ? 'carta nueva' : 'cartas nuevas' }}
        } @else {
          Sin novedades esta vez
        }
      </h2>
      @if (sorted()[0]; as best) {
        <p class="best" [attr.data-tier]="best.pulled.tier">
          Mejor carta: <strong>{{ best.pulled.card.name }} · {{ best.pulled.card.rarity | rarityLabel }}</strong>
        </p>
      }
    </header>
    <ul class="grid">
      @for (item of shown(); track $index) {
        <li
          class="cell"
          [class.is-best]="$first"
          role="button"
          tabindex="0"
          [attr.aria-label]="'Ver ' + item.pulled.card.name + ' en grande'"
          (click)="selected.set(item)"
          (keydown.enter)="selected.set(item)"
        >
          <app-holo-card
            [card]="item.pulled.card"
            [tier]="item.pulled.tier"
            [reverse]="item.pulled.reverse"
            [gyro]="$first"
          />
          @if (item.isNew) {
            <span class="badge badge--new">¡NUEVA!</span>
          }
          @if (item.pulled.reverse) {
            <span class="reverse-tag">Holo inverso</span>
          }
          @if (item.pulled.serial; as n) {
            <span class="serial-tag num">{{ n < 10 ? '0' + n : n }}/10</span>
          }
          <span class="cell__name">{{ item.pulled.card.name }}</span>
        </li>
      }
    </ul>
    @if (hidden() > 0) {
      <p class="more muted">y {{ hidden() }} cartas más (comunes y repetidas)</p>
    }
    </div>

    <!-- Panel (ordenador): mejor carta, colección antes → después, valor, repetidas, polvo y XP. -->
    <aside class="side" aria-label="Datos del sobre">
      <div class="panel">
        @if (stats().best; as best) {
          <span class="panel__kicker">Mejor carta</span>
          <strong class="panel__best" [attr.data-tier]="best.pulled.tier">{{ best.pulled.card.name }} · {{ best.pulled.card.rarity | rarityLabel }}</strong>
          <span class="panel__sep" aria-hidden="true"></span>
        }
        @if (collectionTotal() > 0) {
          <div class="row"><span>Colección</span><span class="num">{{ collectionAfter() - stats().newCount }} → {{ collectionAfter() }} / {{ collectionTotal() }}</span></div>
          <div class="bar" aria-hidden="true">
            <span class="bar__before" [style.width.%]="pctOf(collectionAfter() - stats().newCount)"></span>
            <span class="bar__new" [style.width.%]="pctOf(stats().newCount)"></span>
          </div>
        }
        @if (stats().value !== null) {
          <div class="row"><span>Valor {{ packs() > 1 ? 'de los sobres' : 'del sobre' }}</span><span class="num price">{{ eur(stats().value!) }}</span></div>
        }
        <div class="row"><span>Repetidas</span><span class="num">{{ stats().dupes }}</span></div>
        @if (stats().dust > 0) {
          <div class="row"><span>Si las conviertes</span><span class="num dust">+{{ stats().dust.toLocaleString('es-ES') }} polvo</span></div>
        }
        <div class="row"><span>Pase</span><span class="num xp">+{{ stats().xp.toLocaleString('es-ES') }} XP</span></div>
      </div>
    </aside>
    </div>

    <div class="actions">
      <button type="button" class="btn btn--primary" (click)="again.emit()">
        {{ packs() > 1 ? 'Abrir otros ' + packs() : 'Abrir otro sobre' }}
      </button>
      @if (showWall()) {
        <a class="btn btn--ghost actions__wall" routerLink="/social">Ver en el muro</a>
      }
      <button type="button" class="btn btn--ghost" (click)="collection.emit()">Volver a la expansión</button>
    </div>

    @if (selected(); as s) {
      <app-card-detail
        [card]="s.pulled.card"
        [tier]="s.pulled.tier"
        [entry]="entries().get(s.pulled.card.id)"
        [gameId]="gameId()"
        [isNew]="s.isNew"
        [nav]="selectedNav()"
        (step)="stepSelected($event)"
        (closed)="selected.set(null)"
      />
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .side {
      display: none;
    }
    @media (min-width: 1024px) {
      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 320px;
        gap: 32px;
        align-items: start;
      }
      .side {
        display: block;
        position: sticky;
        top: 24px;
      }
      /* En el ordenador, rejilla de 5 iguales: la mejor va primera con su brillo, sin ocupar toda la fila. */
      .cell.is-best {
        grid-column: auto;
        width: auto;
        justify-self: stretch;
      }
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 18px;
      border-radius: 20px;
      background: var(--bg-elev);
      box-shadow: inset 0 0 0 1px var(--border-soft);
    }
    .panel__kicker {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--text-faint);
    }
    .panel__best {
      font-family: var(--font-display);
      font-size: 1rem;
      color: var(--tier);
    }
    .panel__sep {
      height: 1px;
      background: var(--border-soft);
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      font-size: 0.85rem;
      color: var(--text-dim);
    }
    .row .num {
      color: var(--text);
    }
    .row .price {
      color: var(--price);
    }
    .row .dust {
      color: var(--dust);
    }
    .row .xp {
      color: var(--accent-2);
    }
    .bar {
      display: flex;
      height: 6px;
      border-radius: 999px;
      overflow: hidden;
      background: var(--bg-elev-3);
    }
    .bar__before {
      background: var(--text-faint);
    }
    .bar__new {
      background: var(--success);
    }
    .head {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 20px;
    }
    .god {
      align-self: flex-start;
      padding: 6px 12px;
      border-radius: 999px;
      font-weight: 800;
      font-size: 0.8rem;
      letter-spacing: 0.04em;
      color: #1a1405;
      background: var(--tier-hyper-fill);
      box-shadow: 0 0 24px rgb(242 193 78 / 0.45);
    }
    .title {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 1.6rem;
      letter-spacing: -0.02em;
    }
    .best {
      margin: 0;
      color: var(--text-dim);
    }
    .best strong {
      color: var(--tier);
    }
    .grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px 10px;
      @media (min-width: 640px) {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
    }
    .cell {
      position: relative;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
      animation: rise 0.4s backwards;
    }
    .cell.is-best {
      grid-column: 1 / -1;
      width: min(60%, 260px);
      justify-self: center;
    }
    @for $i from 1 through 15 {
      .cell:nth-child(#{$i}) {
        animation-delay: #{$i * 40}ms;
      }
    }
    .cell__name {
      font-size: 0.72rem;
      color: var(--text-dim);
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .serial-tag {
      position: absolute;
      top: 6px;
      left: 6px;
      z-index: 3;
      padding: 1px 7px;
      border-radius: 99px;
      font-size: 0.68rem;
      font-weight: 800;
      color: #1a1200;
      background: linear-gradient(90deg, #fff3b0, #ffd56b);
    }
    .reverse-tag {
      position: absolute;
      left: 4px;
      top: 4px;
      z-index: 2;
      padding: 2px 6px;
      border-radius: 999px;
      font-size: 0.56rem;
      font-weight: 700;
      color: #0a0c12;
      background: linear-gradient(115deg, hsl(190 100% 80%), hsl(300 100% 82%), hsl(50 100% 78%));
    }
    .is-best .reverse-tag {
      font-size: 0.72rem;
      padding: 4px 9px;
    }
    .badge--new {
      position: absolute;
      top: -6px;
      right: -4px;
      padding: 3px 7px;
      font-size: 0.6rem;
      z-index: 2;
    }
    .is-best .badge--new {
      font-size: 0.75rem;
      padding: 5px 10px;
    }
    .more {
      margin: 16px 0 0;
      text-align: center;
      font-size: 0.85rem;
    }
    /* Botones siempre a mano: pegados abajo aunque el resumen sea largo. */
    .actions {
      position: sticky;
      bottom: 0;
      z-index: 5;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin: 20px calc(var(--page-pad) * -1) 0;
      padding: 18px var(--page-pad) calc(12px + env(safe-area-inset-bottom));
      background: linear-gradient(to bottom, transparent, var(--bg) 34%);
      @media (min-width: 640px) {
        display: flex;
        justify-content: center;
      }
      @media (min-width: 1024px) {
        justify-content: flex-end;
        margin: 20px 0 0;
        padding: 18px 0 20px;
      }
    }
    .cell {
      cursor: pointer;
      border-radius: 8px;
      outline: none;
    }
    .cell:focus-visible {
      box-shadow: 0 0 0 2px var(--focus);
    }
    @keyframes rise {
      from {
        opacity: 0;
        transform: translateY(16px);
      }
    }
  `,
})
export class PackSummaryComponent {
  private readonly collectionService = inject(CollectionService);
  protected readonly entries = this.collectionService.entries;

  readonly items = input.required<RevealItem[]>();
  /** Juego del sobre (para el dorso y la ficha de la carta ampliada). */
  readonly gameId = input<string>();
  /** Carta abierta en grande (como en la colección: inclinar, girar, ampliar). */
  protected readonly selected = signal<RevealItem | null>(null);
  private readonly selectedIndex = computed(() => {
    const s = this.selected();
    return s ? this.shown().indexOf(s) : -1;
  });
  protected readonly selectedNav = computed(() =>
    cardNavOf(this.shown(), this.selectedIndex(), (i) => i.pulled.card, 'Tu sobre'),
  );
  protected stepSelected(dir: -1 | 1): void {
    const next = stepIn(this.shown(), this.selectedIndex(), dir);
    if (next) this.selected.set(next);
  }
  readonly god = input(false);
  /** Sobres de la tanda (1 = resumen normal). */
  readonly packs = input(1);
  /** Colección de la expansión después del sobre y total (panel del ordenador). */
  readonly collectionAfter = input(0);
  readonly collectionTotal = input(0);
  /** Precios de la expansión (valor del sobre). */
  readonly prices = input<PriceFile | null>(null);
  /** Hay muro (Social con cuenta): enlace "Ver en el muro" si salió algo bueno. */
  readonly social = input(false);
  readonly again = output<void>();
  readonly collection = output<void>();

  /** La mejor carta primero (destacada), luego el resto de mejor a peor. */
  protected readonly sorted = computed(() =>
    [...this.items()].sort((a, b) => pullScore(b.pulled) - pullScore(a.pulled)),
  );
  protected readonly newCount = computed(() => this.items().filter((i) => i.isNew).length);

  /** En tandas se muestran las 15 mejores (siempre todas las nuevas buenas van primero por valor). */
  protected readonly shown = computed(() => (this.packs() > 1 ? this.sorted().slice(0, 15) : this.sorted()));
  protected readonly hidden = computed(() => this.items().length - this.shown().length);

  private readonly values = inject(CardValuesService);
  protected readonly stats = computed(() =>
    summaryStats(this.items(), this.packs(), this.prices(), ({ pulled }) =>
      this.values.dust({ gameId: this.gameId(), expansionId: pulled.card.expansionId, rarity: pulled.card.rarity, tier: pulled.tier }),
    ),
  );
  /** Las tiradas con holo o mejor salen solas en el muro de Social. */
  protected readonly showWall = computed(() => {
    const best = this.stats().best;
    return this.social() && !!best && tierScore(best.pulled.tier) >= tierScore('holo');
  });

  protected pctOf(n: number): number {
    return this.collectionTotal() ? Math.max(0, (n / this.collectionTotal()) * 100) : 0;
  }
  protected eur(n: number): string {
    return euros(n);
  }
}
