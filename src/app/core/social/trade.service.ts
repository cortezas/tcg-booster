import { Injectable, computed, inject, signal } from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { SupabaseClientProvider } from '../auth/supabase-client';
import { CollectionService } from '../collection/collection.service';
import { Card, RarityTier } from '../models';
import { PushService } from './push.service';
import { Profile } from './social.service';
import { goldenToday, tradesDoneToday } from './trade-limit';

export type TradeStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

/** Carta de un intercambio. Los datos de carta van copiados solo para mostrarla. */
export interface TradeLine {
  cardId: string;
  qty: number;
  name: string;
  rarity: string;
  tier: RarityTier;
  imageSmall: string;
  /** Juego y expansión (para el valor en polvo de su expansión). Los cambios antiguos no los traen. */
  gameId?: string;
  expansionId?: string;
}

export interface Trade {
  id: number;
  from: Profile;
  to: Profile;
  status: TradeStatus;
  /** Lo que da quien propone. */
  offer: TradeLine[];
  /** Lo que pide a quien recibe. */
  request: TradeLine[];
  /** Polvo que da quien propone (va con `offer`). Solo una de las dos cantidades es > 0. */
  offerDust?: number;
  /** Polvo que pide a quien recibe (va con `request`). */
  requestDust?: number;
  createdAt: number;
  resolvedAt: number | null;
}

interface TradeRow {
  id: number;
  from_user: string;
  to_user: string;
  status: TradeStatus;
  offer: LineRow[];
  request: LineRow[];
  offer_dust?: number | null;
  request_dust?: number | null;
  created_at: string;
  resolved_at: string | null;
  from_profile: Profile | null;
  to_profile: Profile | null;
}

interface LineRow {
  card_id: string;
  qty: number;
  name: string;
  rarity: string;
  tier: RarityTier;
  image_small: string;
  game_id?: string;
  expansion_id?: string;
}

/** Errores del servidor → mensajes en español. */
export function tradeErrorMessage(err: unknown): string {
  const e = err as { message?: string; hint?: string } | null;
  const text = `${e?.message ?? ''} ${e?.hint ?? ''}`;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión. Inténtalo al volver a tener red.';
  if (/daily_trade_limit|partner_trade_limit|golden_trade_limit|partner_golden_limit/i.test(text)) return e?.message ?? 'Límite de cambios de hoy alcanzado.';
  if (/insufficient_dust|Polvo insuficiente/i.test(text)) return 'No hay polvo suficiente para este cambio.';
  if (/bad_dust/i.test(text)) return e?.message ?? 'Cantidad de polvo no válida.';
  if (/stale|Ya no tiene/i.test(text)) return 'Alguno de los dos ya no tiene esas repetidas. Rechaza o propón otro.';
  if (/not_pending|ya no está pendiente|No se puede cancelar/i.test(text)) return 'Este intercambio ya no está pendiente.';
  if (/not_duplicates|repetidas/i.test(text)) return e?.message ?? 'Solo se pueden cambiar cartas repetidas.';
  if (/vacío|Demasiadas|Destinatario/i.test(text)) return e?.message ?? 'Intercambio no válido.';
  return 'No se pudo completar. Inténtalo otra vez.';
}

export function lineFrom(card: Card, tier: RarityTier, qty = 1): TradeLine {
  return { cardId: card.id, qty, name: card.name, rarity: card.rarity, tier, imageSmall: card.imageSmall };
}

/**
 * Intercambios de repetidas (supabase/migrations/*_trades.sql). Todo cambio pasa por
 * funciones atómicas del servidor; al aceptar se recarga la colección.
 */
@Injectable({ providedIn: 'root' })
export class TradeService {
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly auth = inject(AuthService);
  private readonly collection = inject(CollectionService);
  private readonly push = inject(PushService);

  private readonly _trades = signal<Trade[]>([]);
  readonly trades = this._trades.asReadonly();
  /** Propuestas que esperan tu respuesta (para el aviso en Social). */
  readonly incomingPending = computed(
    () => this._trades().filter((t) => t.status === 'pending' && t.to.id === this.auth.user()?.id).length,
  );

  /** Cambios aceptados hoy (tope `DAILY_TRADE_LIMIT`, también en el servidor). */
  readonly doneToday = computed(() => tradesDoneToday(this._trades(), this.auth.user()?.id));
  /** Doradas (híper) cambiadas hoy (tope `DAILY_GOLDEN_LIMIT`, también en el servidor). */
  readonly goldenToday = computed(() => goldenToday(this._trades(), this.auth.user()?.id));

  /** ¿El servidor ya tiene el polvo en los cambios (migración `*_trade_dust.sql`)? Se sabe al cargar. */
  private readonly _dustReady = signal(true);
  readonly dustReady = this._dustReady.asReadonly();

  async load(): Promise<Trade[]> {
    const db = await this.supabase.client();
    const query = (dust: boolean) =>
      db
        .from('trades')
        .select(
          'id, from_user, to_user, status, offer, request, ' +
            (dust ? 'offer_dust, request_dust, ' : '') +
            'created_at, resolved_at, ' +
            'from_profile:profiles!trades_from_user_fkey(id, username), to_profile:profiles!trades_to_user_fkey(id, username)',
        )
        .order('created_at', { ascending: false })
        .limit(100);
    let { data, error } = await query(this._dustReady());
    // Sin la migración del polvo, la columna no existe (42703): se carga como antes y no se ofrece polvo.
    if (error && this._dustReady() && /offer_dust|42703/.test(`${error.code} ${error.message}`)) {
      this._dustReady.set(false);
      ({ data, error } = await query(false));
    }
    if (error) throw error;
    const trades = (data as unknown as TradeRow[]).map(toTrade);
    this._trades.set(trades);
    return trades;
  }

  async propose(to: string, offer: readonly TradeLine[], request: readonly TradeLine[], dust: TradeDust = NO_DUST): Promise<void> {
    const args: Record<string, unknown> = { p_to: to, p_offer: offer.map(toRow), p_request: request.map(toRow) };
    // Solo se manda si hay polvo: así un cambio sin polvo funciona igual con el servidor antiguo.
    if (dust.offer > 0) args['p_offer_dust'] = Math.floor(dust.offer);
    if (dust.request > 0) args['p_request_dust'] = Math.floor(dust.request);
    const trade = await this.rpc<{ id: number }>('propose_trade', args);
    if (trade?.id) this.push.notifyTrade(trade.id);
    await this.load();
  }

  async respond(id: number, accept: boolean): Promise<void> {
    await this.rpc('respond_trade', { p_trade_id: id, p_accept: accept });
    this.push.notifyTrade(id);
    if (accept) await this.collection.refresh();
    await this.load();
  }

  async cancel(id: number): Promise<void> {
    await this.rpc('cancel_trade', { p_trade_id: id });
    await this.load();
  }

  private async rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await (await this.supabase.client()).rpc(fn, args);
    if (error) throw error;
    return data as T;
  }
}

/** Polvo de un cambio: lo que das (`offer`) o lo que pides (`request`); solo uno de los dos. */
export interface TradeDust {
  offer: number;
  request: number;
}
export const NO_DUST: TradeDust = { offer: 0, request: 0 };

function toRow(l: TradeLine): LineRow {
  return { card_id: l.cardId, qty: l.qty, name: l.name, rarity: l.rarity, tier: l.tier, image_small: l.imageSmall, game_id: l.gameId, expansion_id: l.expansionId };
}

function toLine(r: LineRow): TradeLine {
  const line: TradeLine = { cardId: r.card_id, qty: r.qty, name: r.name, rarity: r.rarity, tier: r.tier, imageSmall: r.image_small };
  if (r.game_id) line.gameId = r.game_id;
  if (r.expansion_id) line.expansionId = r.expansion_id;
  return line;
}

export function toTrade(r: TradeRow): Trade {
  return {
    id: r.id,
    from: r.from_profile ?? { id: r.from_user, username: '?' },
    to: r.to_profile ?? { id: r.to_user, username: '?' },
    status: r.status,
    offer: (r.offer ?? []).map(toLine),
    request: (r.request ?? []).map(toLine),
    offerDust: r.offer_dust ?? 0,
    requestDust: r.request_dust ?? 0,
    createdAt: Date.parse(r.created_at),
    resolvedAt: r.resolved_at ? Date.parse(r.resolved_at) : null,
  };
}
