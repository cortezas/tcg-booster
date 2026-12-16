import { isMissingColumn, isMissingObject, knownMissing, markMissing } from '../social/db-missing';
import { madridDay } from '../economy/limits';
import type { SupabaseClient } from '@supabase/supabase-js';

import { DustItem, EMPTY_WALLET, Wallet } from '../economy/dust';
import { CollectionEntry, GameId, PackOpening, PulledCardRecord, RarityTier } from '../models';
import { CardToAdd, CollectionRepository, ContractInput, ContractRarities, ContractsUnavailableError, CraftOptions, FreeSpinUsedError, GambleSummary, GradingInput, GradingUnavailableError, InsufficientDustError } from './collection.repository';
import type { GambleFeedItem, GambleMode, GambleSpin, WheelId } from '../economy/gamble';
import { Grade, Grading, Subgrades } from '../grading/grading';
import { LocalImportResult, importLocalCollection } from './local-import';
import { CardMark, MarkKind } from './tcg-db';
import { ShopTarget, shopKey } from '../economy/shop';
import { DigestRow, fromDigestRow, OpeningDigest } from '../economy/opening-digest';
import { SyncRow, changesSince, dropSnapshot, maxUpdatedOf, mergeRows, needsFullSync, readSnapshot, writeSnapshot } from './collection-sync';

interface CollectionRow {
  card_id: string;
  game_id: string;
  expansion_id: string;
  count: number;
  reverse_count?: number;
  first_obtained_at: string;
}

interface PackOpeningRow {
  id: number;
  game_id: string;
  expansion_id: string;
  expansion_name: string;
  seed: string;
  opened_at: string;
  cards: PulledCardRecord[];
  god?: boolean;
  kind?: string | null;
  daily_day?: string | null;
}

/**
 * Colección en Supabase (tablas de supabase/migrations).
 * Se usa cuando environment.collectionBackend = 'supabase'; el login lo gestiona AuthService
 * y authGuard garantiza que hay sesión antes de cargar la colección.
 *
 * En el primer login sube la colección local de IndexedDB (`prepare` → local-import.ts).
 *
 * TODO(supabase): vista de colecciones de amigos (las políticas RLS ya permiten leerlas).
 */
export class SupabaseCollectionRepository extends CollectionRepository {
  constructor(private readonly client: () => Promise<SupabaseClient>) {
    super();
  }

  override async prepare(): Promise<LocalImportResult | null> {
    return importLocalCollection(await this.client(), await this.userId());
  }

  private async userId(): Promise<string> {
    // Sesión guardada (sin red): antes era `auth.getUser()`, una ida y vuelta al login en cada lectura y cada sobre.
    // Las RLS siguen usando el token, esto solo filtra.
    const { data } = await (await this.client()).auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error('Necesitas iniciar sesión para usar la colección online');
    return id;
  }

  /**
   * Colección del usuario. Guarda una copia en el dispositivo (`collection-sync.ts`) y en cada arranque solo pide las
   * filas cambiadas desde la última vez (`updated_at`, migración `*_collections_updated_at.sql`); entera, sin copia o
   * una vez al día. Antes se bajaba entera siempre (hasta 16 páginas) y agotaba el tráfico del plan de Supabase.
   */
  async getAll(): Promise<CollectionEntry[]> {
    const db = await this.client();
    const uid = await this.userId();
    const cols = 'card_id, game_id, expansion_id, count, reverse_count, first_obtained_at';
    // PostgREST devuelve como mucho 1000 filas por petición: con más cartas distintas hay que paginar
    // (si no, a partir de la 1000 "desaparecían" de la colección aunque estuvieran guardadas).
    const full = (withUpdated: boolean) =>
      fetchAllPages<SyncRow>((from, to) =>
        db
          .from('collections')
          .select(withUpdated ? `${cols}, updated_at` : cols)
          .eq('user_id', uid)
          .order('card_id')
          .range(from, to),
      );
    if (knownMissing('collections.updated_at')) return (await full(false)).map(toEntry);

    const now = Date.now();
    const snap = await readSnapshot(uid);
    try {
      if (snap && !needsFullSync(snap, now)) {
        const since = changesSince(snap);
        const changes = await fetchAllPages<SyncRow>((from, to) =>
          db
            .from('collections')
            .select(`${cols}, updated_at`)
            .eq('user_id', uid)
            .gte('updated_at', since)
            .order('card_id')
            .range(from, to),
        );
        const next = mergeRows(snap, changes);
        if (next !== snap) await writeSnapshot(next);
        return next.rows.map(toEntry);
      }
      const rows = await full(true);
      await writeSnapshot({ uid, rows, maxUpdated: maxUpdatedOf(rows), fullAt: now });
      return rows.map(toEntry);
    } catch (err) {
      // Sin la migración (no hay `updated_at`): como antes, entera y sin copia.
      if (!isMissingColumn(err)) throw err;
      markMissing('collections.updated_at');
      return (await full(false)).map(toEntry);
    }
  }

  async addCards(cards: readonly CardToAdd[], obtainedAt: number): Promise<CollectionEntry[]> {
    const db = await this.client();
    const { data, error } = await db.rpc('add_cards', {
      p_cards: cards.map((c) => ({
        card_id: c.cardId,
        game_id: c.gameId,
        expansion_id: c.expansionId,
        qty: 1,
        reverse: !!c.reverse,
      })),
      p_obtained_at: new Date(obtainedAt).toISOString(),
    });
    if (error) throw error;
    return (data as CollectionRow[]).map(toEntry);
  }

  async addOpening(opening: PackOpening): Promise<PackOpening> {
    const db = await this.client();
    const { data, error } = await db
      .from('pack_openings')
      .insert({
        game_id: opening.gameId,
        expansion_id: opening.expansionId,
        expansion_name: opening.expansionName,
        seed: opening.seed,
        opened_at: new Date(opening.openedAt).toISOString(),
        cards: opening.cards,
        god: !!opening.god,
        kind: opening.kind ?? null,
        daily_day: opening.dailyDay ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return toOpening(data as PackOpeningRow);
  }

  async getOpenings(limit?: number): Promise<PackOpening[]> {
    const db = await this.client();
    const uid = await this.userId();
    const page = (from: number, to: number) =>
      db.from('pack_openings').select('*').eq('user_id', uid).order('opened_at', { ascending: false }).order('id').range(from, to);
    if (limit && limit <= PAGE) {
      const { data, error } = await page(0, limit - 1);
      if (error) throw error;
      return (data as PackOpeningRow[]).map(toOpening);
    }
    const rows = await fetchAllPages<PackOpeningRow>(page, limit);
    return rows.map(toOpening);
  }

  /** Solo los sobres de ese juego: antes las armas bajaban TODO el histórico (miles de sobres con sus cartas). */
  override async getGameOpenings(gameId: GameId): Promise<PackOpening[]> {
    const db = await this.client();
    const uid = await this.userId();
    const rows = await fetchAllPages<PackOpeningRow>((from, to) =>
      db.from('pack_openings').select('*').eq('user_id', uid).eq('game_id', gameId).order('opened_at', { ascending: false }).order('id').range(from, to),
    );
    return rows.map(toOpening);
  }

  override async getRecentOpeningsLight(limit: number): Promise<PackOpening[]> {
    const db = await this.client();
    const { data, error } = await db
      .from('pack_openings')
      .select('id, game_id, expansion_id, expansion_name, seed, opened_at, kind')
      .eq('user_id', await this.userId())
      .order('opened_at', { ascending: false })
      .limit(Math.min(limit, PAGE));
    if (error) throw error;
    return (data as Omit<PackOpeningRow, 'cards'>[]).map((r) => toOpening({ ...r, cards: [] } as unknown as PackOpeningRow));
  }

  async getOpeningsSince(since: number): Promise<PackOpening[]> {
    const db = await this.client();
    const uid = await this.userId();
    const rows = await fetchAllPages<PackOpeningRow>((from, to) =>
      db
        .from('pack_openings')
        .select('*')
        .eq('user_id', uid)
        .gte('opened_at', new Date(since).toISOString())
        .order('opened_at', { ascending: false })
        .order('id')
        .range(from, to),
    );
    return rows.map(toOpening);
  }

  /** Resumen de cada sobre calculado en el servidor (`my_opening_digests`): sin él, los sobres enteros como antes. */
  override async getOpeningDigestsSince(since: number): Promise<OpeningDigest[]> {
    if (!knownMissing('my_opening_digests')) {
      const { data, error } = await (await this.client()).rpc('my_opening_digests', { p_since: new Date(since).toISOString() });
      if (!error) return ((data ?? []) as DigestRow[]).map(fromDigestRow);
      if (!isMissingObject(error)) throw error;
      markMissing('my_opening_digests');
    }
    return super.getOpeningDigestsSince(since);
  }

  addDust(): Promise<Wallet> {
    // Con cuenta, el polvo de los premios lo suma la función SQL `season_claim`.
    return this.getWallet();
  }

  async hasDaily(day: string): Promise<boolean> {
    const db = await this.client();
    const { data, error } = await db
      .from('pack_openings')
      .select('id')
      .eq('user_id', await this.userId())
      .eq('daily_day', day)
      .limit(1);
    if (error) throw error;
    return (data ?? []).length > 0;
  }

  async countPacksToday(): Promise<number> {
    const db = await this.client();
    const { data, error } = await db
      .from('pack_daily_counts')
      .select('n')
      .eq('user_id', await this.userId())
      .eq('day', madridDay())
      .maybeSingle();
    if (error) throw error;
    return (data as { n: number } | null)?.n ?? 0;
  }

  override async packBonusToday(): Promise<number> {
    const db = await this.client();
    const { data, error } = await db
      .from('pack_daily_bonus')
      .select('extra')
      .eq('user_id', await this.userId())
      .eq('day', madridDay())
      .maybeSingle();
    // Sin la tabla todavía (migración sin aplicar): sin extra.
    if (error) return 0;
    return (data as { extra: number } | null)?.extra ?? 0;
  }

  async countGamePacksToday(gameId: GameId): Promise<number> {
    const db = await this.client();
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const { count, error } = await db
      .from('pack_openings')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', await this.userId())
      .eq('game_id', gameId)
      .gte('opened_at', midnight.toISOString())
      .or('kind.is.null,kind.neq.daily');
    if (error) throw error;
    return count ?? 0;
  }

  async countOpenings(): Promise<number> {
    const db = await this.client();
    const { count, error } = await db
      .from('pack_openings')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', await this.userId());
    if (error) throw error;
    return count ?? 0;
  }

  async getMarks(): Promise<CardMark[]> {
    const db = await this.client();
    const uid = await this.userId();
    const data = await fetchAllPages<{ card_id: string; kind: MarkKind; game_id: string; expansion_id: string }>((from, to) =>
      db.from('card_marks').select('card_id, kind, game_id, expansion_id').eq('user_id', uid).order('card_id').order('kind').range(from, to),
    );
    return data.map((r) => ({
      cardId: r.card_id,
      kind: r.kind,
      gameId: r.game_id,
      expansionId: r.expansion_id,
    }));
  }

  async setMark(mark: CardMark, on: boolean): Promise<void> {
    const db = await this.client();
    const userId = await this.userId();
    const { error } = on
      ? await db.from('card_marks').upsert(
          { user_id: userId, card_id: mark.cardId, kind: mark.kind, game_id: mark.gameId, expansion_id: mark.expansionId },
          { onConflict: 'user_id,card_id,kind', ignoreDuplicates: true },
        )
      : await db.from('card_marks').delete().eq('user_id', userId).eq('card_id', mark.cardId).eq('kind', mark.kind);
    if (error) throw error;
  }

  async getWallet(): Promise<Wallet> {
    const { data, error } = await (await this.client()).rpc('my_wallet');
    if (error) throw error;
    return toWallet(data as WalletRow);
  }

  async dustDuplicates(items: readonly DustItem[]): Promise<{ wallet: Wallet; entries: CollectionEntry[] }> {
    const db = await this.client();
    const { data, error } = await db.rpc('dust_duplicates', {
      p_items: items.map((i) => ({ card_id: i.cardId, qty: i.qty, tier: i.tier, rarity: i.rarity ?? null })),
    });
    if (error) throw error;
    const ids = items.map((i) => i.cardId);
    const uid = await this.userId();
    // De 300 en 300: la URL no puede ser enorme y PostgREST no devuelve más de 1000 filas.
    const rows: CollectionRow[] = [];
    for (let i = 0; i < ids.length; i += 300) {
      const { data: chunk, error: readError } = await db
        .from('collections')
        .select('card_id, game_id, expansion_id, count, reverse_count, first_obtained_at')
        .eq('user_id', uid)
        .in('card_id', ids.slice(i, i + 300));
      if (readError) throw readError;
      rows.push(...(chunk as CollectionRow[]));
    }
    return { wallet: toWallet(data as WalletRow), entries: rows.map(toEntry) };
  }

  async craft(card: CardToAdd, tier: RarityTier, opts: CraftOptions = {}): Promise<{ wallet: Wallet; entry: CollectionEntry }> {
    const db = await this.client();
    const args = { p_card_id: card.cardId, p_game_id: card.gameId, p_expansion_id: card.expansionId, p_tier: tier };
    // Con la rareza cobra el precio de su expansión (`card_values`, migración *_card_values.sql). Sin la migración
    // aplicada, la versión de 4 argumentos (precio por tier).
    let { data, error } = await db.rpc('craft_card', { ...args, p_rarity: opts.rarity ?? null });
    if (error && isMissingObject(error)) ({ data, error } = await db.rpc('craft_card', args));
    if (error) {
      if (/insuficiente|insufficient/i.test(`${error.message} ${error.hint ?? ''}`)) throw new InsufficientDustError();
      throw error;
    }
    const { data: row, error: readError } = await db
      .from('collections')
      .select('card_id, game_id, expansion_id, count, reverse_count, first_obtained_at')
      .eq('user_id', await this.userId())
      .eq('card_id', card.cardId)
      .single();
    if (readError) throw readError;
    return { wallet: toWallet(data as WalletRow), entry: toEntry(row as CollectionRow) };
  }

  async getShopInventory(): Promise<Record<string, number>> {
    if (knownMissing('shop_packs')) return {};
    const db = await this.client();
    const uid = await this.userId();
    type Row = { kind: string; game_id?: string | null; expansion_id?: string | null };
    const read = (cols: string) =>
      fetchAllPages<Row>((from, to) => db.from('shop_packs').select(cols).eq('user_id', uid).is('used_at', null).order('id').range(from, to));
    // Sin la migración *_shop_by_expansion.sql no hay game_id/expansion_id: se leen solo los tipos.
    const rows = await read('kind, game_id, expansion_id')
      .catch((err: unknown) => (isMissingObject(err) ? read('kind') : Promise.reject(err)))
      .catch((err: unknown) => {
        if (!isMissingObject(err)) throw err;
        markMissing('shop_packs');
        return [] as Row[];
      });
    const inv: Record<string, number> = {};
    for (const r of rows) {
      const key = shopKey(r.kind, r.game_id && r.expansion_id ? { gameId: r.game_id, expansionId: r.expansion_id } : null);
      inv[key] = (inv[key] ?? 0) + 1;
    }
    return inv;
  }

  /** El precio lo pone el servidor (`shop_price`), no el cliente. */
  async buyShopPack(kind: string, _cost: number, target?: ShopTarget | null): Promise<Wallet> {
    return this.buyShopPacks(kind, 1, _cost, target);
  }

  /** Con `target`, el precio de esa expansión (`shop_values`) y el sobre queda para ella. */
  async buyShopPacks(kind: string, qty: number, _cost: number, target?: ShopTarget | null): Promise<Wallet> {
    const db = await this.client();
    const args = { p_kind: kind, p_qty: qty };
    let { data, error } = await db.rpc('shop_buy_many', { ...args, p_game_id: target?.gameId ?? null, p_expansion_id: target?.expansionId ?? null });
    if (error && isMissingObject(error)) ({ data, error } = await db.rpc('shop_buy_many', args));
    if (error) {
      if (/insuficiente|insufficient/i.test(`${error.message} ${error.hint ?? ''}`)) throw new InsufficientDustError();
      throw error;
    }
    return toWallet(data as WalletRow);
  }

  async useShopPack(kind: string, target?: ShopTarget | null): Promise<boolean> {
    const db = await this.client();
    let { error } = await db.rpc('shop_use', { p_kind: kind, p_game_id: target?.gameId ?? null, p_expansion_id: target?.expansionId ?? null });
    if (error && isMissingObject(error)) ({ error } = await db.rpc('shop_use', { p_kind: kind }));
    return !error;
  }

  async getSeasonElite(season: string): Promise<boolean> {
    if (knownMissing('season_elite')) return false;
    const db = await this.client();
    const { data, error } = await db.from('season_elite').select('season').eq('user_id', await this.userId()).eq('season', season).maybeSingle();
    if (error && isMissingObject(error)) {
      markMissing('season_elite');
      return false;
    }
    if (error) throw error;
    return !!data;
  }

  async buySeasonElite(season: string): Promise<Wallet> {
    const { data, error } = await (await this.client()).rpc('season_buy_elite', { p_season: season });
    if (error) {
      if (/insuficiente|insufficient/i.test(`${error.message} ${error.hint ?? ''}`)) throw new InsufficientDustError();
      throw error;
    }
    return toWallet(data as WalletRow);
  }

  async getGolden(): Promise<Record<string, number>> {
    const db = await this.client();
    const uid = await this.userId();
    const read = (cols: string) =>
      fetchAllPages<{ card_id: string; stars?: number }>((from, to) =>
        db.from('golden_cards').select(cols).eq('user_id', uid).order('card_id').range(from, to) as never,
      );
    if (knownMissing('golden_cards')) return {};
    // Sin la migración de estrellas (*_golden_stars.sql) la columna no existe: todas de 1 estrella.
    // Lo que falta se recuerda (db-missing) para no repetir llamadas que fallan siempre.
    let rows: { card_id: string; stars?: number }[];
    try {
      rows = await read(knownMissing('golden_cards.stars') ? 'card_id' : 'card_id, stars');
    } catch (err) {
      if (isMissingObject(err)) {
        markMissing('golden_cards');
        return {};
      }
      if (knownMissing('golden_cards.stars')) throw err;
      markMissing('golden_cards.stars');
      rows = await read('card_id');
    }
    return Object.fromEntries(rows.map((r) => [r.card_id, r.stars ?? 1]));
  }

  async fuseGolden(cardId: string): Promise<CollectionEntry> {
    const { data, error } = await (await this.client()).rpc('fuse_golden', { p_card_id: cardId, p_game_id: '', p_expansion_id: '' });
    if (error) {
      if (error.hint === 'already') throw new Error('Esta carta ya tiene el nivel máximo');
      if (error.hint === 'not_enough') throw new Error(error.message || 'Faltan copias');
      throw error;
    }
    return toEntry(data as CollectionRow);
  }

  async clear(): Promise<void> {
    const db = await this.client();
    const userId = await this.userId();
    const [a, b] = await Promise.all([
      db.from('collections').delete().eq('user_id', userId),
      db.from('pack_openings').delete().eq('user_id', userId),
    ]);
    if (a.error) throw a.error;
    if (b.error) throw b.error;
    await dropSnapshot(userId);
  }

  /** Con la migración `*_cs2_contracts_case_limit.sql` (`trade_up`, `contract_log`); sin ella, no se pueden firmar. */
  // ── Tasación (migración *_grading.sql; sin ella, no disponible) ──
  override gradingAvailable(): boolean {
    return !knownMissing('grade_card');
  }

  async getGradings(): Promise<Grading[]> {
    if (knownMissing('grade_card')) return [];
    const { data, error } = await (await this.client()).rpc('my_gradings');
    if (error) {
      if (!isMissingObject(error)) throw error;
      markMissing('grade_card');
      return [];
    }
    return ((data ?? []) as GradingRow[]).map(toGrading);
  }

  /** Errores del servidor → mensajes de la app. */
  private gradingError(error: { message: string; hint?: string }): never {
    if (isMissingObject(error)) {
      markMissing('grade_card');
      throw new GradingUnavailableError();
    }
    if (/insuficiente|insufficient/i.test(`${error.message} ${error.hint ?? ''}`)) throw new InsufficientDustError();
    throw new Error(error.message);
  }

  async startGrading(input: GradingInput): Promise<{ wallet: Wallet; grading: Grading }> {
    if (knownMissing('grade_card')) throw new GradingUnavailableError();
    const { data, error } = await (await this.client()).rpc('grade_card', {
      p_card_id: input.cardId,
      p_tier: input.tier,
      p_rarity: input.rarity,
      p_express: input.express,
    });
    if (error) this.gradingError(error);
    const res = data as { wallet: WalletRow; grading: GradingRow };
    return { wallet: toWallet(res.wallet), grading: toGrading(res.grading) };
  }

  async rushGrading(id: string): Promise<{ wallet: Wallet; grading: Grading }> {
    const { data, error } = await (await this.client()).rpc('rush_grading', { p_id: Number(id) });
    if (error) this.gradingError(error);
    const res = data as { wallet: WalletRow; grading: GradingRow };
    return { wallet: toWallet(res.wallet), grading: toGrading(res.grading) };
  }

  async revealGrading(id: string): Promise<Grading> {
    const { data, error } = await (await this.client()).rpc('reveal_grading', { p_id: Number(id) });
    if (error) this.gradingError(error);
    return toGrading(data as GradingRow);
  }

  override contractsAvailable(): boolean {
    return !knownMissing('trade_up');
  }

  async tradeUp(consume: readonly ContractInput[], output: CardToAdd, rarities: ContractRarities, float?: number): Promise<CollectionEntry[]> {
    if (knownMissing('trade_up')) throw new ContractsUnavailableError();
    const db = await this.client();
    const { error } = await db.rpc('trade_up', {
      p_game_id: output.gameId,
      p_from_rarity: rarities.from,
      p_to_rarity: rarities.to,
      p_items: consume.map((c) => ({ card_id: c.cardId, normal: c.normal, reverse: c.reverse })),
      p_out_card_id: output.cardId,
      p_out_expansion_id: output.expansionId,
      p_out_reverse: !!output.reverse,
      p_float: float ?? null,
    });
    if (error) {
      if (isMissingObject(error)) {
        markMissing('trade_up');
        throw new ContractsUnavailableError();
      }
      throw error;
    }
    const ids = [...new Set([...consume.map((c) => c.cardId), output.cardId])];
    const { data, error: readError } = await db
      .from('collections')
      .select('card_id, game_id, expansion_id, count, reverse_count, first_obtained_at')
      .eq('user_id', await this.userId())
      .in('card_id', ids);
    if (readError) throw readError;
    return (data as CollectionRow[]).map(toEntry);
  }

  async getContractFloats(): Promise<Record<string, number>> {
    if (knownMissing('contract_log')) return {};
    const db = await this.client();
    const { data, error } = await db.from('contract_log').select('out_card_id, out_float').eq('user_id', await this.userId()).not('out_float', 'is', null);
    if (error) {
      if (isMissingObject(error)) markMissing('contract_log');
      return {};
    }
    const out: Record<string, number> = {};
    for (const r of data as { out_card_id: string; out_float: number }[]) out[r.out_card_id] = Math.min(out[r.out_card_id] ?? 1, r.out_float);
    return out;
  }

  // ── Ruleta: el resultado lo decide el servidor (`gamble_spin`) ──
  async gambleSummary(sinceMs: number): Promise<GambleSummary> {
    const { data, error } = await (await this.client()).rpc('gamble_summary', { p_since: new Date(sinceMs).toISOString() });
    if (error) throw error;
    const d = data as { day: string; free_used: boolean; days: string[]; recent: { id: number; day: string; mode: GambleMode; wheel: WheelId; seg: number; at: string }[] };
    return {
      day: d.day,
      freeUsed: d.free_used,
      days: d.days ?? [],
      recent: (d.recent ?? []).map((r) => ({ id: String(r.id), day: r.day, mode: r.mode, wheel: r.wheel, seg: r.seg, at: Date.parse(r.at) })),
    };
  }

  async gambleSpin(mode: GambleMode, qty: 1 | 5): Promise<{ spins: GambleSpin[]; dust: number }> {
    const { data, error } = await (await this.client()).rpc('gamble_spin', { p_mode: mode, p_qty: qty });
    if (error) {
      if (error.hint === 'insufficient_dust') throw new InsufficientDustError();
      if (error.hint === 'free_used') throw new FreeSpinUsedError();
      throw error;
    }
    const d = data as { spins: { id: number; wheel: WheelId; seg: number }[]; dust: number; day: string };
    const now = Date.now();
    return {
      spins: d.spins.map((sp, i) => ({ id: String(sp.id), day: d.day, mode, wheel: sp.wheel, seg: sp.seg, at: now + i })),
      dust: d.dust,
    };
  }

  override async gambleFeed(): Promise<GambleFeedItem[]> {
    const { data, error } = await (await this.client()).rpc('gamble_feed');
    if (error) return [];
    return (data as { username: string; wheel: WheelId; seg: number; created_at: string }[]).map((r) => ({
      username: r.username,
      wheel: r.wheel,
      seg: r.seg,
      at: Date.parse(r.created_at),
    }));
  }
}

interface WalletRow {
  dust: number;
  crafted: number;
  dusted: number;
}

interface GradingRow {
  id: number;
  card_id: string;
  game_id: string;
  expansion_id: string;
  cert: number;
  express: boolean;
  price: number;
  created_at: string;
  ready_at: string;
  revealed_at: string | null;
  listing_id?: number | null;
  grade: number | null;
  subgrades: Subgrades | null;
}

function toGrading(r: GradingRow): Grading {
  return {
    id: String(r.id),
    cardId: r.card_id,
    gameId: r.game_id,
    expansionId: r.expansion_id,
    cert: String(r.cert),
    express: r.express,
    price: r.price,
    createdAt: Date.parse(r.created_at),
    readyAt: Date.parse(r.ready_at),
    ...(r.revealed_at ? { revealedAt: Date.parse(r.revealed_at) } : {}),
    ...(r.listing_id ? { listingId: String(r.listing_id) } : {}),
    ...(r.grade ? { grade: r.grade as Grade } : {}),
    ...(r.subgrades ? { subgrades: r.subgrades } : {}),
  };
}

function toWallet(row: WalletRow | null): Wallet {
  return row ? { dust: row.dust, crafted: row.crafted, dusted: row.dusted } : { ...EMPTY_WALLET };
}

function toEntry(row: CollectionRow | SyncRow): CollectionEntry {
  return {
    cardId: row.card_id,
    gameId: row.game_id as GameId,
    expansionId: row.expansion_id,
    count: row.count,
    reverseCount: row.reverse_count ?? 0,
    firstObtainedAt: Date.parse(row.first_obtained_at),
  };
}

function toOpening(row: PackOpeningRow): PackOpening {
  return {
    id: row.id,
    gameId: row.game_id as GameId,
    expansionId: row.expansion_id,
    expansionName: row.expansion_name,
    seed: row.seed,
    openedAt: Date.parse(row.opened_at),
    cards: row.cards,
    ...(row.god ? { god: true } : {}),
    ...(row.kind ? { kind: row.kind as PackOpening['kind'] } : {}),
    ...(row.daily_day ? { dailyDay: row.daily_day } : {}),
  };
}

/** Filas por petición de PostgREST (máximo del servidor). */
const PAGE = 1000;

/** Pide página a página hasta que no quedan filas (o hasta `max`). */
async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
  max = Infinity,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const to = Math.min(from + PAGE, max) - 1;
    const { data, error } = await page(from, to);
    if (error) throw error;
    const rows = (data as T[]) ?? [];
    out.push(...rows);
    if (rows.length < to - from + 1) break;
  }
  return out;

}
