import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  HostListener,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/data/catalog.service';
import { GameId } from '../../core/models';
import { pullScore } from '../../core/pack/pack-opener';
import { BestPull, ExpansionCount, LeaderboardRow, SocialService } from '../../core/social/social.service';
import { Trade, tradeErrorMessage, TradeService } from '../../core/social/trade.service';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { DuelsTabComponent } from './duels-tab.component';
import { MarketTabComponent } from './market-tab.component';
import { TradesInboxComponent } from './trades-inbox.component';
import { computePoints, totalsOf } from '../../core/economy/points';
import { POINT_GAMES, SOCIAL_GAMES, storeSocialGame, storedSocialGame } from './social-game';
import { timeAgo, TimeAgoPipe } from '../../shared/pipes/time-ago.pipe';
import { CollectionService } from '../../core/collection/collection.service';
import { todayKey } from '../../core/economy/daily';
import { PulledCardRecord } from '../../core/models';
import { CardInfoService, euros, PriceFile } from '../../core/data/card-info.service';
import { bestByValue, pullPrice, valueKey, ValuedPull } from '../../core/social/card-value';
import { TradeDraftService } from '../../core/social/trade-draft.service';
import { weekStart } from '../../core/economy/challenges';
import { SEASON, seasonStartMs } from '../../core/economy/season';
import {
  Duel,
  extrasErrorMessage,
  ReactionKind,
  ReactionSummary,
  SocialExtrasService,
} from '../../core/social/extras.service';
import {
  avatarTier,
  buildFeed,
  GradedPost,
  deltaText,
  FeedFilter,
  filterFeed,
  GoldenPost,
  isOnline,
  RankMemory,
  rankDeltas,
} from './social-feed';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../shared/pipes/is-vinyl.pipe';
import { GRADE_WORDS, clampGrade, formatCert } from '../../core/grading/grading';
import { GradingService } from '../../core/grading/grading.service';
import { GradedSlabThumbComponent } from '../../shared/components/graded-slab/graded-slab-thumb.component';
import { uniqueTotal } from '../../core/collection/shared-cards';

type Tab = 'muro' | 'ranking' | 'cambios' | 'duelos' | 'mercadillo';
type Period = 'week' | 'season' | 'all' | 'today';
type Metric = 'points' | 'unique' | 'completed' | 'best';

/** `?tab=` → pestaña. "hoy" es el ranking del sobre del día y "amigos" abre el muro con el selector de amigo. */
const TAB_PARAM: Record<string, Tab> = {
  muro: 'muro',
  ranking: 'ranking',
  hoy: 'ranking',
  cambios: 'cambios',
  duelos: 'duelos',
  mercadillo: 'mercadillo',
  amigos: 'muro',
};

/** Reacciones del muro (iconos SVG). En la BD siguen siendo 'fire' y 'cry'. */
const FEED_REACTIONS: readonly { id: ReactionKind; label: string; d: string }[] = [
  { id: 'fire', label: 'Fuego', d: 'M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z' },
  { id: 'cry', label: 'Envidia', d: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z' },
];

const RANK_KEY = 'tb-social-rank';

export interface RankedRow extends LeaderboardRow {
  best: BestPull | null;
  /** % de las cartas del juego. */
  pct: number;
  /** Expansiones completas. */
  completed: number;
  /** Cartas distintas del juego elegido. */
  gameUnique: number;
  /** Puntos totales (todos los juegos, points.ts). */
  points: number;
  /** Valor de la métrica elegida (para ordenar y mostrar). */
  value: number;
}

/** Fila del ranking ya lista para pintar (podio y lista). */
export interface BoardRow {
  id: string;
  username: string;
  value: string;
  unit: string;
  sub: string;
  thumb: PulledCardRecord | null;
}

@Component({
  selector: 'app-social-page',
  imports: [GradedSlabThumbComponent, VinylComponent, IsVinylPipe, DropdownComponent, RouterLink, RarityLabelPipe, TimeAgoPipe, TradesInboxComponent, DuelsTabComponent, MarketTabComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social.page.html',
  styleUrl: './social.page.scss',
})
export class SocialPage {
  private readonly social = inject(SocialService);
  private readonly catalog = inject(CatalogService);
  protected readonly auth = inject(AuthService);
  protected readonly trades = inject(TradeService);
  protected readonly extras = inject(SocialExtrasService);
  protected readonly collection = inject(CollectionService);
  private readonly router = inject(Router);
  private readonly cardInfo = inject(CardInfoService);

  /** Query param `?tab=cambios|duelos|ranking|hoy|mercadillo|amigos`. */
  readonly tabParam = input<string>(undefined, { alias: 'tab' });
  /** Repetidas del inventario esperando a que elijas a quién ofrecérselas. */
  protected readonly tradeDraft = inject(TradeDraftService).draft;
  protected readonly tab = linkedSignal<Tab>(() => TAB_PARAM[this.tabParam() ?? ''] ?? 'muro');
  protected readonly period = linkedSignal<Period>(() => (this.tabParam() === 'hoy' ? 'today' : 'week'));
  /** Selector de amigo para proponer un cambio o retar (hoja/diálogo). */
  protected readonly pick = linkedSignal<'trade' | 'duel' | null>(() => (this.tabParam() === 'amigos' ? 'trade' : null));
  protected readonly feedFilter = signal<FeedFilter>('all');
  protected readonly friendQuery = signal('');

  protected readonly REACTIONS = FEED_REACTIONS;
  protected readonly seasonName = SEASON.name;
  protected readonly avatarTier = avatarTier;
  protected readonly deltaText = deltaText;

  constructor() {
    // Carga los cambios en segundo plano para el contador de pendientes.
    void this.trades.load().catch(() => undefined);
    // Tiempo real: lo que pasa (sobres, fundidas, cambios, duelos, mercadillo) aparece solo, sin recargar.
    const stop = this.social.live(
      [
        { table: 'pack_openings' },
        { table: 'golden_cards', event: '*' },
        { table: 'trades', event: '*' },
        { table: 'duels', event: '*' },
        { table: 'market_listings', event: '*' },
      ],
      (tables) => {
        if (tables.has('pack_openings') || tables.has('golden_cards')) this.activity.reload();
        if (tables.has('golden_cards')) this.golden.reload();
        if (tables.has('pack_openings')) this.graded.reload();
        if (tables.has('duels')) {
          this.duels.reload();
          this.duelsTab()?.reload();
        }
        if (tables.has('market_listings') && this.tab() === 'mercadillo') this.marketTab()?.reload();
        if (tables.has('trades')) void this.trades.load().catch(() => undefined);
      },
    );
    inject(DestroyRef).onDestroy(stop);
    // Guarda el orden visto para calcular subidas y bajadas otro día.
    effect(() => {
      const writes = [this.boardDeltas(), this.weekDeltas()].filter((w) => w !== null);
      if (!writes.length) return;
      const mem = { ...this.rankMem };
      for (const w of writes) mem[w.key] = w.next;
      try {
        localStorage.setItem(RANK_KEY, JSON.stringify(mem));
      } catch {
        /* sin almacenamiento: no hay flechas */
      }
    });
  }

  @HostListener('document:keydown.escape')
  protected onEsc(): void {
    this.pick.set(null);
  }

  protected setTab(t: Tab): void {
    this.tab.set(t);
    this.pick.set(null);
    // La pestaña va en la URL: así el menú marca Cambios / Duelos / Mercadillo y se puede volver atrás.
    void this.router.navigate([], { queryParams: { tab: t === 'muro' ? null : t }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  // ── Ranking: juego y métrica (vista "Siempre") ──
  protected readonly metric = signal<Metric>('points');
  protected readonly games = SOCIAL_GAMES;
  protected readonly game = signal<GameId>(storedSocialGame());
  protected readonly gameName = computed(() => SOCIAL_GAMES.find((g) => g.id === this.game())?.name ?? '');

  protected setGame(id: GameId): void {
    this.game.set(id);
    storeSocialGame(id);
  }
  protected readonly gameDropdown: DropdownOption[] = SOCIAL_GAMES.map((g) => ({ value: g.id, label: g.name }));
  protected readonly metricDropdown: DropdownOption[] = [
    { value: 'points', label: 'Puntos' },
    { value: 'unique', label: 'Cartas distintas' },
    { value: 'completed', label: 'Expansiones completas' },
    { value: 'best', label: 'Mejor carta' },
  ];
  protected setMetric(value: string): void {
    this.metric.set(value as Metric);
  }

  // ── Muro ──
  protected readonly activity = resource({ loader: () => this.social.activity() });

  /** Precio de la carta de cada tirada (por id de sobre). */
  private readonly pullPrices = resource({
    params: () => this.activity.value(),
    loader: async ({ params: items }) => {
      const out = new Map<number, number | null>();
      const byGame = new Map<GameId, string[]>();
      for (const a of items) byGame.set(a.gameId, [...(byGame.get(a.gameId) ?? []), a.expansionId]);
      const files = new Map<string, PriceFile | null>();
      for (const [game, ids] of byGame) {
        for (const [id, f] of await this.priceFiles(game, ids)) files.set(`${game}/${id}`, f);
      }
      for (const a of items) out.set(a.id, pullPrice(a.card, files.get(`${a.gameId}/${a.expansionId}`)));
      return out;
    },
  });
  protected priceOf(openingId: number): number | null {
    return this.pullPrices.value()?.get(openingId) ?? null;
  }

  /** Fundidas recientes con los datos de su carta. */
  private readonly golden = resource({
    loader: async (): Promise<GoldenPost[]> => {
      const rows = await this.social.recentGolden();
      const posts = await Promise.all(
        rows.map(async (r) => {
          const [cards, exp] = await Promise.all([
            this.catalog.cards(r.gameId, r.expansionId).catch(() => []),
            this.catalog.expansion(r.gameId, r.expansionId).catch(() => undefined),
          ]);
          const card = cards.find((c) => c.id === r.cardId);
          if (!card) return null;
          return {
            user: r.user,
            cardId: r.cardId,
            name: card.name,
            rarity: card.rarity,
            tier: this.catalog.adapter(r.gameId).rarityTier(card.rarity),
            imageSmall: card.imageSmall,
            expansionName: exp?.name ?? '',
            createdAt: r.createdAt,
            stars: r.stars,
          } satisfies GoldenPost;
        }),
      );
      return posts.filter((p) => p !== null);
    },
  });

  /** 9 y 10 revelados recientes (migración `*_grading_social.sql`; sin ella, nada). */
  protected readonly graded = resource({
    loader: async (): Promise<GradedPost[]> => {
      const rows = await this.extras.gradedFeed();
      const posts = await Promise.all(
        rows.map(async (r) => {
          const [cards, exp] = await Promise.all([
            this.catalog.cards(r.gameId, r.expansionId).catch(() => []),
            this.catalog.expansion(r.gameId, r.expansionId).catch(() => undefined),
          ]);
          const card = cards.find((c) => c.id === r.cardId);
          if (!card) return null;
          return {
            id: r.id,
            user: r.user,
            cardId: r.cardId,
            gameId: r.gameId,
            expansionId: r.expansionId,
            name: card.name,
            rarity: card.rarity,
            tier: this.catalog.adapter(r.gameId).rarityTier(card.rarity),
            imageSmall: card.imageSmall,
            expansionName: exp?.name ?? '',
            grade: r.grade,
            cert: r.cert,
            revealedAt: r.revealedAt,
          } satisfies GradedPost;
        }),
      );
      return posts.filter((p) => p !== null);
    },
  });
  private readonly gradingService = inject(GradingService);
  protected gradeWord(n: number): string {
    return GRADE_WORDS[clampGrade(n)].toUpperCase();
  }
  protected readonly cert = formatCert;
  /** Abre la funda del muro (solo para mirarla). */
  protected viewGraded(p: GradedPost): void {
    this.gradingService.view(
      {
        id: p.id,
        cardId: p.cardId,
        gameId: p.gameId,
        expansionId: p.expansionId,
        cert: p.cert,
        express: false,
        price: 0,
        createdAt: p.revealedAt,
        readyAt: p.revealedAt,
        revealedAt: p.revealedAt,
        grade: clampGrade(p.grade),
      },
      this.isMe(p.user.id) ? null : p.user.username,
    );
  }

  private readonly duelsTab = viewChild(DuelsTabComponent);
  private readonly marketTab = viewChild(MarketTabComponent);
  protected readonly duels = resource({
    params: () => (this.tab() === 'muro' || this.tab() === 'duelos' ? true : undefined),
    loader: () => this.extras.duels(),
  });

  protected readonly feed = computed(() =>
    buildFeed(
      this.activity.value() ?? [],
      this.golden.value() ?? [],
      this.trades.trades(),
      this.duels.value() ?? [],
      this.auth.user()?.id,
      this.graded.hasValue() ? this.graded.value() : [],
    ),
  );
  protected readonly shownFeed = computed(() => filterFeed(this.feed(), this.feedFilter()));

  /** Retos que te han hecho y aún no has jugado. */
  protected readonly duelsForMe = computed(() =>
    (this.duels.value() ?? []).filter((d) => d.status === 'pending' && !this.isMe(d.challenger.id) && d.opponentScore === null),
  );
  /** Duelos que esperan algo de ti (contador de la pestaña). */
  protected readonly duelsWaiting = computed(
    () => (this.duels.value() ?? []).filter((d) => d.status === 'pending' && this.myScore(d) === null).length,
  );
  protected readonly firstPendingTrade = computed(
    () => this.trades.trades().find((t) => t.status === 'pending' && this.isMe(t.to.id)) ?? null,
  );

  // ── Reacciones ──
  private readonly reactionsRes = resource({
    params: () => (this.activity.value() ?? []).map((a) => a.id),
    loader: ({ params }) => this.extras.reactions(params),
  });
  /** Reacciones con los cambios locales (al tocar se ve al momento). */
  protected readonly reactions = linkedSignal<Map<number, ReactionSummary>>(() => this.reactionsRes.value() ?? new Map());

  protected reactionOf(openingId: number): ReactionSummary {
    return this.reactions().get(openingId) ?? { counts: {}, mine: new Set() };
  }

  protected async react(openingId: number, kind: ReactionKind): Promise<void> {
    const cur = this.reactionOf(openingId);
    const on = !cur.mine.has(kind);
    const mine = new Set(cur.mine);
    if (on) mine.add(kind);
    else mine.delete(kind);
    const counts = { ...cur.counts, [kind]: Math.max(0, (cur.counts[kind] ?? 0) + (on ? 1 : -1)) };
    const apply = (s: ReactionSummary) => this.reactions.update((m) => new Map(m).set(openingId, s));
    apply({ counts, mine });
    try {
      await this.extras.react(openingId, kind, on);
    } catch {
      apply(cur);
    }
  }

  // ── Cambios y duelos desde el muro ──
  protected readonly feedBusy = signal<string | null>(null);
  protected readonly feedMsg = signal<string | null>(null);

  protected async respondTrade(t: Trade, accept: boolean): Promise<void> {
    this.feedBusy.set(`t${t.id}`);
    this.feedMsg.set(null);
    try {
      await this.trades.respond(t.id, accept);
    } catch (err) {
      this.feedMsg.set(tradeErrorMessage(err));
    } finally {
      this.feedBusy.set(null);
    }
  }

  protected tradeSummary(t: Trade): string {
    const n = (lines: Trade['offer']) => lines.reduce((s, l) => s + l.qty, 0);
    const give = n(t.request);
    const get = n(t.offer);
    return `te pide ${give} ${give === 1 ? 'carta' : 'cartas'} y te da ${get}`;
  }

  protected openDuel(d: Duel): void {
    void this.router.navigate(['/', d.gameId, d.expansionId, 'open'], { queryParams: { modo: 'duelo', duelo: d.id } });
  }
  protected readonly duelMsg = signal<string | null>(null);
  protected async decline(d: Duel): Promise<void> {
    try {
      await this.extras.declineDuel(d.id);
      this.duels.reload();
    } catch (err) {
      this.duelMsg.set(extrasErrorMessage(err));
    }
  }
  protected myScore(d: Duel): number | null {
    return d.challenger.id === this.auth.user()?.id ? d.challengerScore : d.opponentScore;
  }
  protected theirScore(d: Duel): number | null {
    return d.challenger.id === this.auth.user()?.id ? d.opponentScore : d.challengerScore;
  }
  protected rival(d: Duel): string {
    return d.challenger.id === this.auth.user()?.id ? d.opponent.username : d.challenger.username;
  }
  protected duelResult(d: Duel): 'win' | 'lose' | 'tie' {
    const a = this.myScore(d) ?? 0;
    const b = this.theirScore(d) ?? 0;
    return a > b ? 'win' : a < b ? 'lose' : 'tie';
  }
  /** Estado de un duelo para la pastilla. */
  protected duelBadge(d: Duel): { text: string; kind: 'alert' | 'ok' | 'muted' } {
    if (d.status === 'declined') return { text: 'Rechazado', kind: 'muted' };
    if (d.status === 'done') {
      const r = this.duelResult(d);
      return r === 'win' ? { text: 'Victoria', kind: 'ok' } : r === 'lose' ? { text: 'Derrota', kind: 'muted' } : { text: 'Empate', kind: 'muted' };
    }
    if (this.myScore(d) === null) return { text: this.isMe(d.challenger.id) ? 'Te toca' : 'Nuevo', kind: 'alert' };
    return { text: 'Enviado', kind: 'muted' };
  }

  // ── Precios ──
  protected eur(n: number): string {
    return euros(n);
  }

  /** Precios de las expansiones implicadas (null si el juego no tiene). */
  private async priceFiles(gameId: GameId, expansionIds: Iterable<string>): Promise<Map<string, PriceFile | null>> {
    const ids = [...new Set(expansionIds)];
    const files = await Promise.all(ids.map((id) => this.cardInfo.prices(gameId, id).catch(() => null)));
    return new Map(ids.map((id, i) => [id, files[i]]));
  }

  // ── Sobre del día (ranking "Hoy") ──
  protected readonly today = todayKey();
  protected readonly daily = resource({
    params: () => (this.tab() === 'ranking' && this.period() === 'today' ? this.today : undefined),
    loader: async ({ params }) => {
      const entries = await this.extras.daily(params!);
      const rows = await Promise.all(
        entries.map(async (d) => {
          const files = await this.priceFiles(d.gameId, [d.expansionId]);
          const best = bestByValue(d.cards.map((card) => ({ card, expansionId: d.expansionId })), files);
          return { ...d, best: best?.card as PulledCardRecord | undefined, price: best?.price ?? null, key: best ? valueKey(best) : -1 };
        }),
      );
      return rows.sort((a, b) => b.key - a.key || a.openedAt - b.openedAt);
    },
  });

  /** "Mejor carta" por valor: la que más vale de cada usuario en el juego elegido (si no hay precios, la más rara). */
  private readonly valueBest = resource({
    params: () => (this.tab() === 'ranking' && this.period() === 'all' && this.metric() === 'best' ? this.game() : undefined),
    loader: async ({ params: game }) => {
      const top = await this.social.topPulls(game!);
      const files = await this.priceFiles(game!, top.map((t) => t.expansionId));
      const byUser = new Map<string, { card: PulledCardRecord; expansionId: string }[]>();
      for (const t of top) byUser.set(t.userId, [...(byUser.get(t.userId) ?? []), t]);
      const out = new Map<string, ValuedPull>();
      for (const [user, pulls] of byUser) {
        const best = bestByValue(pulls, files);
        if (best) out.set(user, best);
      }
      return out;
    },
  });

  // ── Ranking ──
  /** Títulos del pase de temporada (junto al nombre). */
  protected readonly titles = resource({ loader: () => this.extras.titles() });
  protected titleOf(id: string): string | null {
    return this.titles.value()?.get(id) ?? null;
  }

  /** Datos de todos (perfiles, cartas, rarezas): ranking "Siempre", amigos y puntos. */
  protected readonly board = resource({
    loader: async () => {
      const [rows, counts, tiers, allExpansions, challengePoints] = await Promise.all([
        this.social.leaderboard(),
        this.social.expansionCounts(),
        // Si tarda demasiado (sin la migración *_social_speed.sql), los puntos salen sin el extra por rareza en vez
        // de tumbar el ranking y los amigos.
        this.social.tierCounts().catch(() => new Map()),
        Promise.all(POINT_GAMES.map((g) => this.catalog.expansions(g.id).catch(() => []))),
        this.extras.challengePoints().catch(() => new Map<string, number>()),
      ]);
      return { rows, counts, tiers, totals: totalsOf(allExpansions.flat()), challengePoints };
    },
  });

  /**
   * Mejor carta (por rareza) de cada uno, aparte: con muchos sobres `social_best_pulls` supera el tiempo máximo del
   * servidor (8 s) y no debe frenar ni tumbar el ranking ni los amigos. Solo hace falta en "Siempre · Mejor carta".
   */
  private readonly bestPulls = resource({
    params: () => (this.tab() === 'ranking' && this.period() === 'all' && this.metric() === 'best' ? true : undefined),
    loader: () => this.social.bestPulls().catch(() => [] as BestPull[]),
  });

  /** Cartas nuevas de cada uno esta semana o esta temporada. En el muro se carga la semana (ranking del ordenador). */
  private readonly periodCounts = resource({
    params: () => {
      if (!this.board.hasValue()) return undefined;
      const p = this.tab() === 'muro' ? 'week' : this.tab() === 'ranking' ? this.period() : null;
      if (p !== 'week' && p !== 'season') return undefined;
      return { period: p, ids: this.board.value().rows.map((r) => r.id) };
    },
    loader: async ({ params }) => ({
      period: params.period,
      counts: await this.social.newCardsSince(params.ids, params.period === 'week' ? weekStart().getTime() : seasonStartMs()),
    }),
  });

  /** Expansiones del juego elegido (para % y expansiones completas). */
  private readonly expansions = resource({
    params: () => this.game(),
    loader: ({ params }) => this.catalog.expansions(params),
  });

  protected readonly ranked = computed<RankedRow[]>(() => {
    if (!this.board.hasValue()) return [];
    const { rows, counts, tiers, totals: allTotals, challengePoints } = this.board.value();
    const best = this.bestPulls.value() ?? [];
    const socialGames = new Set<string>(POINT_GAMES.map((g) => g.id));
    const game = this.game();
    const expansions = this.expansions.value() ?? [];
    const totals = new Map(expansions.map((e) => [e.id, e.totalCards]));
    const gameTotal = uniqueTotal(game, expansions);
    const metric = this.metric();
    return rows
      .map((r) => {
        const mine = counts.filter((c: ExpansionCount) => c.userId === r.id && c.gameId === game);
        const completed = mine.filter((c) => c.uniqueCards >= (totals.get(c.expansionId) ?? Infinity)).length;
        const unique = mine.reduce((n, c) => n + c.uniqueCards, 0);
        const byValue = metric === 'best' ? this.valueBest.value()?.get(r.id) : undefined;
        const fallback = best.find((x) => x.userId === r.id && x.gameId === game) ?? null;
        // Con precios cargados, la mejor carta es la que más vale; si no (o falla la función), la más rara.
        const b = byValue && fallback ? { ...fallback, card: byValue.card } : byValue ? { userId: r.id, gameId: game, card: byValue.card, expansionName: '', openedAt: 0 } : fallback;
        const points = computePoints(
          counts.filter((c) => c.userId === r.id && socialGames.has(c.gameId)),
          allTotals,
          tiers.get(r.id) ?? {},
          challengePoints.get(r.id) ?? 0,
        ).total;
        const value =
          metric === 'points'
            ? points
            : metric === 'unique'
              ? unique
              : metric === 'completed'
                ? completed
                : byValue
                  ? valueKey(byValue)
                  : b
                    ? pullScore(b.card)
                    : -1;
        return { ...r, best: b, completed, gameUnique: unique, points, pct: gameTotal ? (unique / gameTotal) * 100 : 0, value };
      })
      .sort((a, b) => b.value - a.value || b.gameUnique - a.gameUnique || a.username.localeCompare(b.username));
  });

  /** Filas de la semana o la temporada: cartas nuevas en ese tiempo. */
  private periodRows(period: 'week' | 'season'): BoardRow[] | null {
    const res = this.periodCounts.value();
    if (!this.board.hasValue() || !res || res.period !== period) return null;
    return this.board
      .value()
      .rows.map((r) => ({ r, n: res.counts.get(r.id) ?? 0 }))
      .sort((a, b) => b.n - a.n || a.r.username.localeCompare(b.r.username))
      .map(({ r, n }) => ({
        id: r.id,
        username: r.username,
        value: n.toLocaleString('es-ES'),
        unit: n === 1 ? 'nueva' : 'nuevas',
        sub: r.lastOpenedAt ? `Último sobre ${timeAgo(r.lastOpenedAt)}` : 'Sin sobres todavía',
        thumb: null,
      }));
  }

  private allRows(): BoardRow[] {
    const metric = this.metric();
    return this.ranked().map((r) => {
      const price = metric === 'best' ? (this.valueBest.value()?.get(r.id)?.price ?? null) : null;
      const n = metric === 'points' ? r.points : metric === 'unique' ? r.gameUnique : r.completed;
      return {
        id: r.id,
        username: r.username,
        value: metric === 'best' ? (price !== null ? euros(price) : '') : n.toLocaleString('es-ES'),
        unit: metric === 'points' ? 'pts' : metric === 'unique' ? 'cartas' : metric === 'completed' ? 'completas' : '',
        sub:
          metric === 'points'
            ? `${r.uniqueCards.toLocaleString('es-ES')} cartas · todos los juegos`
            : metric === 'unique'
              ? `${this.pct(r.pct)} % de ${this.gameName()}`
              : metric === 'completed'
                ? `${r.gameUnique.toLocaleString('es-ES')} cartas distintas`
                : r.best
                  ? r.best.card.name
                  : 'Sin sobres todavía',
        thumb: metric === 'best' ? (r.best?.card ?? null) : null,
      };
    });
  }

  /** Ranking que se ve (null mientras carga la semana o la temporada). */
  protected readonly boardRows = computed<BoardRow[] | null>(() => {
    const p = this.period();
    if (p === 'today') return [];
    return p === 'all' ? this.allRows() : this.periodRows(p);
  });
  protected readonly podium = computed(() => {
    const rows = this.boardRows() ?? [];
    // Orden del podio: 2.º, 1.º, 3.º.
    return rows.length >= 3 ? [rows[1], rows[0], rows[2]].map((r, i) => ({ ...r, pos: [2, 1, 3][i] })) : [];
  });
  protected readonly restRows = computed(() => {
    const rows = this.boardRows() ?? [];
    return rows.length >= 3 ? rows.slice(3) : rows;
  });
  protected readonly restOffset = computed(() => ((this.boardRows()?.length ?? 0) >= 3 ? 3 : 0));

  protected readonly weekRows = computed(() => this.periodRows('week'));

  // ── Subidas y bajadas (respecto al último día que entraste) ──
  private readonly rankMem: Record<string, RankMemory> = readRankMemory();
  private boardKey(): string {
    const p = this.period();
    return p === 'all' ? `all/${this.metric()}/${this.metric() === 'points' ? '' : this.game()}` : p;
  }
  private readonly boardDeltas = computed(() => {
    const rows = this.boardRows();
    if (this.tab() !== 'ranking' || !rows?.length) return null;
    const key = this.boardKey();
    return { key, ...rankDeltas(this.rankMem[key], rows.map((r) => r.id), this.today) };
  });
  private readonly weekDeltas = computed(() => {
    const rows = this.weekRows();
    if (!rows?.length) return null;
    return { key: 'week', ...rankDeltas(this.rankMem['week'], rows.map((r) => r.id), this.today) };
  });
  protected deltaOf(id: string, scope: 'board' | 'week' = 'board'): number | null {
    return (scope === 'week' ? this.weekDeltas() : this.boardDeltas())?.deltas.get(id) ?? null;
  }
  protected deltaLabel(d: number | null): string {
    if (d === null) return '';
    return d > 0 ? `sube ${d}` : d < 0 ? `baja ${-d}` : 'igual';
  }

  // ── Amigos ──
  protected readonly now = Date.now();
  /** Todos menos tú: primero los que están abriendo sobres, luego por actividad reciente. */
  protected readonly friends = computed(() => {
    if (!this.board.hasValue()) return [];
    return this.board
      .value()
      .rows.filter((r) => !this.isMe(r.id))
      .map((r) => ({ ...r, online: isOnline(r.lastOpenedAt, this.now) }))
      .sort(
        (a, b) =>
          Number(b.online) - Number(a.online) || (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) || a.username.localeCompare(b.username),
      );
  });
  protected readonly filteredFriends = computed(() => {
    const q = this.friendQuery().trim().toLowerCase();
    return q ? this.friends().filter((f) => f.username.toLowerCase().includes(q)) : this.friends();
  });
  protected friendStatus(f: { online: boolean; lastOpenedAt: number | null }): string {
    if (f.online) return 'Abriendo sobres';
    return f.lastOpenedAt ? `Último sobre ${timeAgo(f.lastOpenedAt)}` : 'Sin sobres todavía';
  }
  protected readonly me = computed(() => this.auth.username() ?? 'Tú');

  protected isMe(userId: string): boolean {
    return userId === this.auth.user()?.id;
  }
  protected initial(name: string): string {
    return name.slice(0, 1).toUpperCase();
  }

  protected errorText(err: unknown): string {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión. Conéctate para ver a tus amigos.';
    return err instanceof Error && err.message ? 'No se pudo cargar. Inténtalo otra vez.' : 'No se pudo cargar.';
  }

  protected pct(value: number): string {
    return value < 0.1 && value > 0 ? '<0,1' : value.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  }
}

function readRankMemory(): Record<string, RankMemory> {
  try {
    return JSON.parse(localStorage.getItem(RANK_KEY) ?? '{}') as Record<string, RankMemory>;
  } catch {
    return {};
  }
}
