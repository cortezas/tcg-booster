import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';

import { SeasonService } from '../../../core/economy/season.service';
import { WILDCARD_NAME, wildcardFor } from '../../../core/economy/season';
import { CollectionService } from '../../../core/collection/collection.service';
import { InsufficientDustError } from '../../../core/collection/collection.repository';
import { CRAFT_COST } from '../../../core/economy/dust';
import { Card, GameId, RarityTier } from '../../../core/models';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';

/** Hoja para comprar con polvo una carta que te falta. */
@Component({
  selector: 'app-craft-sheet',
  imports: [RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="'Comprar ' + card().name">
      <div class="art" [attr.data-tier]="tier()">
        <img [src]="card().imageSmall" alt="" draggable="false" />
      </div>
      <div class="info">
        <span class="eyebrow">Te falta</span>
        <h2>{{ card().name }}</h2>
        <p class="rarity" [attr.data-tier]="tier()"><span class="dot"></span>{{ card().rarity | rarityLabel }} <span class="num muted">· {{ card().number }}</span></p>
        <dl class="price">
          <dt>Cuesta</dt>
          <dd class="num">{{ cost().toLocaleString('es-ES') }} de polvo</dd>
          <dt>Tienes</dt>
          <dd class="num">{{ dust().toLocaleString('es-ES') }}</dd>
        </dl>
        @if (!enough()) {
          <p class="muted small">Te faltan {{ (cost() - dust()).toLocaleString('es-ES') }} de polvo. Convierte repetidas para conseguirlo.</p>
        }
        <p class="error" role="alert">{{ error() }}</p>
        <button type="button" class="wish" [class.on]="wished()" [attr.aria-pressed]="wished()" (click)="toggleWish()">
          <svg width="16" height="16" viewBox="0 0 24 24" [attr.fill]="wished() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
          {{ wished() ? 'En tu lista de deseos' : 'Añadir a deseos' }}
        </button>
      </div>
      @if (wildcard(); as w) {
        <button type="button" class="btn wild" [disabled]="busy()" (click)="redeem(w)">
          Usar {{ wildName(w) }} <span class="muted small">(te quedan {{ season.items()[w] }})</span>
        </button>
      }
      <div class="actions">
        <button type="button" class="btn btn--ghost" (click)="closed.emit()">Cerrar</button>
        <button type="button" class="btn btn--primary" [disabled]="!enough() || busy()" (click)="buy()">
          {{ busy() ? 'Comprando…' : 'Comprar' }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .wild {
      width: 100%;
      margin-top: 4px;
      color: #1a1200;
      background: linear-gradient(90deg, #ffe9a8, #ffcf5a);
      border: 0;
    }
    .wild .muted {
      color: rgb(26 18 0 / 0.7);
    }
    :host {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: grid;
      align-items: end;
      justify-items: center;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgb(5 6 10 / 0.75);
    }
    .sheet {
      position: relative;
      width: min(100%, 460px);
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr);
      gap: 16px;
      padding: 20px var(--page-pad) calc(20px + env(safe-area-inset-bottom));
      border-radius: var(--radius-lg) var(--radius-lg) 0 0;
      background: var(--bg-elev);
      box-shadow: var(--shadow-2);
      @media (min-width: 640px) {
        align-self: center;
        border-radius: var(--radius-lg);
      }
    }
    .art {
      aspect-ratio: 63 / 88;
      border-radius: 4.6% / 3.4%;
      overflow: hidden;
      box-shadow:
        0 0 0 1px color-mix(in srgb, var(--tier) 60%, transparent),
        0 0 24px color-mix(in srgb, var(--tier) 35%, transparent);
    }
    .art img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      filter: grayscale(0.6) brightness(0.8);
    }
    .info {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    h2 {
      font-family: var(--font-display);
      font-size: 1.15rem;
      overflow-wrap: anywhere;
    }
    .rarity {
      margin: 0;
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--tier);
      font-weight: 600;
      font-size: 0.9rem;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--tier-fill);
    }
    .price {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 2px 12px;
      margin: 6px 0 0;
      font-size: 0.9rem;
    }
    .price dt {
      color: var(--text-dim);
    }
    .price dd {
      margin: 0;
      font-weight: 700;
    }
    .small {
      margin: 0;
      font-size: 0.82rem;
    }
    .error {
      margin: 0;
      font-size: 0.85rem;
      color: #ff9c9c;
    }
    .error:empty {
      display: none;
    }
    .wish {
      align-self: flex-start;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      margin-top: 4px;
      padding: 0 12px;
      border: 0;
      border-radius: 999px;
      background: var(--bg-elev-2);
      color: var(--text-dim);
      font: 600 0.8rem var(--font-body);
      cursor: pointer;
    }
    .wish.on {
      color: var(--tier-ultra);
      background: color-mix(in srgb, var(--tier-ultra) 14%, var(--bg-elev-2));
    }
    .actions {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
  `,
})
export class CraftSheetComponent {
  private readonly collection = inject(CollectionService);

  readonly card = input.required<Card>();
  readonly tier = input.required<RarityTier>();
  readonly gameId = input.required<GameId>();
  readonly closed = output<void>();
  readonly crafted = output<void>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly cost = computed(() => CRAFT_COST[this.tier()]);
  protected readonly dust = computed(() => this.collection.wallet().dust);
  protected readonly enough = computed(() => this.dust() >= this.cost());

  protected readonly wished = computed(() => this.collection.wishlist().has(this.card().id));

  // ── Comodines del pase de temporada ──
  protected readonly season = inject(SeasonService);
  /** El comodín más barato que sirve para esta carta (si tienes). */
  protected readonly wildcard = computed(() => wildcardFor(this.tier(), this.season.items()));
  protected wildName(w: keyof typeof WILDCARD_NAME): string {
    return WILDCARD_NAME[w].replace('Comodín', 'comodín');
  }

  protected async redeem(w: keyof typeof WILDCARD_NAME): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const c = this.card();
      await this.season.redeem(w, { cardId: c.id, gameId: this.gameId(), expansionId: c.expansionId });
      this.crafted.emit();
    } catch {
      this.error.set('No se pudo usar el comodín. Inténtalo otra vez.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async toggleWish(): Promise<void> {
    const c = this.card();
    try {
      await this.collection.toggleMark({ cardId: c.id, gameId: this.gameId(), expansionId: c.expansionId }, 'wish');
    } catch {
      this.error.set('No se pudo guardar en tu lista de deseos.');
    }
  }

  protected async buy(): Promise<void> {
    if (this.busy() || !this.enough()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const c = this.card();
      await this.collection.craft({ cardId: c.id, gameId: this.gameId(), expansionId: c.expansionId }, this.tier());
      this.crafted.emit();
    } catch (err) {
      this.error.set(
        err instanceof InsufficientDustError
          ? err.message
          : typeof navigator !== 'undefined' && !navigator.onLine
            ? 'Sin conexión. Inténtalo al volver a tener red.'
            : 'No se pudo comprar. Inténtalo otra vez.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
