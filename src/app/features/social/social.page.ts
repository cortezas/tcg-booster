import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/data/catalog.service';
import { GameId } from '../../core/models';
import { pullScore } from '../../core/pack/pack-opener';
import { BestPull, ExpansionCount, LeaderboardRow, SocialService } from '../../core/social/social.service';
import { TradeService } from '../../core/social/trade.service';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { TradesInboxComponent } from './trades-inbox.component';
import { computePoints, totalsOf } from '../../core/economy/points';
import { POINT_GAMES, SOCIAL_GAMES, storeSocialGame, storedSocialGame } from './social-game';
import { TimeAgoPipe } from '../../shared/pipes/time-ago.pipe';
import { Router } from '@angular/router';
import { CollectionService } from '../../core/collection/collection.service';
import { todayKey } from '../../core/economy/daily';
import { PulledCardRecord } from '../../core/models';
import { CardInfoService, euros, PriceFile } from '../../core/data/card-info.service';
import { bestByValue, valueKey, ValuedPull } from '../../core/social/card-value';
import { TradeDraftService } from '../../core/social/trade-draft.service';
import {
  Duel,
  extrasErrorMessage,
  MarketListing,
  REACTIONS,
  ReactionKind,
  ReactionSummary,
  SocialExtrasService,
} from '../../core/social/extras.service';

type Tab = 'activity' | 'today' | 'ranking' | 'friends' | 'trades' | 'market' | 'duels';

const TAB_PARAM: Record<string, Tab> = { cambios: 'trades', hoy: 'today', mercadillo: 'market', duelos: 'duels', amigos: 'friends' };
type Metric = 'points' | 'unique' | 'completed' | 'best';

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

@Component({
  selector: 'app-social-page',
  imports: [RouterLink, RarityLabelPipe, TimeAgoPipe, TradesInboxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './social.page.html',
  styleUrl: './social.page.scss',
})
export class SocialPage {
  private readonly social = inject(SocialService);
  private readonly catalog = inject(CatalogService);
  protected readonly auth = inject(AuthService);

  protected readonly trades = inject(TradeService);
  /** Query param `?tab=cambios` para abrir directamente la bandeja. */
  readonly tabParam = input<string>(undefined, { alias: 'tab' });
  /** Repetidas del inventario esperando a que elijas a quién ofrecérselas. */
  protected readonly tradeDraft = inject(TradeDraftService).draft;
  protected readonly tab = linkedSignal<Tab>(() => TAB_PARAM[this.tabParam() ?? ''] ?? 'activity');

  constructor() {
    // Carga los cambios en segundo plano para el contador de pendientes.
    void this.trades.load().catch(() => undefined);
  }
  protected readonly metric = signal<Metric>('points');
  protected readonly games = SOCIAL_GAMES;
  protected readonly game = signal<GameId>(storedSocialGame());
  protected readonly gameName = computed(() => SOCIAL_GAMES.find((g) => g.id === this.game())?.name ?? '');

  protected setGame(id: GameId): void {
    this.game.set(id);
    storeSocialGame(id);
  }

  protected readonly activity = resource({ loader: () => this.social.activity() });

  // ── Extras: reacciones, sobre del día, mercadillo y duelos ──
  protected readonly extras = inject(SocialExtrasService);
  protected readonly collection = inject(CollectionService);
  private readonly router = inject(Router);
  protected readonly REACTIONS = REACTIONS;
  /** Títulos del pase de temporada (junto al nombre en el ranking y en amigos). */
  protected readonly titles = resource({ loader: () => this.extras.titles() });
  protected titleOf(id: string): string | null {
    return this.titles.value()?.get(id) ?? null;
  }

  private readonly reactionsRes = resource({
    params: () => (this.activity.value() ?? []).map((a) => a.id),
    loader: ({ params }) => this.extras.reactions(params),
  });
  /** Reacciones con los cambios locales (al tocar se ve al momento). */
  protected readonly reactions = linkedSignal<Map<number, ReactionSummary>>(() => this.reactionsRes.value() ?? new Map());

  protected reactionOf(openingId: number): ReactionSummary {
    return this.reactions().get(openingId) ?? { counts: {}, mine: new Set() };
  }

  protected async react(openingId: number, emoji: ReactionKind): Promise<void> {
    const cur = this.reactionOf(openingId);
    const on = !cur.mine.has(emoji);
    const mine = new Set(cur.mine);
    if (on) mine.add(emoji);
    else mine.delete(emoji);
    const counts = { ...cur.counts, [emoji]: Math.max(0, (cur.counts[emoji] ?? 0) + (on ? 1 : -1)) };
    const apply = (s: ReactionSummary) => this.reactions.update((m) => new Map(m).set(openingId, s));
    apply({ counts, mine });
    try {
      await this.extras.react(openingId, emoji, on);
    } catch {
      apply(cur);
    }
  }

  private readonly cardInfo = inject(CardInfoService);
  protected eur(n: number): string {
    return euros(n);
  }

  /** Precios de las expansiones implicadas (null si el juego no tiene). */
  private async priceFiles(gameId: GameId, expansionIds: Iterable<string>): Promise<Map<string, PriceFile | null>> {
    const ids = [...new Set(expansionIds)];
    const files = await Promise.all(ids.map((id) => this.cardInfo.prices(gameId, id).catch(() => null)));
    return new Map(ids.map((id, i) => [id, files[i]]));
  }

  /** Ranking del sobre del día: la carta que más vale de cada uno (por precio de mercado; si no, por rareza). */
  protected readonly today = todayKey();
  protected readonly daily = resource({
    params: () => (this.tab() === 'today' ? this.today : undefined),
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
    params: () => (this.tab() === 'ranking' && this.metric() === 'best' ? this.game() : undefined),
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

  /** Precio de la mejor carta de un usuario (ranking por valor). */
  protected bestPrice(userId: string): number | null {
    return this.valueBest.value()?.get(userId)?.price ?? null;
  }

  protected readonly market = resource({
    params: () => (this.tab() === 'market' ? true : undefined),
    loader: () => this.extras.listings(),
  });
  protected readonly marketMsg = signal<{ ok: boolean; text: string } | null>(null);
  protected readonly busyListing = signal<number | null>(null);

  protected async buy(l: MarketListing): Promise<void> {
    this.busyListing.set(l.id);
    this.marketMsg.set(null);
    try {
      await this.extras.buy(l.id);
      await this.collection.refresh();
      this.marketMsg.set({ ok: true, text: `¡Comprada! ${l.card.name} ya está en tu colección.` });
      this.market.reload();
    } catch (err) {
      this.marketMsg.set({ ok: false, text: extrasErrorMessage(err) });
    } finally {
      this.busyListing.set(null);
    }
  }

  protected async cancelListing(l: MarketListing): Promise<void> {
    this.busyListing.set(l.id);
    try {
      await this.extras.cancelListing(l.id);
      await this.collection.refresh();
      this.market.reload();
    } catch (err) {
      this.marketMsg.set({ ok: false, text: extrasErrorMessage(err) });
    } finally {
      this.busyListing.set(null);
    }
  }

  protected readonly duels = resource({
    params: () => (this.tab() === 'duels' ? true : undefined),
    loader: () => this.extras.duels(),
  });
  protected readonly duelMsg = signal<string | null>(null);

  protected myScore(d: Duel): number | null {
    return d.challenger.id === this.auth.user()?.id ? d.challengerScore : d.opponentScore;
  }
  protected theirScore(d: Duel): number | null {
    return d.challenger.id === this.auth.user()?.id ? d.opponentScore : d.challengerScore;
  }
  protected rival(d: Duel): string {
    return d.challenger.id === this.auth.user()?.id ? d.opponent.username : d.challenger.username;
  }
  protected openDuel(d: Duel): void {
    void this.router.navigate(['/', d.gameId, d.expansionId, 'open'], { queryParams: { modo: 'duelo', duelo: d.id } });
  }
  protected async decline(d: Duel): Promise<void> {
    try {
      await this.extras.declineDuel(d.id);
      this.duels.reload();
    } catch (err) {
      this.duelMsg.set(extrasErrorMessage(err));
    }
  }
  /** Puntuación de duelo → texto ("Hiper rara", etc. no lo sabemos aquí: se muestra el número). */
  protected duelResult(d: Duel): 'win' | 'lose' | 'tie' {
    const a = this.myScore(d) ?? 0;
    const b = this.theirScore(d) ?? 0;
    return a > b ? 'win' : a < b ? 'lose' : 'tie';
  }

  /** Ranking y amigos comparten datos: se cargan juntos (todos los juegos). */
  protected readonly board = resource({
    loader: async () => {
      const [rows, best, counts, tiers, allExpansions, challengePoints] = await Promise.all([
        this.social.leaderboard(),
        this.social.bestPulls(),
        this.social.expansionCounts(),
        this.social.tierCounts(),
        Promise.all(POINT_GAMES.map((g) => this.catalog.expansions(g.id).catch(() => []))),
        this.extras.challengePoints().catch(() => new Map<string, number>()),
      ]);
      return { rows, best, counts, tiers, totals: totalsOf(allExpansions.flat()), challengePoints };
    },
  });

  /** Expansiones del juego elegido (para % y expansiones completas). */
  private readonly expansions = resource({
    params: () => this.game(),
    loader: ({ params }) => this.catalog.expansions(params),
  });

  protected readonly ranked = computed<RankedRow[]>(() => {
    if (!this.board.hasValue()) return [];
    const { rows, best, counts, tiers, totals: allTotals, challengePoints } = this.board.value();
    const socialGames = new Set<string>(POINT_GAMES.map((g) => g.id));
    const game = this.game();
    const expansions = this.expansions.value() ?? [];
    const totals = new Map(expansions.map((e) => [e.id, e.totalCards]));
    const gameTotal = expansions.reduce((n, e) => n + e.totalCards, 0);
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

  /** Todos menos tú, por actividad reciente. */
  protected readonly friends = computed(() =>
    [...this.ranked()]
      .filter((r) => r.id !== this.auth.user()?.id)
      .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0) || a.username.localeCompare(b.username)),
  );

  protected isMe(userId: string): boolean {
    return userId === this.auth.user()?.id;
  }

  protected errorText(err: unknown): string {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión. Conéctate para ver a tus amigos.';
    return err instanceof Error && err.message ? 'No se pudo cargar. Inténtalo otra vez.' : 'No se pudo cargar.';
  }

  protected pct(value: number): string {
    return value < 0.1 && value > 0 ? '<0,1' : value.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  }
}
