import { Injectable, computed, inject, signal } from '@angular/core';

import { DustItem, EMPTY_WALLET, Wallet } from '../economy/dust';
import { CASE_GAMES, DAILY_CASE_LIMIT, DAILY_PACK_LIMIT } from '../economy/limits';
import type { OpeningDigest } from '../economy/opening-digest';
import { CollectionEntry, GameId, PackOpening, PulledCardRecord, RarityTier } from '../models';
import { OpenedPack } from '../pack/pack.service';
import { CardToAdd, CollectionRepository, ContractInput, ContractRarities, CraftOptions, GradingInput } from './collection.repository';
import type { Grading } from '../grading/grading';
import { CardMark, MarkKind } from './tcg-db';

const markKey = (cardId: string, kind: MarkKind) => `${kind}:${cardId}`;
import type { LocalImportResult } from './local-import';
import { expansionsOf } from './shared-cards';

/**
 * Aviso "hemos pasado tu colección a tu cuenta" (primer login). Separado de
 * CollectionService para que la shell lo lea sin cargar la colección (p. ej. en /login).
 */
/** Sobres recientes que se guardan en memoria (pity a los 30; la portada usa 40). */
const RECENT_MAX = 60;

@Injectable({ providedIn: 'root' })
export class ImportNotice {
  readonly result = signal<LocalImportResult | null>(null);
}

/**
 * Estado de la colección en memoria (signals) sobre un CollectionRepository.
 * Toda la UI lee de aquí; la persistencia queda detrás de la interfaz.
 */
@Injectable({ providedIn: 'root' })
export class CollectionService {
  private readonly repo = inject(CollectionRepository);

  private readonly _entries = signal<ReadonlyMap<string, CollectionEntry>>(new Map());
  private readonly _packsOpened = signal(0);
  private readonly _loaded = signal(false);
  private loading?: Promise<void>;

  readonly entries = this._entries.asReadonly();
  readonly packsOpened = this._packsOpened.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  private readonly importNotice = inject(ImportNotice);
  private readonly _wallet = signal<Wallet>({ ...EMPTY_WALLET });
  /** Polvo y contadores (cartas compradas, repetidas convertidas). */
  readonly wallet = this._wallet.asReadonly();

  /** Sobres de hoy que cuentan para el límite (null = sin leer) y el día al que se refieren. */
  private readonly _packsToday = signal<{ day: string; n: number; extra?: number } | null>(null);
  readonly packsToday = computed(() => this._packsToday()?.n ?? null);
  /** Límite de hoy: el de todos más los sobres extra que haya dado un admin (`pack_daily_bonus`). */
  readonly packLimitToday = computed(() => DAILY_PACK_LIMIT + (this._packsToday()?.extra ?? 0));

  /**
   * Sobres que quedan hoy (límite diario). Lee el contador la primera vez de cada día y luego lo lleva en memoria.
   * Si no se puede leer (sin red…), no bloquea: el servidor tiene la última palabra.
   */
  async packsLeftToday(gameId?: GameId): Promise<number> {
    const day = new Date().toDateString();
    if (gameId && CASE_GAMES.includes(gameId)) {
      const [all, cases] = await Promise.all([this.packsLeftToday(), this.casesLeftToday(gameId)]);
      return Math.min(all, cases);
    }
    if (this._packsToday()?.day !== day) {
      try {
        const [n, extra] = await Promise.all([this.repo.countPacksToday(), this.repo.packBonusToday().catch(() => 0)]);
        this._packsToday.set({ day, n, extra });
      } catch (err) {
        console.warn('No se pudo leer el límite de sobres de hoy', err);
        return DAILY_PACK_LIMIT;
      }
    }
    return Math.max(0, this.packLimitToday() - (this._packsToday()?.n ?? 0));
  }

  /** Cajas abiertas hoy por juego con límite propio (`DAILY_CASE_LIMIT`), con el día al que se refieren. */
  private readonly _casesToday = signal<{ day: string; n: Record<string, number> } | null>(null);

  /** Cajas que quedan hoy de un juego con límite propio. Si no se puede leer, no bloquea. */
  async casesLeftToday(gameId: GameId): Promise<number> {
    const day = new Date().toDateString();
    let today = this._casesToday();
    if (today?.day !== day || today.n[gameId] === undefined) {
      try {
        const n = await this.repo.countGamePacksToday(gameId);
        today = { day, n: { ...(today?.day === day ? today.n : {}), [gameId]: n } };
        this._casesToday.set(today);
      } catch (err) {
        console.warn('No se pudo leer el límite de cajas de hoy', err);
        return DAILY_CASE_LIMIT;
      }
    }
    return Math.max(0, DAILY_CASE_LIMIT - (today.n[gameId] ?? 0));
  }

  markCaseLimitReached(gameId: GameId): void {
    const day = new Date().toDateString();
    const cur = this._casesToday();
    this._casesToday.set({ day, n: { ...(cur?.day === day ? cur.n : {}), [gameId]: DAILY_CASE_LIMIT } });
  }

  /** El servidor ha dicho que se ha llegado al límite: se marca como agotado. */
  markPackLimitReached(): void {
    const cur = this._packsToday();
    this._packsToday.set({ day: new Date().toDateString(), n: this.packLimitToday(), extra: cur?.extra });
  }

  /** Nº de cartas distintas por expansión. */
  readonly uniqueByExpansion = computed(() => {
    const map = new Map<string, number>();
    for (const e of this._entries().values()) {
      for (const x of expansionsOf(e)) map.set(x, (map.get(x) ?? 0) + 1);
    }
    return map;
  });

  readonly uniqueCards = computed(() => this._entries().size);
  readonly totalCards = computed(() => {
    let total = 0;
    for (const e of this._entries().values()) total += e.count;
    return total;
  });

  constructor() {
    void this.load();
  }

  /** Carga inicial (idempotente). */
  load(): Promise<void> {
    this.loading ??= (async () => {
      // Primer login en este dispositivo: sube la colección local. Si falla (sin red…)
      // no bloquea la carga; se reintenta en el siguiente arranque.
      try {
        const imported = await this.repo.prepare();
        if (imported) this.importNotice.result.set(imported);
      } catch (err) {
        console.warn('No se pudo subir la colección local; se reintentará', err);
      }
      const [entries, packs, wallet] = await Promise.all([
        this.repo.getAll(),
        this.repo.countOpenings(),
        this.repo.getWallet().catch((err) => {
          console.warn('No se pudo leer el polvo', err);
          return { ...EMPTY_WALLET };
        }),
      ]);
      this._entries.set(new Map(entries.map((e) => [e.cardId, e])));
      this._packsOpened.set(packs);
      this._wallet.set(wallet);
      this._loaded.set(true);
      // Doradas: tampoco bloquean (sin la migración de la tienda, la tabla no existe).
      void this.repo
        .getGolden()
        .then((g) => this._golden.set(new Map(Object.entries(g))))
        .catch((err) => console.warn('No se pudieron leer las doradas', err));
      // Favoritas y deseos: no bloquean la carga de la colección.
      void this.repo
        .getMarks()
        .then((marks) => this._marks.set(new Map(marks.map((m) => [markKey(m.cardId, m.kind), m]))))
        .catch((err) => console.warn('No se pudieron leer favoritas/deseos', err));
    })();
    // Si falla (sin red), la siguiente llamada lo vuelve a intentar en vez de quedarse con el error para siempre.
    const current = this.loading;
    current.catch(() => {
      if (this.loading === current) this.loading = undefined;
    });
    return current;
  }

  // ── Cartas doradas ──
  /** Cartas fundidas: id → estrellas (1-3). `.has(id)` = está fundida. */
  private readonly _golden = signal<ReadonlyMap<string, number>>(new Map());
  readonly golden = this._golden.asReadonly();

  isGolden(cardId: string): boolean {
    return this._golden().has(cardId);
  }
  /** Estrellas de la carta (0 = normal). */
  goldenStars(cardId: string): number {
    return this._golden().get(cardId) ?? 0;
  }

  /** Sube un nivel de estrellas (★ 10 copias, ★★ 16, ★★★ 26; se gastan todas menos una). */
  async fuseGolden(cardId: string): Promise<void> {
    const entry = await this.repo.fuseGolden(cardId);
    this._entries.update((map) => new Map(map).set(entry.cardId, entry));
    this._golden.update((s) => new Map(s).set(cardId, (s.get(cardId) ?? 0) + 1));
  }

  // ── Tienda: el polvo baja al comprar ──
  /** Vuelve a leer el límite de sobres de hoy (p. ej. tras ganar sobres extra en la ruleta). */
  refreshPackLimit(): void {
    this._packsToday.set(null);
    void this.packsLeftToday();
  }

  setWallet(wallet: Wallet): void {
    this._wallet.set(wallet);
  }

  // ── Favoritas y lista de deseos ──
  private readonly _marks = signal<ReadonlyMap<string, CardMark>>(new Map());
  readonly favorites = computed(() => this.idsOf('fav'));
  readonly wishlist = computed(() => this.idsOf('wish'));

  private idsOf(kind: MarkKind): ReadonlySet<string> {
    const ids = new Set<string>();
    for (const m of this._marks().values()) if (m.kind === kind) ids.add(m.cardId);
    return ids;
  }

  /** Marca o desmarca (optimista: si falla el guardado, se deshace y se relanza el error). */
  async toggleMark(card: CardToAdd, kind: MarkKind): Promise<boolean> {
    const key = markKey(card.cardId, kind);
    const on = !this._marks().has(key);
    const mark: CardMark = { cardId: card.cardId, kind, gameId: card.gameId, expansionId: card.expansionId };
    const apply = (value: boolean) =>
      this._marks.update((m) => {
        const next = new Map(m);
        if (value) next.set(key, mark);
        else next.delete(key);
        return next;
      });
    apply(on);
    try {
      await this.repo.setMark(mark, on);
      return on;
    } catch (err) {
      apply(!on);
      throw err;
    }
  }

  /** Vuelve a leer colección, sobres y polvo (p. ej. tras aceptar un intercambio). */
  async refresh(): Promise<void> {
    this.forgetRecent();
    await this.load();
    const [entries, packs, wallet] = await Promise.all([
      this.repo.getAll(),
      this.repo.countOpenings(),
      this.repo.getWallet().catch(() => this._wallet()),
    ]);
    this._entries.set(new Map(entries.map((e) => [e.cardId, e])));
    this._packsOpened.set(packs);
    this._wallet.set(wallet);
  }

  count(cardId: string): number {
    return this._entries().get(cardId)?.count ?? 0;
  }

  /**
   * Guarda un sobre abierto: suma sus cartas y lo añade al histórico.
   * Devuelve las cartas marcando cuáles eran nuevas (no las tenías antes del sobre).
   */
  /** Id del último sobre guardado (para enlazarlo a un duelo). */
  readonly lastOpeningId = signal<number | null>(null);
  /** Último sobre guardado (el pase de temporada suma su experiencia al momento). */
  readonly lastOpening = signal<PackOpening | null>(null);

  getOpeningsSince(since: number): Promise<PackOpening[]> {
    return this.repo.getOpeningsSince(since);
  }

  getOpeningDigestsSince(since: number): Promise<OpeningDigest[]> {
    return this.repo.getOpeningDigestsSince(since);
  }

  /** Premio de polvo en local (con cuenta lo suma el servidor al reclamar). */
  async addDust(amount: number): Promise<void> {
    this._wallet.set(await this.repo.addDust(amount));
  }

  /** Da una carta (comodín canjeado en local) y refresca la colección. */
  async grantCard(card: { cardId: string; gameId: GameId; expansionId: string }): Promise<void> {
    const updated = await this.repo.addCards([{ ...card, reverse: false }], Date.now());
    this._entries.update((map) => {
      const next = new Map(map);
      for (const e of updated) next.set(e.cardId, e);
      return next;
    });
  }

  async registerPack(
    gameId: GameId,
    pack: OpenedPack,
    extra: Pick<PackOpening, 'kind' | 'dailyDay'> = {},
  ): Promise<PulledCardRecord[]> {
    await this.load();
    const before = this._entries();
    const seen = new Set<string>();
    const records: PulledCardRecord[] = pack.cards.map((p) => {
      const isNew = !before.has(p.card.id) && !seen.has(p.card.id);
      seen.add(p.card.id);
      return {
        cardId: p.card.id,
        name: p.card.name,
        rarity: p.card.rarity,
        tier: p.tier,
        reverse: p.reverse,
        isNew,
        imageSmall: p.card.imageSmall,
        ...(p.serial ? { serial: p.serial } : {}),
        ...(p.float !== undefined ? { float: p.float } : {}),
      };
    });

    const now = Date.now();
    const opening: PackOpening = {
      gameId,
      expansionId: pack.expansion.id,
      expansionName: pack.expansion.name,
      openedAt: now,
      seed: pack.seed,
      cards: records,
      ...(pack.god ? { god: true } : {}),
      ...(extra.kind ? { kind: extra.kind } : {}),
      ...(extra.dailyDay ? { dailyDay: extra.dailyDay } : {}),
    };
    // Primero el sobre (el servidor aplica ahí el límite diario) y después las cartas: si se ha llegado al
    // límite, no se suma nada a la colección.
    const saved = await this.repo.addOpening(opening);
    if (extra.kind !== 'daily') {
      const today = this._packsToday();
      if (today?.day === new Date().toDateString()) this._packsToday.set({ ...today, n: today.n + 1 });
      const cases = this._casesToday();
      if (cases?.day === new Date().toDateString() && cases.n[gameId] !== undefined) {
        this._casesToday.set({ ...cases, n: { ...cases.n, [gameId]: cases.n[gameId] + 1 } });
      }
    }
    const updated = await this.repo.addCards(
      pack.cards.map((p) => ({ cardId: p.card.id, gameId, expansionId: pack.expansion.id, reverse: p.reverse })),
      now,
    );
    this.lastOpeningId.set(saved.id ?? null);
    this.lastOpening.set(saved);
    if (this.recent || this.all || this.byGame.size) {
      if (this.recent) this.recent = [saved, ...this.recent].slice(0, RECENT_MAX);
      if (this.all) this.all = [saved, ...this.all];
      const mine = this.byGame.get(saved.gameId);
      if (mine) this.byGame.set(saved.gameId, [saved, ...mine]);
      this.recentGen++;
    } else {
      this.forgetRecent();
    }

    this._entries.update((map) => {
      const next = new Map(map);
      for (const e of updated) next.set(e.cardId, e);
      return next;
    });
    this._packsOpened.update((n) => n + 1);
    return records;
  }

  /** ¿Ya has abierto el sobre del día de esa fecha? (consulta directa: no depende de los últimos sobres). */
  hasDaily(day: string): Promise<boolean> {
    return this.repo.hasDaily(day);
  }

  getOpenings(limit?: number): Promise<PackOpening[]> {
    return this.repo.getOpenings(limit);
  }

  /**
   * Últimos sobres (hasta 60) guardados en memoria: el pity y «Últimas expansiones» de la portada los releían en cada
   * sobre (11.000 lecturas de 60 sobres con sus cartas en una semana, 06-12-2026). Se bajan una vez y cada sobre nuevo
   * se añade delante sin volver a pedirlos.
   */
  async recentOpenings(limit: number): Promise<PackOpening[]> {
    if (limit > RECENT_MAX) return this.repo.getOpenings(limit);
    if (!this.recent) {
      const gen = this.recentGen;
      const list = await this.repo.getOpenings(RECENT_MAX);
      // Si mientras tanto se ha guardado un sobre o se ha recargado, esta lista ya no vale: se vuelve a pedir.
      if (gen !== this.recentGen) return this.recentOpenings(limit);
      this.recent = list;
    }
    return this.recent.slice(0, limit);
  }

  /**
   * Todo el histórico (Perfil: logros, rachas, cartas por rareza), una vez por sesión: antes se bajaba entero en cada
   * visita y tras cada sobre (hasta 23.000 sobres con sus cartas).
   */
  async allOpenings(): Promise<PackOpening[]> {
    if (!this.all) {
      const gen = this.recentGen;
      const list = await this.repo.getOpenings();
      if (gen !== this.recentGen) return this.allOpenings();
      this.all = list;
    }
    return this.all;
  }

  /** Histórico de un juego, una vez por sesión (CS2: desgaste de cada arma), sin bajar el de los demás juegos. */
  async gameOpenings(gameId: GameId): Promise<PackOpening[]> {
    if (this.all) return this.all.filter((o) => o.gameId === gameId);
    let list = this.byGame.get(gameId);
    if (!list) {
      const gen = this.recentGen;
      list = await this.repo.getGameOpenings(gameId);
      if (gen !== this.recentGen) return this.gameOpenings(gameId);
      this.byGame.set(gameId, list);
    }
    return list;
  }

  private byGame = new Map<GameId, PackOpening[]>();
  private all: PackOpening[] | null = null;
  private recent: PackOpening[] | null = null;
  private recentGen = 0;

  private forgetRecent(): void {
    this.recent = null;
    this.all = null;
    this.byGame.clear();
    this.recentGen++;
  }

  /** Últimos sobres sin sus cartas (más rápido): solo para saber qué expansiones abriste. */
  getRecentOpeningsLight(limit: number): Promise<PackOpening[]> {
    return this.repo.getRecentOpeningsLight(limit);
  }

  async reset(): Promise<void> {
    this.forgetRecent();
    await this.repo.clear();
    this._entries.set(new Map());
    this._packsOpened.set(0);
    this._wallet.set(await this.repo.getWallet().catch(() => ({ ...EMPTY_WALLET })));
  }

  /** Convierte repetidas en polvo (deja 1 copia de cada). Devuelve el polvo ganado. */
  async dustDuplicates(items: readonly DustItem[]): Promise<number> {
    if (!items.length) return 0;
    const before = this._wallet().dust;
    const { wallet, entries } = await this.repo.dustDuplicates(items);
    this.merge(entries);
    this._wallet.set(wallet);
    return wallet.dust - before;
  }

  /** Compra una carta con polvo. */
  async craft(card: CardToAdd, tier: RarityTier, opts?: CraftOptions): Promise<CollectionEntry> {
    const { wallet, entry } = await this.repo.craft(card, tier, opts);
    this.merge([entry]);
    this._wallet.set(wallet);
    return entry;
  }

  /** ¿Se pueden firmar contratos con este almacén? (con cuenta, aún no: falta la función del servidor). */
  /** ¿Se pueden firmar contratos? (con cuenta, solo si el servidor ya tiene `trade_up`). */
  contractsAvailable(): boolean {
    return this.repo.contractsAvailable();
  }

  /** Firma un contrato: quita las copias y suma la nueva. */
  async tradeUp(consume: readonly ContractInput[], output: CardToAdd, rarities: ContractRarities, float?: number): Promise<void> {
    this.merge(await this.repo.tradeUp(consume, output, rarities, float));
  }

  getContractFloats(): Promise<Record<string, number>> {
    return this.repo.getContractFloats();
  }

  // ── Tasación: la copia sale de la colección y el polvo baja (lo demás, `GradingService`) ──
  gradingAvailable(): boolean {
    return this.repo.gradingAvailable();
  }

  getGradings(): Promise<Grading[]> {
    return this.repo.getGradings();
  }

  async startGrading(input: GradingInput): Promise<Grading> {
    const { wallet, grading } = await this.repo.startGrading(input);
    this._wallet.set(wallet);
    this._entries.update((map) => {
      const e = map.get(input.cardId);
      if (!e) return map;
      const count = Math.max(1, e.count - 1);
      return new Map(map).set(e.cardId, { ...e, count, reverseCount: Math.min(e.reverseCount ?? 0, count) });
    });
    return grading;
  }

  async rushGrading(id: string): Promise<Grading> {
    const { wallet, grading } = await this.repo.rushGrading(id);
    this._wallet.set(wallet);
    return grading;
  }

  revealGrading(id: string): Promise<Grading> {
    return this.repo.revealGrading(id);
  }

  private merge(entries: readonly CollectionEntry[]): void {
    this._entries.update((map) => {
      const next = new Map(map);
      for (const e of entries) next.set(e.cardId, e);
      return next;
    });
  }
}
