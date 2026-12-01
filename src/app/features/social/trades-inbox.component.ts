import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { Profile } from '../../core/social/social.service';
import { Trade, TradeLine, tradeErrorMessage, TradeService } from '../../core/social/trade.service';
import { timeAgo } from '../../shared/pipes/time-ago.pipe';

const STATUS_ES: Record<Trade['status'], string> = {
  pending: 'Pendiente',
  accepted: 'Hecho',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
};

/**
 * Bandeja de cambios (rediseño v2): una fila por cambio con su estado (Pendiente, Enviado, Completado…); los
 * pendientes salen abiertos con las cartas y los botones, el historial se despliega al tocarlo.
 */
@Component({
  selector: 'app-trades-inbox',
  imports: [RouterLink, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (list.isLoading() && !list.hasValue()) {
      <ul class="trades" aria-busy="true" aria-label="Cargando cambios">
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
            <details [open]="t.status === 'pending'">
              <summary class="trade__head">
                <span class="avatar" aria-hidden="true">{{ other(t).username.slice(0, 1).toUpperCase() }}</span>
                <span class="trade__text">
                  <strong>{{ other(t).username }} · {{ count(give(t)) }} por {{ count(get(t)) }}</strong>
                  <span class="muted tiny">{{ subtitle(t) }}</span>
                </span>
                <span class="status" [attr.data-kind]="badge(t).kind">{{ badge(t).text }}</span>
              </summary>
              <div class="trade__body">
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
                @if (errors()[t.id]; as err) {
                  <p class="error" role="alert">{{ err }}</p>
                }
                @if (t.status === 'pending') {
                  <div class="trade__actions">
                    @if (isIncoming(t)) {
                      <button type="button" class="btn btn--primary" [disabled]="busy() === t.id" (click)="respond(t, true)">
                        {{ busy() === t.id ? 'Cambiando…' : 'Aceptar' }}
                      </button>
                      <a class="btn btn--ghost" [routerLink]="['/social', t.from.username]">Contraoferta</a>
                      <button type="button" class="btn btn--ghost" [disabled]="busy() === t.id" (click)="respond(t, false)">Rechazar</button>
                    } @else {
                      <button type="button" class="btn btn--ghost" [disabled]="busy() === t.id" (click)="cancel(t)">Cancelar propuesta</button>
                    }
                  </div>
                }
              </div>
            </details>
          </li>
        } @empty {
          <li class="empty-state">
            <h2>Sin cambios todavía</h2>
            <p>Elige a un amigo, marca repetidas suyas y tuyas y propón un cambio.</p>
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
      gap: 8px;
    }
    .trade {
      border-radius: 16px;
      background: var(--bg-elev);
    }
    .trade--pending {
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent);
    }
    .trade__head {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 14px;
      list-style: none;
      cursor: pointer;
      border-radius: 16px;
    }
    .trade__head::-webkit-details-marker {
      display: none;
    }
    .trade__head:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 2px;
    }
    .avatar {
      flex: none;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--bg-elev-3);
      font-weight: 700;
    }
    .trade__text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 0.875rem;
    }
    .status {
      flex: none;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.68rem;
      font-weight: 700;
      background: var(--bg-elev-3);
      color: var(--text-dim);
    }
    .status[data-kind='alert'] {
      background: color-mix(in srgb, var(--danger) 15%, transparent);
      color: var(--danger-text);
    }
    .status[data-kind='ok'] {
      background: color-mix(in srgb, var(--success) 15%, transparent);
      color: var(--price);
    }
    .trade__body {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 0 14px 14px;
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
      width: 48px;
      aspect-ratio: 63 / 88;
      border-radius: 4.6% / 3.4%;
      overflow: hidden;
      background: var(--silhouette);
      box-shadow: 0 0 0 1.5px var(--tier, var(--border));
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
    .nothing,
    .tiny {
      margin: 0;
      font-size: 0.75rem;
    }
    .error {
      margin: 0;
      font-size: 0.85rem;
      color: var(--danger-text);
    }
    .trade__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .trade__actions .btn {
      flex: 1;
      min-height: 44px;
      padding: 0 12px;
      border-radius: 12px;
      font-size: 0.875rem;
    }
    .sk {
      display: block;
      height: 72px;
      border-radius: 16px;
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

  protected other(t: Trade): Profile {
    return this.isIncoming(t) ? t.from : t.to;
  }
  protected count(lines: readonly TradeLine[]): string {
    const n = lines.reduce((s, l) => s + l.qty, 0);
    return `${n} ${n === 1 ? 'carta' : 'cartas'}`;
  }
  protected subtitle(t: Trade): string {
    if (t.status === 'pending') return this.isIncoming(t) ? `Te lo propuso ${timeAgo(t.createdAt)}` : `Esperando a ${t.to.username}`;
    return `${STATUS_ES[t.status]} ${timeAgo(t.resolvedAt ?? t.createdAt)}`;
  }
  /** Pastilla de estado: Pendiente (te toca), Enviado, Completado, Rechazado o Cancelado. */
  protected badge(t: Trade): { text: string; kind: 'alert' | 'ok' | 'muted' } {
    if (t.status === 'pending') return this.isIncoming(t) ? { text: 'Pendiente', kind: 'alert' } : { text: 'Enviado', kind: 'muted' };
    if (t.status === 'accepted') return { text: 'Completado', kind: 'ok' };
    return { text: t.status === 'rejected' ? 'Rechazado' : 'Cancelado', kind: 'muted' };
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
