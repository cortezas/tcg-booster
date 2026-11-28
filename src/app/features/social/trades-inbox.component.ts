import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { Trade, TradeLine, tradeErrorMessage, TradeService } from '../../core/social/trade.service';
import { TimeAgoPipe } from '../../shared/pipes/time-ago.pipe';

const STATUS_ES: Record<Trade['status'], string> = {
  pending: 'Pendiente',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
};

/** Bandeja de intercambios: recibidos (aceptar/rechazar), enviados (cancelar) e historial. */
@Component({
  selector: 'app-trades-inbox',
  imports: [RouterLink, NgTemplateOutlet, TimeAgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (list.isLoading() && !list.hasValue()) {
      <ul class="trades" aria-busy="true" aria-label="Cargando intercambios">
        @for (i of [1, 2]; track i) { <li class="trade"><span class="skeleton sk"></span></li> }
      </ul>
    } @else if (list.error()) {
      <div class="empty-state">
        <h2>No se pudieron cargar los cambios</h2>
        <p>{{ errorText(list.error()) }}</p>
        <button type="button" class="btn btn--ghost" (click)="list.reload()">Reintentar</button>
      </div>
    } @else {
      <ul class="trades">
        @for (t of sorted(); track t.id) {
          <li class="trade" [class.trade--pending]="t.status === 'pending'">
            <div class="trade__head">
              <span>
                @if (isIncoming(t)) {
                  <a [routerLink]="['/social', t.from.username]"><strong>{{ t.from.username }}</strong></a> te propone un cambio
                } @else {
                  Propuesto a <a [routerLink]="['/social', t.to.username]"><strong>{{ t.to.username }}</strong></a>
                }
              </span>
              <span class="badge" [class.badge--active]="t.status === 'accepted'">{{ status(t) }}</span>
            </div>
            <div class="trade__sides">
              <div class="side">
                <span class="eyebrow">Das</span>
                <ng-container *ngTemplateOutlet="lines; context: { $implicit: give(t) }" />
              </div>
              <div class="side">
                <span class="eyebrow">Recibes</span>
                <ng-container *ngTemplateOutlet="lines; context: { $implicit: get(t) }" />
              </div>
            </div>
            <p class="muted tiny">{{ (t.resolvedAt ?? t.createdAt) | timeAgo }}</p>
            @if (errors()[t.id]; as err) {
              <p class="error" role="alert">{{ err }}</p>
            }
            @if (t.status === 'pending') {
              <div class="trade__actions">
                @if (isIncoming(t)) {
                  <button type="button" class="btn btn--ghost" [disabled]="busy() === t.id" (click)="respond(t, false)">Rechazar</button>
                  <button type="button" class="btn btn--primary" [disabled]="busy() === t.id" (click)="respond(t, true)">
                    {{ busy() === t.id ? 'Cambiando…' : 'Aceptar' }}
                  </button>
                } @else {
                  <button type="button" class="btn btn--ghost" [disabled]="busy() === t.id" (click)="cancel(t)">Cancelar propuesta</button>
                }
              </div>
            }
          </li>
        } @empty {
          <li class="empty-state">
            <h2>Sin cambios todavía</h2>
            <p>Entra en el perfil de un amigo, elige repetidas suyas y tuyas y propón un cambio.</p>
          </li>
        }
      </ul>
    }

    <ng-template #lines let-items>
      @if (items.length) {
        <ul class="lines">
          @for (l of items; track l.cardId) {
            <li class="line" [attr.data-tier]="l.tier" [attr.aria-label]="l.name + (l.qty > 1 ? ' ×' + l.qty : '')">
              <img [src]="l.imageSmall" alt="" loading="lazy" draggable="false" />
              @if (l.qty > 1) { <span class="line__qty num">×{{ l.qty }}</span> }
            </li>
          }
        </ul>
      } @else {
        <p class="muted tiny nothing">Nada</p>
      }
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
    }
    .trades {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .trade {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 14px;
      border-radius: var(--radius);
      background: var(--bg-elev);
      box-shadow: inset 0 0 0 1px var(--border-soft);
    }
    .trade--pending {
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
    }
    .trade__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 0.92rem;
    }
    .trade__head a {
      color: var(--text);
    }
    .trade__sides {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .side {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .lines {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .line {
      position: relative;
      width: 40px;
      aspect-ratio: 63 / 88;
      border-radius: 4.6% / 3.4%;
      overflow: hidden;
      background: var(--silhouette);
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--tier) 60%, transparent);
    }
    .line img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .line__qty {
      position: absolute;
      right: 1px;
      bottom: 1px;
      padding: 0 3px;
      border-radius: 4px;
      font-size: 0.6rem;
      background: rgb(10 12 18 / 0.85);
    }
    .nothing {
      margin: 0;
    }
    .tiny {
      font-size: 0.75rem;
      margin: 0;
    }
    .error {
      margin: 0;
      font-size: 0.85rem;
      color: #ff9c9c;
    }
    .trade__actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .trade__actions .btn:only-child {
      grid-column: 1 / -1;
    }
    .sk {
      display: block;
      height: 120px;
    }
  `,
})
export class TradesInboxComponent {
  private readonly trades = inject(TradeService);
  private readonly auth = inject(AuthService);

  protected readonly list = resource({ loader: () => this.trades.load() });
  protected readonly busy = signal<number | null>(null);
  protected readonly errors = signal<Record<number, string>>({});

  /** Pendientes recibidos primero, luego pendientes enviados, luego el historial. */
  protected readonly sorted = computed(() => {
    const all = this.list.hasValue() ? this.trades.trades() : [];
    const rank = (t: Trade) => (t.status !== 'pending' ? 2 : this.isIncoming(t) ? 0 : 1);
    return [...all].sort((a, b) => rank(a) - rank(b) || b.createdAt - a.createdAt);
  });

  protected isIncoming(t: Trade): boolean {
    return t.to.id === this.auth.user()?.id;
  }

  /** Desde mi punto de vista: lo que doy y lo que recibo. */
  protected give(t: Trade): TradeLine[] {
    return this.isIncoming(t) ? t.request : t.offer;
  }
  protected get(t: Trade): TradeLine[] {
    return this.isIncoming(t) ? t.offer : t.request;
  }

  protected status(t: Trade): string {
    return STATUS_ES[t.status];
  }

  protected async respond(t: Trade, accept: boolean): Promise<void> {
    await this.run(t, () => this.trades.respond(t.id, accept));
  }

  protected async cancel(t: Trade): Promise<void> {
    await this.run(t, () => this.trades.cancel(t.id));
  }

  private async run(t: Trade, action: () => Promise<void>): Promise<void> {
    this.busy.set(t.id);
    this.errors.update((e) => ({ ...e, [t.id]: '' }));
    try {
      await action();
    } catch (err) {
      this.errors.update((e) => ({ ...e, [t.id]: tradeErrorMessage(err) }));
    } finally {
      this.busy.set(null);
    }
  }

  protected errorText(err: unknown): string {
    return tradeErrorMessage(err);
  }
}
