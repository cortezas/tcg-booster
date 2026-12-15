import { Injectable, Injector, inject, signal } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { CatalogService } from '../data/catalog.service';
import { PushService } from './push.service';
import { isMissingObject, knownMissing, markMissing } from './db-missing';
import { Wallet } from '../economy/dust';
import { Card, GameId, PulledCardRecord, RarityTier } from '../models';
import { Grade, Grading, clampGrade } from '../grading/grading';

/** Una tirada de un amigo (sus mejores cartas recientes). */
export interface FriendPull {
  gameId: GameId;
  expansionName: string;
  card: PulledCardRecord;
  openedAt: number;
}

/** Carta del binder ("mi top 9"). */
export interface BinderCard {
  gameId: GameId;
  expansionId: string;
  cardId: string;
}

export type ReactionKind = 'fire' | 'wow' | 'cry' | 'clap';
export const REACTIONS: readonly { id: ReactionKind; emoji: string; label: string }[] = [
  { id: 'fire', emoji: '🔥', label: 'Fuego' },
  { id: 'wow', emoji: '😱', label: 'Flipante' },
  { id: 'cry', emoji: '😭', label: 'Qué envidia' },
  { id: 'clap', emoji: '👏', label: 'Bravo' },
];

export interface ReactionSummary {
  counts: Partial<Record<ReactionKind, number>>;
  mine: ReadonlySet<ReactionKind>;
}

export interface MarketListing {
  id: number;
  seller: { id: string; username: string };
  cardId: string;
  gameId: GameId;
  expansionId: string;
  reverse: boolean;
  price: number;
  card: { name: string; rarity: string; tier: RarityTier; imageSmall: string; expansionName: string };
  status: 'open' | 'sold' | 'cancelled';
  createdAt: number;
  /** Funda tasada a la venta (nota y certificado los pone el servidor). */
  graded: { id: string; grade: Grade; cert: string } | null;
}

/** Una compra o venta mía en el mercadillo. */
export interface MarketHistoryEntry {
  listing: MarketListing;
  /** `sold`: la vendí yo; `bought`: la compré yo. */
  side: 'sold' | 'bought';
  /** Quien me la compró o a quien se la compré. */
  other: string;
  at: number;
}

/** Un 9 o un 10 revelado de alguien (muro). */
export interface GradedPostRow {
  id: string;
  user: { id: string; username: string };
  cardId: string;
  gameId: GameId;
  expansionId: string;
  grade: Grade;
  cert: string;
  revealedAt: number;
}

export interface Duel {
  id: number;
  challenger: { id: string; username: string };
  opponent: { id: string; username: string };
  gameId: GameId;
  expansionId: string;
  expansionName: string;
  status: 'pending' | 'done' | 'declined';
  challengerScore: number | null;
  opponentScore: number | null;
  challengerOpening: number | null;
  opponentOpening: number | null;
  createdAt: number;
}

export interface DailyEntry {
  openingId: number;
  gameId: GameId;
  expansionId: string;
  user: { id: string; username: string };
  cards: PulledCardRecord[];
  openedAt: number;
}

const LOCAL_CLAIMS = 'tb-challenge-claims';
const LOCAL_BINDER = 'tb-binder';

/**
 * Extras sociales (migración *_social_plus.sql): retos reclamados, reacciones, binder, mercadillo, duelos y ranking
 * del sobre del día. Sin Supabase (modo local/demo), retos y binder se guardan en el dispositivo y lo demás no existe.
 */
@Injectable({ providedIn: 'root' })
export class SocialExtrasService {
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly injector = inject(Injector);
  readonly enabled = this.supabase.enabled;

  // ── Retos ──
  /** Retos reclamados por mí: "semana/id". */
  readonly claims = signal<ReadonlySet<string>>(new Set());
  /** Puntos de retos de cada usuario (para el ranking). */
  async loadClaims(): Promise<void> {
    if (!this.enabled) {
      this.claims.set(new Set(readLocal<string[]>(LOCAL_CLAIMS, [])));
      return;
    }
    const db = await this.db();
    const uid = await this.uid();
    const { data, error } = await db.from('challenge_claims').select('week, challenge_id').eq('user_id', uid);
    if (error) throw error;
    this.claims.set(new Set((data as { week: string; challenge_id: string }[]).map((r) => `${r.week}/${r.challenge_id}`)));
  }

  async claim(week: string, challengeId: string, points: number): Promise<void> {
    const key = `${week}/${challengeId}`;
    if (!this.enabled) {
      const next = new Set(this.claims()).add(key);
      writeLocal(LOCAL_CLAIMS, [...next]);
      this.claims.set(next);
      return;
    }
    const { error } = await (await this.db()).from('challenge_claims').insert({ week, challenge_id: challengeId, points });
    if (error && error.code !== '23505') throw error;
    this.pointsCache = null;
    this.claims.set(new Set(this.claims()).add(key));
  }

  /** Puntos de retos por usuario (todos). En local, solo los tuyos con id 'local'. */
  async challengePoints(): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    if (!this.enabled) {
      out.set('local', readLocal<string[]>(LOCAL_CLAIMS, []).length * 100);
      return out;
    }
    // 60 s de caché (ranking de Social, ficha del amigo y Estadísticas la piden a la vez); reclamar un reto la borra.
    if (this.pointsCache && Date.now() - this.pointsCache.at < 60_000) return this.pointsCache.value;
    const value = this.loadChallengePoints();
    this.pointsCache = { at: Date.now(), value };
    value.catch(() => (this.pointsCache = null));
    return value;
  }

  private pointsCache: { at: number; value: Promise<Map<string, number>> } | null = null;

  /** Paginada: PostgREST da como mucho 1000 filas y con unas semanas de retos de todos se pasaba. */
  private async loadChallengePoints(): Promise<Map<string, number>> {
    const db = await this.db();
    const out = new Map<string, number>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from('challenge_claims').select('user_id, points').order('user_id').order('week').order('challenge_id').range(from, from + 999);
      if (error) throw error;
      for (const r of data as { user_id: string; points: number }[]) out.set(r.user_id, (out.get(r.user_id) ?? 0) + r.points);
      if (data.length < 1000) break;
    }
    return out;
  }

  // ── Reacciones ──
  async reactions(openingIds: readonly number[]): Promise<Map<number, ReactionSummary>> {
    const out = new Map<number, ReactionSummary>();
    if (!this.enabled || !openingIds.length) return out;
    const uid = await this.uid();
    const { data, error } = await (await this.db())
      .from('reactions')
      .select('opening_id, user_id, emoji')
      .in('opening_id', openingIds as number[]);
    if (error) throw error;
    for (const r of data as { opening_id: number; user_id: string; emoji: ReactionKind }[]) {
      const s = out.get(r.opening_id) ?? { counts: {}, mine: new Set<ReactionKind>() };
      s.counts[r.emoji] = (s.counts[r.emoji] ?? 0) + 1;
      if (r.user_id === uid) (s.mine as Set<ReactionKind>).add(r.emoji);
      out.set(r.opening_id, s);
    }
    return out;
  }

  async react(openingId: number, emoji: ReactionKind, on: boolean): Promise<void> {
    const db = await this.db();
    if (on) {
      const { error } = await db.from('reactions').insert({ opening_id: openingId, emoji });
      if (error && error.code !== '23505') throw error;
    } else {
      const { error } = await db.from('reactions').delete().eq('opening_id', openingId).eq('emoji', emoji).eq('user_id', await this.uid());
      if (error) throw error;
    }
  }

  // ── Binder ──
  readonly binder = signal<BinderCard[]>([]);

  async loadBinder(): Promise<void> {
    if (!this.enabled) {
      this.binder.set(readLocal<BinderCard[]>(LOCAL_BINDER, []));
      return;
    }
    const { data, error } = await (await this.db()).from('profiles').select('binder').eq('id', await this.uid()).single();
    if (error) throw error;
    this.binder.set(((data as { binder: BinderCard[] | null }).binder ?? []).slice(0, 9));
  }

  async binderOf(userId: string): Promise<BinderCard[]> {
    const { data, error } = await (await this.db()).from('profiles').select('binder').eq('id', userId).single();
    if (error) throw error;
    return ((data as { binder: BinderCard[] | null }).binder ?? []).slice(0, 9);
  }

  /**
   * Sus mejores tiradas recientes (perfil del amigo, fase 13.3): de `pulled_cards` (una fila por carta sacada), las de
   * más puntuación de los últimos 30 días; si no abrió nada en ese tiempo, las mejores de siempre.
   */
  async recentPullsOf(userId: string, limit = 6): Promise<FriendPull[]> {
    const db = await this.db();
    const query = (since: string | null) => {
      let q = db.from('pulled_cards').select('game_id, expansion_name, card, opened_at').eq('user_id', userId);
      if (since) q = q.gte('opened_at', since);
      return q.order('score', { ascending: false }).order('opened_at', { ascending: false }).limit(limit);
    };
    type Row = { game_id: GameId; expansion_name: string; card: PulledCardRecord; opened_at: string };
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    let { data, error } = await query(since);
    if (error) throw error;
    if (!data?.length) ({ data, error } = await query(null));
    if (error) throw error;
    return ((data ?? []) as Row[]).map((r) => ({
      gameId: r.game_id,
      expansionName: r.expansion_name,
      card: r.card,
      openedAt: new Date(r.opened_at).getTime(),
    }));
  }

  async setBinder(list: readonly BinderCard[]): Promise<void> {
    const next = list.slice(0, 9);
    const before = this.binder();
    this.binder.set(next);
    try {
      if (!this.enabled) {
        writeLocal(LOCAL_BINDER, next);
        return;
      }
      const { error } = await (await this.db()).from('profiles').update({ binder: next }).eq('id', await this.uid());
      if (error) throw error;
    } catch (err) {
      this.binder.set(before);
      throw err;
    }
  }

  // ── Títulos del pase de temporada ──
  /** Título de cada usuario que tenga uno puesto (si la columna aún no existe, vacío). */
  async titles(): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    if (!this.enabled) return out;
    const { data, error } = await (await this.db()).from('profiles').select('id, title').not('title', 'is', null);
    if (error) return out;
    for (const r of data as { id: string; title: string }[]) out.set(r.id, r.title);
    return out;
  }

  // ── Mercadillo ──
  async listings(): Promise<MarketListing[]> {
    const { data, error } = await (await this.db())
      .from('market_listings')
      .select('*, profiles!market_listings_seller_fkey(id, username)')
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) throw error;
    return this.withRealCards((data as Record<string, unknown>[]).map(toListing));
  }

  /**
   * Nombre, rareza, nivel e imagen de cada anuncio salen del catálogo por `cardId`, no de lo que guardó el vendedor
   * (`list_card` acepta su `p_card`: se podía anunciar una común como híper). Si la expansión no carga, se deja tal cual.
   */
  private async withRealCards(list: MarketListing[]): Promise<MarketListing[]> {
    const catalog = this.injector.get(CatalogService);
    const byExp = new Map<string, Promise<Map<string, Card> | null>>();
    const load = (g: GameId, e: string) => {
      const key = `${g}/${e}`;
      if (!byExp.has(key)) byExp.set(key, catalog.cards(g, e).then((cs) => new Map(cs.map((c) => [c.id, c])), () => null));
      return byExp.get(key)!;
    };
    return Promise.all(
      list.map(async (l) => {
        const card = (await load(l.gameId, l.expansionId))?.get(l.cardId);
        if (!card) return l;
        const tier = catalog.adapter(l.gameId).rarityTier(card.rarity);
        return { ...l, card: { ...l.card, name: card.name, rarity: card.rarity, tier, imageSmall: card.imageSmall } };
      }),
    );
  }

  async listCard(
    cardId: string,
    price: number,
    card: MarketListing['card'],
  ): Promise<void> {
    const { error } = await (await this.db()).rpc('list_card', { p_card_id: cardId, p_price: price, p_card: card });
    if (error) throw error;
  }

  /** Pone a la venta una funda revelada (migración `*_grading_social.sql`). */
  async listGraded(gradingId: string, price: number, card: MarketListing['card']): Promise<void> {
    const { error } = await (await this.db()).rpc('list_graded', { p_id: Number(gradingId), p_price: price, p_card: card });
    if (error) {
      if (isMissingObject(error)) markMissing('list_graded');
      throw error;
    }
  }

  /** ¿Se pueden vender fundas? (false si falta la migración). */
  canListGraded(): boolean {
    return this.enabled && !knownMissing('list_graded');
  }

  // ── Tasación: vitrina de un usuario y 9-10 del muro ──
  async gradedShowcase(userId: string): Promise<Grading[]> {
    if (!this.enabled || knownMissing('graded_showcase')) return [];
    const { data, error } = await (await this.db()).rpc('graded_showcase', { p_user: userId });
    if (error) {
      if (isMissingObject(error)) markMissing('graded_showcase');
      return [];
    }
    return ((data ?? []) as Record<string, unknown>[]).map(toShowcaseGrading);
  }

  async gradedFeed(limit = 20): Promise<GradedPostRow[]> {
    if (!this.enabled || knownMissing('graded_feed')) return [];
    const { data, error } = await (await this.db()).rpc('graded_feed', { p_limit: limit });
    if (error) {
      if (isMissingObject(error)) markMissing('graded_feed');
      return [];
    }
    return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r['id']),
      user: r['user'] as { id: string; username: string },
      cardId: r['card_id'] as string,
      gameId: r['game_id'] as GameId,
      expansionId: r['expansion_id'] as string,
      grade: clampGrade(Number(r['grade'])),
      cert: String(r['cert']),
      revealedAt: Date.parse(r['revealed_at'] as string),
    }));
  }

  async buy(id: number): Promise<Wallet> {
    const { data, error } = await (await this.db()).rpc('buy_listing', { p_id: id });
    if (error) throw error;
    this.notify({ kind: 'market', listingId: id });
    const w = data as { dust: number; crafted: number; dusted: number };
    return { dust: w.dust, crafted: w.crafted, dusted: w.dusted };
  }

  async cancelListing(id: number): Promise<void> {
    const { error } = await (await this.db()).rpc('cancel_listing', { p_id: id });
    if (error) throw error;
  }

  /** Quién se llevó un anuncio que ya no está abierto («Llegas tarde»). */
  async listingBuyer(id: number): Promise<string | null> {
    const { data, error } = await (await this.db())
      .from('market_listings')
      .select('buyer, profiles!market_listings_buyer_fkey(username)')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return null;
    const p = (data as Record<string, unknown>)['profiles'] as { username: string } | { username: string }[] | null;
    return (Array.isArray(p) ? p[0]?.username : p?.username) ?? null;
  }

  /** Historial del mercadillo: lo que he vendido y comprado (lo más reciente primero, máx. 200). */
  async marketHistory(): Promise<MarketHistoryEntry[]> {
    const uid = await this.uid();
    const { data, error } = await (await this.db())
      .from('market_listings')
      .select('*, s:profiles!market_listings_seller_fkey(username), b:profiles!market_listings_buyer_fkey(username)')
      .eq('status', 'sold')
      .or(`seller.eq.${uid},buyer.eq.${uid}`)
      .order('resolved_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = data as Record<string, unknown>[];
    const real = await this.withRealCards(rows.map(toListing));
    return rows.map((r, i) => historyEntry(r, real[i], uid));
  }

  /** Mis ventas de este mes (nº y polvo cobrado). */
  async soldThisMonth(): Promise<{ count: number; dust: number }> {
    const uid = await this.uid();
    const d = new Date();
    const since = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
    const { data, error } = await (await this.db())
      .from('market_listings')
      .select('price')
      .eq('seller', uid)
      .eq('status', 'sold')
      .gte('resolved_at', since);
    if (error) throw error;
    const rows = (data ?? []) as { price: number }[];
    return { count: rows.length, dust: rows.reduce((n, r) => n + r.price, 0) };
  }

  /**
   * Cambia el precio de mi anuncio. Si la función aún no está en el servidor (migración `*_market_price.sql`), lo
   * retira y lo vuelve a poner con el precio nuevo.
   */
  async updateListingPrice(l: MarketListing, price: number): Promise<void> {
    if (!knownMissing('update_listing_price')) {
      const { error } = await (await this.db()).rpc('update_listing_price', { p_id: l.id, p_price: price });
      if (!error) return;
      if (!isMissingObject(error)) throw error;
      markMissing('update_listing_price');
    }
    await this.cancelListing(l.id);
    await this.listCard(l.cardId, price, l.card);
  }

  // ── Duelos ──
  async duels(): Promise<Duel[]> {
    const { data, error } = await (await this.db())
      .from('duels')
      .select('*, c:profiles!duels_challenger_fkey(id, username), o:profiles!duels_opponent_fkey(id, username)')
      .order('created_at', { ascending: false })
      .limit(60);
    if (error) throw error;
    return (data as Record<string, unknown>[]).map(toDuel);
  }

  /**
   * Duelo cara a cara (fase 8): el duelo y, si el rival ya abrió su sobre, sus cartas. Si aún no lo ha abierto, `rival`
   * va sin cartas y la apertura es la normal (el resultado sale cuando abra el suyo).
   */
  async duelFaceOff(
    duelId: number,
  ): Promise<{ duel: Duel; rival: { id: string; username: string }; rivalCards: PulledCardRecord[] | null } | null> {
    if (!this.enabled) return null;
    const duel = (await this.duels()).find((d) => d.id === duelId);
    if (!duel) return null;
    const me = await this.uid();
    const iAmChallenger = duel.challenger.id === me;
    const rival = iAmChallenger ? duel.opponent : duel.challenger;
    const openingId = iAmChallenger ? duel.opponentOpening : duel.challengerOpening;
    if (!openingId) return { duel, rival, rivalCards: null };
    const { data, error } = await (await this.db()).from('pack_openings').select('cards').eq('id', openingId).maybeSingle();
    if (error) throw error;
    return { duel, rival, rivalCards: ((data as { cards?: PulledCardRecord[] } | null)?.cards ?? null) };
  }

  /** Cartas de los sobres de varios duelos (para las tarjetas VS), en una sola consulta. */
  async duelOpenings(ids: readonly number[]): Promise<Map<number, PulledCardRecord[]>> {
    if (!this.enabled || !ids.length) return new Map();
    const { data, error } = await (await this.db()).from('pack_openings').select('id, cards').in('id', [...ids]);
    if (error) throw error;
    return new Map((data as { id: number; cards: PulledCardRecord[] }[]).map((r) => [r.id, r.cards ?? []]));
  }

  async createDuel(opponent: string, gameId: GameId, expansionId: string, expansionName: string): Promise<Duel> {
    const { data, error } = await (await this.db()).rpc('create_duel', {
      p_opponent: opponent,
      p_game_id: gameId,
      p_expansion_id: expansionId,
      p_expansion_name: expansionName,
    });
    if (error) throw error;
    const duel = toDuel(data as Record<string, unknown>);
    this.notify({ kind: 'duel', duelId: duel.id });
    return duel;
  }

  async submitDuel(duelId: number, openingId: number): Promise<void> {
    const { error } = await (await this.db()).rpc('submit_duel', { p_duel: duelId, p_opening: openingId });
    if (error) throw error;
    this.notify({ kind: 'duel', duelId });
  }

  async declineDuel(duelId: number): Promise<void> {
    const { error } = await (await this.db()).rpc('decline_duel', { p_duel: duelId });
    if (error) throw error;
  }

  // ── Sobre del día ──
  async daily(day: string): Promise<DailyEntry[]> {
    const { data, error } = await (await this.db())
      .from('pack_openings')
      .select('id, game_id, expansion_id, opened_at, cards, profiles!pack_openings_user_id_fkey(id, username)')
      .eq('daily_day', day)
      .limit(500);
    if (error) throw error;
    return (data as Record<string, unknown>[]).map((r) => {
      const p = r['profiles'] as { id: string; username: string } | { id: string; username: string }[];
      return {
        openingId: r['id'] as number,
        gameId: r['game_id'] as GameId,
        expansionId: r['expansion_id'] as string,
        user: Array.isArray(p) ? p[0] : p,
        cards: r['cards'] as PulledCardRecord[],
        openedAt: Date.parse(r['opened_at'] as string),
      };
    });
  }

  /** Avisos push (se carga al usarlo: necesita el service worker). */
  private notify(body: Parameters<PushService['notify']>[0]): void {
    try {
      this.injector.get(PushService).notify(body);
    } catch {
      /* sin service worker (tests, navegador sin soporte): sin aviso */
    }
  }

  async uid(): Promise<string> {
    const id = await this.supabase.userId();
    if (!id) throw new Error('Sin sesión');
    return id;
  }

  private db(): Promise<SupabaseClient> {
    return this.supabase.client();
  }
}

/** Mensaje legible de un error de mercadillo/duelos (pistas `hint` de las funciones SQL). */
export function extrasErrorMessage(err: unknown): string {
  const hint = (err as { hint?: string } | null)?.hint;
  switch (hint) {
    case 'insufficient_dust':
      return 'No tienes polvo suficiente.';
    case 'not_open':
      return 'Esa carta ya no está a la venta.';
    case 'own_listing':
      return 'Es tu propia carta.';
    case 'not_duplicate':
      return 'Solo puedes vender repetidas (te quedas siempre con una).';
    case 'bad_opening':
      return 'Ese sobre no vale para el duelo.';
    case 'already':
      return 'Ya has abierto tu sobre de este duelo.';
    case 'not_pending':
      return 'Ese duelo ya no está pendiente.';
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión.';
  return 'No se pudo completar. Inténtalo otra vez.';
}

function toListing(r: Record<string, unknown>): MarketListing {
  const p = r['profiles'] as { id: string; username: string } | { id: string; username: string }[] | null;
  return {
    id: r['id'] as number,
    seller: (Array.isArray(p) ? p[0] : p) ?? { id: r['seller'] as string, username: '?' },
    cardId: r['card_id'] as string,
    gameId: r['game_id'] as GameId,
    expansionId: r['expansion_id'] as string,
    reverse: !!r['reverse'],
    price: r['price'] as number,
    card: r['card'] as MarketListing['card'],
    status: r['status'] as MarketListing['status'],
    createdAt: Date.parse(r['created_at'] as string),
    graded: r['graded_id'] != null
      ? {
          id: String(r['graded_id']),
          grade: clampGrade(Number((r['card'] as { grade?: number } | null)?.grade ?? 1)),
          cert: String((r['card'] as { cert?: string } | null)?.cert ?? ''),
        }
      : null,
  };
}

/** Fila de `market_listings` (con `s`/`b` = perfiles de vendedor y comprador) → entrada del historial. */
export function historyEntry(r: Record<string, unknown>, listing: MarketListing, uid: string): MarketHistoryEntry {
  const name = (k: string) => {
    const p = r[k] as { username?: string } | { username?: string }[] | null;
    return (Array.isArray(p) ? p[0]?.username : p?.username) ?? '?';
  };
  const sold = r['seller'] === uid;
  const at = Date.parse(String(r['resolved_at'] ?? r['created_at']));
  return { listing, side: sold ? 'sold' : 'bought', other: sold ? name('b') : name('s'), at };
}

function toShowcaseGrading(r: Record<string, unknown>): Grading {
  const t = (k: string) => (r[k] ? Date.parse(r[k] as string) : 0);
  return {
    id: String(r['id']),
    cardId: r['card_id'] as string,
    gameId: r['game_id'] as string,
    expansionId: r['expansion_id'] as string,
    cert: String(r['cert']),
    express: !!r['express'],
    price: 0,
    createdAt: t('created_at'),
    readyAt: t('ready_at'),
    revealedAt: t('revealed_at'),
    grade: clampGrade(Number(r['grade'])),
    subgrades: r['subgrades'] as Grading['subgrades'],
  };
}

function toDuel(r: Record<string, unknown>): Duel {
  const one = (v: unknown, id: unknown) => {
    const p = (Array.isArray(v) ? v[0] : v) as { id: string; username: string } | null | undefined;
    return p ?? { id: id as string, username: '?' };
  };
  return {
    id: r['id'] as number,
    challenger: one(r['c'], r['challenger']),
    opponent: one(r['o'], r['opponent']),
    gameId: r['game_id'] as GameId,
    expansionId: r['expansion_id'] as string,
    expansionName: r['expansion_name'] as string,
    status: r['status'] as Duel['status'],
    challengerScore: (r['challenger_score'] as number | null) ?? null,
    opponentScore: (r['opponent_score'] as number | null) ?? null,
    challengerOpening: (r['challenger_opening'] as number | null) ?? null,
    opponentOpening: (r['opponent_opening'] as number | null) ?? null,
    createdAt: Date.parse(r['created_at'] as string),
  };
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* sin almacenamiento */
  }
}
