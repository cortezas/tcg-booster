import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';

import { CardValuesService } from '../../core/economy/card-values.service';
import { NgTemplateOutlet } from '@angular/common';

import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { CRAFT_COST } from '../../core/economy/dust';
import { Profile } from '../../core/social/social.service';
import { DAILY_GOLDEN_LIMIT, DAILY_TRADE_LIMIT, GOLDEN_LIMIT_MESSAGE, goldenIn, goldenNames, TRADE_LIMIT_MESSAGE } from '../../core/social/trade-limit';
import { Trade, TradeLine, tradeErrorMessage, TradeService } from '../../core/social/trade.service';
import { CardSpreadComponent, SpreadCard } from '../../shared/components/card-spread/card-spread.component';
import { TradeBalanceComponent } from '../../shared/components/trade-balance/trade-balance.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { timeAgo } from '../../shared/pipes/time-ago.pipe';
import { ToastService } from '../../shared/services/toast.service';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../shared/pipes/is-vinyl.pipe';

/** Duración de «¡Trato hecho!» (el diseño: 3,1 s; la mesa se va a los 2,6 s). */
const DEAL_MS = 3100;

/** Valor de un lado del cambio, en polvo (lo que usa la regla del doble). */
export function linesValue(lines: readonly TradeLine[], valueOf: (l: TradeLine) => number = (l) => CRAFT_COST[l.tier]): number {
  return lines.reduce((n, l) => n + valueOf(l) * l.qty, 0);
}

/** Cartas para el abanico: hasta 3 (o 5 si hay 5 o más), repitiendo las que van ×N. */
export function spreadOf(lines: readonly TradeLine[]): SpreadCard[] {
  const all = lines.flatMap((l) =>
    Array.from({ length: Math.min(l.qty, 5) }, (_, i) => ({
      key: `${l.cardId}#${i}`,
      card: { name: l.name, imageSmall: l.imageSmall },
      tier: l.tier,
    })),
  );
  return all.slice(0, all.length >= 5 ? 5 : 3);
}

/**
 * Social → Cambios (rediseño fase 12). Cada cambio es una «mesa»: lo que das, lo que recibes y el balance en medio.
 * Arriba lo que espera tu respuesta (mesas completas), luego lo que espera a tus amigos (filas) y el historial plegado.
 * Aceptar lanza «¡Trato hecho!» mientras el servidor hace el cambio (`respond_trade`, atómico).
 * `sample` + `me` pintan cambios de prueba sin servidor (página /piezas).
 */
@Component({
  selector: 'app-trades-inbox',
  imports: [VinylComponent, IsVinylPipe, NgTemplateOutlet, CardSpreadComponent, TradeBalanceComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trades-inbox.component.html',
  styleUrl: './trades-inbox.component.scss',
})
export class TradesInboxComponent {
  protected readonly trades = inject(TradeService);
  private readonly auth = inject(AuthService);
  private readonly collection = inject(CollectionService);
  private readonly toast = inject(ToastService);

  /** Cambios de prueba (sin servidor). */
  readonly sample = input<Trade[] | null>(null);
  /** Tu id en los cambios de prueba. */
  readonly me = input<string | null>(null);
  /** «Proponer un cambio» (el padre abre la hoja para elegir amigo). */
  readonly propose = output<void>();

  protected readonly list = resource({
    params: () => ({ sample: this.sample() }),
    loader: ({ params }) => (params.sample ? Promise.resolve(params.sample) : this.trades.load()),
  });
  /** Cambios de prueba ya resueltos (id → estado). */
  private readonly sampleDone = signal<ReadonlyMap<number, Trade['status']>>(new Map());

  protected readonly busy = signal<number | null>(null);
  protected readonly errors = signal<Record<number, string>>({});
  /** Mesa que está haciendo «¡Trato hecho!» (se pinta aunque el servidor ya la haya pasado al historial). */
  protected readonly deal = signal<Trade | null>(null);
  protected readonly histOpen = signal(false);

  private readonly all = computed<Trade[]>(() => {
    const sample = this.sample();
    if (sample) {
      const done = this.sampleDone();
      return sample.map((t) => (done.has(t.id) ? { ...t, status: done.get(t.id)!, resolvedAt: Date.now() } : t));
    }
    return this.list.hasValue() ? this.trades.trades() : [];
  });

  /** Posición de la mesa que se está aceptando (para que no salte mientras se anima). */
  private dealIndex = 0;
  protected readonly incoming = computed(() => {
    const d = this.deal();
    const list = this.all().filter((t) => t.status === 'pending' && this.isIncoming(t) && t.id !== d?.id);
    if (d) list.splice(Math.min(this.dealIndex, list.length), 0, d);
    return list;
  });
  protected readonly outgoing = computed(() => this.all().filter((t) => t.status === 'pending' && !this.isIncoming(t)));
  protected readonly history = computed(() =>
    this.all()
      .filter((t) => t.status !== 'pending' && t.id !== this.deal()?.id)
      .sort((a, b) => (b.resolvedAt ?? b.createdAt) - (a.resolvedAt ?? a.createdAt)),
  );
  protected readonly loading = computed(() => !this.sample() && this.list.isLoading() && !this.list.hasValue());
  protected readonly failed = computed(() => !this.sample() && !!this.list.error() && !this.list.hasValue());
  protected readonly empty = computed(() => !this.loading() && !this.failed() && !this.all().length);
  /** Copias que te sobran (cada carta que tienes más de una vez). */
  protected readonly duplicates = computed(() => {
    let n = 0;
    for (const e of this.collection.entries().values()) n += Math.max(0, e.count - 1);
    return n;
  });

  protected isIncoming(t: Trade): boolean {
    return t.to.id === (this.me() ?? this.auth.user()?.id);
  }
  /** Desde mi punto de vista: lo que doy y lo que recibo. */
  protected give(t: Trade): TradeLine[] {
    return this.isIncoming(t) ? t.request : t.offer;
  }
  protected get(t: Trade): TradeLine[] {
    return this.isIncoming(t) ? t.offer : t.request;
  }
  /** Polvo que doy / que recibo en este cambio (desde mi punto de vista). */
  protected giveDust(t: Trade): number {
    return (this.isIncoming(t) ? t.requestDust : t.offerDust) ?? 0;
  }
  protected getDust(t: Trade): number {
    return (this.isIncoming(t) ? t.offerDust : t.requestDust) ?? 0;
  }
  protected other(t: Trade): Profile {
    return this.isIncoming(t) ? t.from : t.to;
  }
  protected initial(p: Profile): string {
    return p.username.slice(0, 1).toUpperCase();
  }
  private readonly values = inject(CardValuesService);
  /** Valor de una carta del cambio: el de su expansión (si la línea la trae o la tienes) o, si no, el del tier. */
  private readonly unitValue = (l: TradeLine): number => {
    const e = this.collection.entries().get(l.cardId);
    return this.values.craft({ gameId: l.gameId ?? e?.gameId, expansionId: l.expansionId ?? e?.expansionId, rarity: l.rarity, tier: l.tier });
  };
  protected value(lines: readonly TradeLine[]): number {
    return linesValue(lines, this.unitValue);
  }
  protected cardValue(l: TradeLine): number {
    return this.unitValue(l) * l.qty;
  }
  protected spread(lines: readonly TradeLine[]): SpreadCard[] {
    return spreadOf(lines);
  }
  protected num(n: number): string {
    return n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
  }
  protected count(lines: readonly TradeLine[]): number {
    return lines.reduce((s, l) => s + l.qty, 0);
  }
  protected cards(n: number): string {
    return `${n} ${n === 1 ? 'carta' : 'cartas'}`;
  }
  protected ago(ms: number): string {
    return timeAgo(ms);
  }
  /** Balance desde quien PIDE: en un cambio que te llega pide tu amigo (lo que te pide frente a lo que te da). */
  protected balance(t: Trade): { give: number; get: number; asker: string | null } {
    return {
      give: linesValue(t.offer, this.unitValue) + (t.offerDust ?? 0),
      get: linesValue(t.request, this.unitValue) + (t.requestDust ?? 0),
      asker: this.isIncoming(t) ? t.from.username : null,
    };
  }
  protected historyText(t: Trade): string {
    const give = this.withDust(this.cards(this.count(this.give(t))), this.giveDust(t));
    const get = this.withDust(this.cards(this.count(this.get(t))), this.getDust(t));
    if (t.status === 'accepted') return `diste ${give} y recibiste ${get}`;
    return `${give} por ${get}`;
  }
  /** «2 cartas + ✦ 1.500» (o solo el polvo si no hay cartas). */
  protected withDust(cards: string, dust: number): string {
    if (!dust) return cards;
    return cards.startsWith('0 ') ? `✦ ${this.num(dust)}` : `${cards} + ✦ ${this.num(dust)}`;
  }
  protected historyBadge(t: Trade): { text: string; cls: string } {
    if (t.status === 'accepted') return { text: 'Aceptado', cls: 'badge--ok' };
    return { text: t.status === 'rejected' ? 'Rechazado' : 'Cancelado', cls: '' };
  }

  protected readonly limit = DAILY_TRADE_LIMIT;
  protected readonly goldenLimit = DAILY_GOLDEN_LIMIT;

  protected async accept(t: Trade, ev: Event): Promise<void> {
    if (this.busy() !== null) return;
    if (!this.sample() && this.trades.doneToday() >= DAILY_TRADE_LIMIT) {
      this.setError(t.id, TRADE_LIMIT_MESSAGE);
      return;
    }
    const golden = goldenIn([...t.offer, ...t.request]);
    if (!this.sample() && golden && this.trades.goldenToday() >= DAILY_GOLDEN_LIMIT) {
      this.setError(t.id, `${GOLDEN_LIMIT_MESSAGE} (Dorada${golden > 1 ? 's' : ''}: ${goldenNames([...t.offer, ...t.request])}.)`);
      return;
    }
    const table = (ev.target as HTMLElement).closest<HTMLElement>('.table');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.busy.set(t.id);
    this.setError(t.id, '');
    // Hace el cambio mientras la animación empieza; si falla, se para y se queda la mesa.
    const work = this.sample()
      ? new Promise<void>((r) => setTimeout(r, 400))
      : this.trades.respond(t.id, true);
    if (table && !reduced) this.measureDeal(table);
    this.dealIndex = Math.max(0, this.incoming().findIndex((x) => x.id === t.id));
    this.deal.set(t);
    try {
      await work;
    } catch (err) {
      this.deal.set(null);
      this.busy.set(null);
      this.setError(t.id, tradeErrorMessage(err));
      return;
    }
    // Sin movimiento: sin cruce, el sello se ve un momento y sale el aviso.
    await new Promise((r) => setTimeout(r, reduced ? 1200 : DEAL_MS));
    if (this.sample()) this.sampleDone.update((m) => new Map(m).set(t.id, 'accepted'));
    this.deal.set(null);
    this.busy.set(null);
    const got = this.get(t);
    const first = got[0];
    this.toast.show(
      first ? `Trato hecho · recibes ${first.name}${this.count(got) > 1 ? ` y ${this.count(got) - 1} más` : ''}` : 'Trato hecho',
      'swap',
    );
  }

  protected async reject(t: Trade): Promise<void> {
    await this.run(t, () => this.trades.respond(t.id, false), 'rejected', 'Cambio rechazado');
  }
  protected async cancel(t: Trade): Promise<void> {
    await this.run(t, () => this.trades.cancel(t.id), 'cancelled', 'Propuesta cancelada');
  }

  private async run(t: Trade, action: () => Promise<void>, status: Trade['status'], done: string): Promise<void> {
    this.busy.set(t.id);
    this.setError(t.id, '');
    try {
      if (this.sample()) this.sampleDone.update((m) => new Map(m).set(t.id, status));
      else await action();
      this.toast.show(done, 'check');
    } catch (err) {
      this.setError(t.id, tradeErrorMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  private setError(id: number, text: string): void {
    this.errors.update((e) => ({ ...e, [id]: text }));
  }

  /** Distancia entre los dos abanicos para que crucen de lado (en el móvil van uno encima del otro). */
  private measureDeal(table: HTMLElement): void {
    const give = table.querySelector<HTMLElement>('.side--give app-card-spread');
    const get = table.querySelector<HTMLElement>('.side--get app-card-spread');
    if (!give || !get) return;
    const a = give.getBoundingClientRect();
    const b = get.getBoundingClientRect();
    table.style.setProperty('--dx', `${b.left + b.width / 2 - (a.left + a.width / 2)}px`);
    table.style.setProperty('--dy', `${b.top + b.height / 2 - (a.top + a.height / 2)}px`);
  }

  protected retry(): void {
    this.list.reload();
  }
  protected errorText(): string {
    return tradeErrorMessage(this.list.error());
  }
  /** Ordenador: cartas de 104 px; móvil: 74 px (mesa apilada). */
  protected readonly cardW = signal(typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches ? 104 : 74);
}
