import { Injectable, inject } from '@angular/core';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../../shared/services/toast.service';
import { TradeService } from './trade.service';

interface TradeRow {
  id: number;
  from_user: string;
  to_user: string;
  status: string;
}
interface DuelRow {
  id: number;
  challenger: string;
  opponent: string;
  status: string;
  expansion_name: string;
  challenger_score: number | null;
  opponent_score: number | null;
}
interface ListingRow {
  id: number;
  seller: string;
  buyer: string | null;
  status: string;
  price: number;
  card: { name?: string } | null;
}

/**
 * Avisos de Social estés donde estés (09-12-2026): te proponen un cambio, aceptan o rechazan el tuyo, te retan a un
 * duelo o termina uno tuyo, y alguien compra lo que vendes en el mercadillo. Escucha en tiempo real solo las filas que
 * son tuyas (filtro por tu id; las RLS se aplican igual) y enseña un aviso con botón que se va solo a los 6 s.
 * Lo que haces tú mismo no avisa (lo filtra quién es el otro de la fila).
 */
@Injectable({ providedIn: 'root' })
export class SocialAlertsService {
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly trades = inject(TradeService);
  private readonly names = new Map<string, string>();
  private started = false;

  async start(): Promise<void> {
    if (this.started || !this.supabase.enabled) return;
    const me = this.auth.user()?.id;
    if (!me) return;
    this.started = true;
    const db = await this.supabase.client();
    const on = (table: string, event: 'INSERT' | 'UPDATE', filter: string, cb: (row: never) => void) => ({ table, event, filter, cb });
    const subs = [
      on('trades', 'INSERT', `to_user=eq.${me}`, (t: TradeRow) => void this.tradeIn(t)),
      on('trades', 'UPDATE', `from_user=eq.${me}`, (t: TradeRow) => void this.tradeAnswered(t)),
      on('duels', 'INSERT', `opponent=eq.${me}`, (d: DuelRow) => void this.duelIn(d)),
      on('duels', 'UPDATE', `challenger=eq.${me}`, (d: DuelRow) => void this.duelDone(d)),
      on('market_listings', 'UPDATE', `seller=eq.${me}`, (l: ListingRow) => void this.sold(l)),
    ];
    let ch = db.channel(`alerts-${me}`);
    for (const s of subs) {
      ch = ch.on('postgres_changes' as never, { event: s.event, schema: 'public', table: s.table, filter: s.filter } as never, ((p: { new: never }) => s.cb(p.new)) as never);
    }
    ch.subscribe();
  }

  private async tradeIn(t: TradeRow): Promise<void> {
    if (t.status !== 'pending') return;
    void this.trades.load().catch(() => undefined);
    const who = await this.name(t.from_user);
    this.toast.show(`${who} te propone un cambio`, 'swap', undefined, { label: 'Ver', route: ['/social'], queryParams: { tab: 'cambios' } });
  }

  private async tradeAnswered(t: TradeRow): Promise<void> {
    if (t.status !== 'accepted' && t.status !== 'rejected') return;
    void this.trades.load().catch(() => undefined);
    const who = await this.name(t.to_user);
    this.toast.show(t.status === 'accepted' ? `${who} ha aceptado tu cambio` : `${who} ha rechazado tu cambio`, 'swap', undefined, {
      label: 'Ver',
      route: ['/social'],
      queryParams: { tab: 'cambios' },
    });
  }

  private async duelIn(d: DuelRow): Promise<void> {
    if (d.status !== 'pending') return;
    const who = await this.name(d.challenger);
    this.toast.show(`${who} te reta a un duelo en ${d.expansion_name}`, 'trophy', undefined, { label: 'Jugar', route: ['/social'], queryParams: { tab: 'duelos' } });
  }

  private async duelDone(d: DuelRow): Promise<void> {
    if (d.status !== 'done' && d.status !== 'declined') return;
    const who = await this.name(d.opponent);
    let text = `${who} ha rechazado tu duelo`;
    if (d.status === 'done') {
      const mine = d.challenger_score ?? 0;
      const theirs = d.opponent_score ?? 0;
      text = mine > theirs ? `¡Has ganado el duelo contra ${who}!` : mine < theirs ? `${who} te ha ganado el duelo` : `Empate en el duelo con ${who}`;
    }
    this.toast.show(text, 'trophy', undefined, { label: 'Ver', route: ['/social'], queryParams: { tab: 'duelos' } });
  }

  private async sold(l: ListingRow): Promise<void> {
    if (l.status !== 'sold') return;
    const who = l.buyer ? await this.name(l.buyer) : 'Alguien';
    const what = l.card?.name ?? 'tu carta';
    this.toast.show(`${who} ha comprado ${what} por ✦ ${l.price.toLocaleString('es-ES')}`, 'dust', undefined, {
      label: 'Ver',
      route: ['/social'],
      queryParams: { tab: 'mercadillo' },
    });
  }

  /** Nombre de usuario (se guarda: los amigos son pocos). */
  private async name(id: string): Promise<string> {
    const cached = this.names.get(id);
    if (cached) return cached;
    try {
      const { data } = await (await this.supabase.client()).from('profiles').select('username').eq('id', id).maybeSingle();
      const n = (data as { username?: string } | null)?.username ?? 'Un amigo';
      this.names.set(id, n);
      return n;
    } catch {
      return 'Un amigo';
    }
  }
}
