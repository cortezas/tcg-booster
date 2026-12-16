import { isMissingObject, knownMissing, markMissing } from './db-missing';
import { Injectable, inject } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { CollectionEntry, GameId, PulledCardRecord, RarityTier } from '../models';
import { pullScore } from '../pack/pack-opener';

export interface Profile {
  id: string;
  username: string;
}

export interface LeaderboardRow extends Profile {
  uniqueCards: number;
  totalCards: number;
  packs: number;
  lastOpenedAt: number | null;
}

export interface BestPull {
  userId: string;
  gameId: GameId;
  card: PulledCardRecord;
  expansionName: string;
  openedAt: number;
}

export interface ExpansionCount {
  userId: string;
  gameId: GameId;
  expansionId: string;
  uniqueCards: number;
}

/** Entrada del muro: la mejor carta de un sobre de alguien. */
export interface ActivityItem {
  id: number;
  user: Profile;
  gameId: GameId;
  expansionId: string;
  expansionName: string;
  openedAt: number;
  card: PulledCardRecord;
  /** Otras cartas buenas del mismo sobre (holo o mejor). */
  extraHits: number;
}

/** Carta fundida (dorada) de alguien, sin los datos de la carta. */
export interface GoldenRow {
  user: Profile;
  cardId: string;
  gameId: GameId;
  expansionId: string;
  createdAt: number;
  /** Estrellas (1-3; sin la migración de estrellas, 1). */
  stars: number;
}

/** Desde qué carta sale en el muro: ilustración o mejor (usuario, 02-12-2026: las ultra rosas saturaban el muro). */
// Función (no constante): calculada al cargar el módulo podía quedar en NaN por el orden de los imports.
export const activityMinScore = (): number => pullScore({ tier: 'illustration', reverse: false });

/** PostgREST devuelve como mucho 1000 filas por petición: se pagina. */
const PAGE = 1000;

/**
 * Datos sociales desde Supabase. Las políticas RLS dejan a cualquier usuario con sesión
 * leer perfiles, colecciones y sobres de los demás; los agregados los calculan funciones
 * SQL (supabase/migrations/*_social.sql) para no descargar colecciones enteras.
 */
@Injectable({ providedIn: 'root' })
export class SocialService {
  private readonly supabase = inject(SupabaseClientProvider);

  /** Solo hay social con Supabase (en local no hay amigos). */
  readonly enabled = this.supabase.enabled;

  /**
   * Caché corta (60 s) de los agregados pesados (0,7-1,7 s cada uno en producción): ir y volver entre Social, una
   * ficha de amigo y Estadísticas ya no los repite, y dos pantallas a la vez comparten la misma petición. Un error no
   * se guarda.
   */
  private readonly cache = new Map<string, { at: number; value: Promise<unknown> }>();
  private cached<T>(key: string, load: () => Promise<T>, ttlMs = 60_000): Promise<T> {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
    const value = load();
    this.cache.set(key, { at: Date.now(), value });
    value.catch(() => this.cache.get(key)?.value === value && this.cache.delete(key));
    return value;
  }

  /** Olvida la colección cacheada de alguien (p. ej. el tiempo real avisa de que ha abierto un sobre). */
  forgetCollection(userId: string): void {
    for (const key of [...this.cache.keys()]) if (key.startsWith(`col:${userId}:`)) this.cache.delete(key);
  }

  leaderboard(): Promise<LeaderboardRow[]> {
    return this.cached('leaderboard', () => this.loadLeaderboard());
  }

  bestPulls(): Promise<BestPull[]> {
    return this.cached('bestPulls', () => this.loadBestPulls());
  }

  expansionCounts(): Promise<ExpansionCount[]> {
    return this.cached('expansionCounts', () => this.loadExpansionCounts());
  }

  tierCounts(): Promise<Map<string, Partial<Record<RarityTier, number>>>> {
    return this.cached('tierCounts', () => this.loadTierCounts());
  }

  /**
   * Agregado de Social calculado en el servidor como mucho una vez por minuto PARA TODOS (`social_snapshot`): antes
   * cada amigo en Social lo recalculaba (hasta 2,4 s de CPU) y la base de datos se saturaba (06-12-2026).
   */
  private async snapshot(key: string, fallbackRpc: string): Promise<Record<string, unknown>[]> {
    const db = await this.db();
    // Sin la migración `*_social_snapshots.sql` aplicada se vuelve a las funciones de siempre.
    if (!knownMissing('social_snapshot')) {
      const { data, error } = await db.rpc('social_snapshot', { p_key: key });
      if (!error) return (data ?? []) as Record<string, unknown>[];
      if (!isMissingObject(error)) throw error;
      markMissing('social_snapshot');
    }
    const { data, error } = await db.rpc(fallbackRpc);
    if (error) throw error;
    return (data ?? []) as Record<string, unknown>[];
  }

  private async loadLeaderboard(): Promise<LeaderboardRow[]> {
    const data = await this.snapshot('leaderboard', 'social_leaderboard');
    return data.map((r) => ({
      id: r['user_id'] as string,
      username: r['username'] as string,
      uniqueCards: Number(r['unique_cards']),
      totalCards: Number(r['total_cards']),
      packs: Number(r['packs']),
      lastOpenedAt: r['last_opened_at'] ? Date.parse(r['last_opened_at'] as string) : null,
    }));
  }

  private async loadBestPulls(): Promise<BestPull[]> {
    const data = await this.snapshot('best_pulls', 'social_best_pulls');
    return data.map((r) => ({
      userId: r['user_id'] as string,
      gameId: r['game_id'] as GameId,
      card: r['card'] as PulledCardRecord,
      expansionName: r['expansion_name'] as string,
      openedAt: Date.parse(r['opened_at'] as string),
    }));
  }

  /** Hasta 12 mejores cartas (por rareza) de cada usuario en un juego, con su expansión (para el precio). */
  topPulls(gameId: GameId): Promise<{ userId: string; expansionId: string; card: PulledCardRecord }[]> {
    return this.cached(`topPulls:${gameId}`, () => this.loadTopPulls(gameId));
  }

  private async loadTopPulls(gameId: GameId): Promise<{ userId: string; expansionId: string; card: PulledCardRecord }[]> {
    const { data, error } = await (await this.db()).rpc('social_top_pulls', { p_game: gameId, p_limit: 12 });
    if (error) throw error;
    return (data as Record<string, unknown>[]).map((r) => ({
      userId: r['user_id'] as string,
      expansionId: r['expansion_id'] as string,
      card: r['card'] as PulledCardRecord,
    }));
  }

  private async loadExpansionCounts(): Promise<ExpansionCount[]> {
    const data = await this.snapshot('expansion_counts', 'social_expansion_counts');
    return data.map((r) => ({
      userId: r['user_id'] as string,
      gameId: r['game_id'] as GameId,
      expansionId: r['expansion_id'] as string,
      uniqueCards: Number(r['unique_cards']),
    }));
  }

  /** Cartas distintas sacadas de sobres por usuario y rareza (desde rara), para los puntos. */
  private async loadTierCounts(): Promise<Map<string, Partial<Record<RarityTier, number>>>> {
    const data = await this.snapshot('tier_counts', 'social_tier_counts');
    const out = new Map<string, Partial<Record<RarityTier, number>>>();
    for (const r of data) {
      const user = r['user_id'] as string;
      const row = out.get(user) ?? {};
      row[r['tier'] as RarityTier] = Number(r['cards']);
      out.set(user, row);
    }
    return out;
  }

  /** Perfil por nombre (5 min de caché: los nombres no cambian; ir y volver a la ficha de un amigo no lo repite). */
  profileByUsername(username: string): Promise<Profile | null> {
    return this.cached(
      `profile:${username}`,
      async () => {
        const { data, error } = await (await this.db()).from('profiles').select('id, username').eq('username', username).maybeSingle();
        if (error) throw error;
        return (data as Profile | null) ?? null;
      },
      300_000,
    );
  }

  /**
   * Colección de otro usuario (opcionalmente de una sola expansión). 60 s de caché. Las páginas de 1000 filas se
   * piden a la vez (la primera trae el total): con 5000 cartas eran 5 peticiones en fila.
   */
  collectionOf(userId: string, expansionId?: string): Promise<CollectionEntry[]> {
    return this.cached(`col:${userId}:${expansionId ?? ''}`, () => this.loadCollectionOf(userId, expansionId));
  }

  private async loadCollectionOf(userId: string, expansionId?: string): Promise<CollectionEntry[]> {
    const db = await this.db();
    const page = (from: number, count = false) => {
      let q = db
        .from('collections')
        .select('card_id, game_id, expansion_id, count, reverse_count, first_obtained_at', count ? { count: 'exact' } : undefined)
        .eq('user_id', userId)
        .order('card_id')
        .range(from, from + PAGE - 1);
      if (expansionId) q = q.eq('expansion_id', expansionId);
      return q;
    };
    const first = await page(0, true);
    if (first.error) throw first.error;
    const rows: Record<string, unknown>[] = [...(first.data as Record<string, unknown>[])];
    const total = first.count ?? rows.length;
    if (rows.length >= PAGE && total > PAGE) {
      const rest = await Promise.all(Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) => page((i + 1) * PAGE)));
      for (const r of rest) {
        if (r.error) throw r.error;
        rows.push(...(r.data as Record<string, unknown>[]));
      }
    }
    return rows.map((r) => ({
      cardId: r['card_id'] as string,
      gameId: r['game_id'] as GameId,
      expansionId: r['expansion_id'] as string,
      count: r['count'] as number,
      reverseCount: (r['reverse_count'] as number | undefined) ?? 0,
      firstObtainedAt: Date.parse(r['first_obtained_at'] as string),
    }));
  }

  /**
   * Quién tiene REPETIDA una carta (para «la tienen nora y teo» en la ficha de una que te falta). Sin migración: RLS
   * ya deja leer las colecciones de los demás. Máx. 6, los que más copias tienen primero.
   */
  async holdersOf(cardId: string, exceptUserId: string | null): Promise<(Profile & { copies: number })[]> {
    const db = await this.db();
    let q = db.from('collections').select('user_id, count').eq('card_id', cardId).gt('count', 1).order('count', { ascending: false }).limit(7);
    if (exceptUserId) q = q.neq('user_id', exceptUserId);
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data as { user_id: string; count: number }[]).slice(0, 6);
    if (!rows.length) return [];
    const { data: people, error: e2 } = await db.from('profiles').select('id, username').in('id', rows.map((r) => r.user_id));
    if (e2) throw e2;
    const names = new Map((people as Profile[]).map((p) => [p.id, p.username]));
    return rows.filter((r) => names.has(r.user_id)).map((r) => ({ id: r.user_id, username: names.get(r.user_id)!, copies: r.count }));
  }

  /** Filas del muro ya descargadas (de la más nueva a la más vieja). */
  private wall: ActivityRow[] = [];

  /**
   * Últimos sobres de todos con alguna carta buena (holo o mejor), del más reciente al más antiguo. Guarda lo descargado
   * y al refrescar (tiempo real: cada sobre que abre alguien) solo pide los nuevos (`id` mayor que el último): antes se
   * bajaban los 120 últimos sobres enteros (~400 KB) cada vez y agotaba el tráfico del plan de Supabase (16-12-2026).
   */
  async activity(limit = 40): Promise<ActivityItem[]> {
    const last = this.wall.reduce((max, r) => Math.max(max, r.id), 0);
    let query = (await this.db())
      .from('pack_openings')
      .select('id, game_id, expansion_id, expansion_name, opened_at, cards, profiles!pack_openings_user_id_fkey(id, username)')
      .order('opened_at', { ascending: false })
      .limit(limit * 3);
    if (last) query = query.gt('id', last);
    const { data, error } = await query;
    if (error) throw error;
    const fresh = data as unknown as ActivityRow[];
    this.wall = [...fresh, ...this.wall]
      .sort((a, b) => Date.parse(b.opened_at) - Date.parse(a.opened_at))
      .slice(0, limit * 3);
    return toActivity(this.wall).slice(0, limit);
  }

  /**
   * Cartas distintas conseguidas desde una fecha por cada usuario (ranking de la semana y de la temporada).
   * Una petición `count` por usuario (sin descargar filas): somos pocos amigos.
   */
  newCardsSince(userIds: readonly string[], since: number): Promise<Map<string, number>> {
    // 60 s de caché: cambiar de pestaña (Muro ↔ Ranking) ya no repite una petición por usuario.
    return this.cached(`new:${since}:${userIds.join(',')}`, () => this.loadNewCardsSince(userIds, since));
  }

  private async loadNewCardsSince(userIds: readonly string[], since: number): Promise<Map<string, number>> {
    const db = await this.db();
    const iso = new Date(since).toISOString();
    const counts = await Promise.all(
      userIds.map(async (id) => {
        const { count, error } = await db
          .from('collections')
          .select('card_id', { count: 'exact', head: true })
          .eq('user_id', id)
          .gte('first_obtained_at', iso);
        if (error) throw error;
        return [id, count ?? 0] as const;
      }),
    );
    return new Map(counts);
  }

  /** Últimas cartas fundidas de todos (tabla `golden_cards`; si aún no existe, lista vacía). */
  async recentGolden(limit = 20): Promise<GoldenRow[]> {
    const db = await this.db();
    const read = (cols: string) =>
      db.from('golden_cards').select(`${cols}, profiles(id, username)`).order('created_at', { ascending: false }).limit(limit);
    if (knownMissing('golden_cards')) return [];
    // Sin la migración de estrellas la columna no existe: se lee sin ella (y no se vuelve a probar).
    const base = 'card_id, game_id, expansion_id, created_at';
    let { data, error } = await read(knownMissing('golden_cards.stars') ? base : `${base}, stars`);
    if (error && isMissingObject(error)) markMissing('golden_cards');
    else if (error && !knownMissing('golden_cards.stars')) {
      markMissing('golden_cards.stars');
      ({ data, error } = await read(base));
    }
    if (error || !data) return [];
    return (data as unknown as Record<string, unknown>[]).flatMap((r) => {
      const p = r['profiles'] as Profile | Profile[] | null;
      const user = Array.isArray(p) ? p[0] : p;
      if (!user) return [];
      return [
        {
          user,
          cardId: r['card_id'] as string,
          gameId: r['game_id'] as GameId,
          expansionId: r['expansion_id'] as string,
          createdAt: Date.parse(r['created_at'] as string),
          stars: (r['stars'] as number | undefined) ?? 1,
        },
      ];
    });
  }

  private db(): Promise<SupabaseClient> {
    return this.supabase.client();
  }

  /**
   * Tiempo real (Supabase Realtime): avisa cuando alguien inserta o cambia filas de esas tablas (p. ej. abre un sobre),
   * para refrescar el muro o el perfil del amigo sin recargar. Las llamadas se agrupan (`throttleMs`) para no tumbar
   * nada si hay muchos sobres a la vez. Las RLS se aplican igual que en las consultas. Necesita las tablas en la
   * publicación `supabase_realtime` (migración *_social_realtime.sql); sin ella simplemente no llega nada.
   * Devuelve la función para darse de baja.
   */
  live(
    watch: readonly { table: string; event?: 'INSERT' | 'UPDATE' | '*'; filter?: string }[],
    onChange: (tables: ReadonlySet<string>) => void,
    throttleMs = 10_000,
  ): () => void {
    if (!this.supabase.enabled) return () => undefined;
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let channel: { unsubscribe: () => unknown } | null = null;
    // Tablas que han cambiado desde el último aviso: quien escucha recarga solo lo suyo (06-12-2026: antes cada sobre
    // de cualquiera recargaba muro, duelos, cambios y mercadillo cada 4 s y, con varios amigos, saturaba la base de datos).
    let changed = new Set<string>();
    const fire = (table: string) => {
      if (closed) return;
      changed.add(table);
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        const tables = changed;
        changed = new Set();
        // En segundo plano no se refresca nada: al volver a la pestaña llega el siguiente cambio.
        if (!closed && document.visibilityState === 'visible') onChange(tables);
      }, throttleMs);
    };
    void this.db().then((db) => {
      if (closed) return;
      let ch = db.channel(`live-${Math.random().toString(36).slice(2)}`);
      for (const w of watch) {
        ch = ch.on(
          'postgres_changes' as never,
          { event: w.event ?? 'INSERT', schema: 'public', table: w.table, ...(w.filter ? { filter: w.filter } : {}) } as never,
          (() => fire(w.table)) as never,
        );
      }
      channel = ch.subscribe();
    });
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      void channel?.unsubscribe();
    };
  }
}

export interface ActivityRow {
  id: number;
  game_id: string;
  expansion_id: string;
  expansion_name: string;
  opened_at: string;
  cards: PulledCardRecord[];
  profiles: Profile | Profile[] | null;
}

/** Convierte sobres en entradas del muro: la mejor carta de cada sobre, si es holo o mejor. */
export function toActivity(rows: readonly ActivityRow[]): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const row of rows) {
    const user = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    if (!user || !row.cards?.length) continue;
    const min = activityMinScore();
    const hits = row.cards.filter((c) => pullScore(c) >= min).sort((a, b) => pullScore(b) - pullScore(a));
    if (!hits.length) continue;
    items.push({
      id: row.id,
      user,
      gameId: row.game_id as GameId,
      expansionId: row.expansion_id,
      expansionName: row.expansion_name,
      openedAt: Date.parse(row.opened_at),
      card: hits[0],
      extraHits: hits.length - 1,
    });
  }
  return items;
}

/** Cartas para intercambiar entre dos colecciones (solo ids; la UI carga los datos de carta). */
export interface Comparison {
  /** Te faltan y el otro las tiene repetidas. */
  theyCanGive: CollectionEntry[];
  /** Le faltan al otro y tú las tienes repetidas. */
  youCanGive: CollectionEntry[];
  /** Las tenéis los dos. */
  shared: number;
}

export function compareCollections(
  mine: ReadonlyMap<string, CollectionEntry>,
  theirs: readonly CollectionEntry[],
  gameId?: string,
): Comparison {
  const theirsById = new Map(theirs.map((e) => [e.cardId, e]));
  const inGame = (e: CollectionEntry) => !gameId || e.gameId === gameId;
  const theyCanGive = theirs.filter((e) => inGame(e) && e.count >= 2 && !mine.has(e.cardId));
  const youCanGive = [...mine.values()].filter((e) => inGame(e) && e.count >= 2 && !theirsById.has(e.cardId));
  const shared = theirs.filter((e) => inGame(e) && mine.has(e.cardId)).length;
  return { theyCanGive, youCanGive, shared };
}
