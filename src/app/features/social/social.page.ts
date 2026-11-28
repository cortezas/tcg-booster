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

type Tab = 'activity' | 'ranking' | 'friends' | 'trades';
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
  protected readonly tab = linkedSignal<Tab>(() => (this.tabParam() === 'cambios' ? 'trades' : 'activity'));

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

  /** Ranking y amigos comparten datos: se cargan juntos (todos los juegos). */
  protected readonly board = resource({
    loader: async () => {
      const [rows, best, counts, tiers, allExpansions] = await Promise.all([
        this.social.leaderboard(),
        this.social.bestPulls(),
        this.social.expansionCounts(),
        this.social.tierCounts(),
        Promise.all(POINT_GAMES.map((g) => this.catalog.expansions(g.id).catch(() => []))),
      ]);
      return { rows, best, counts, tiers, totals: totalsOf(allExpansions.flat()) };
    },
  });

  /** Expansiones del juego elegido (para % y expansiones completas). */
  private readonly expansions = resource({
    params: () => this.game(),
    loader: ({ params }) => this.catalog.expansions(params),
  });

  protected readonly ranked = computed<RankedRow[]>(() => {
    if (!this.board.hasValue()) return [];
    const { rows, best, counts, tiers, totals: allTotals } = this.board.value();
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
        const b = best.find((x) => x.userId === r.id && x.gameId === game) ?? null;
        const points = computePoints(
          counts.filter((c) => c.userId === r.id && socialGames.has(c.gameId)),
          allTotals,
          tiers.get(r.id) ?? {},
        ).total;
        const value =
          metric === 'points'
            ? points
            : metric === 'unique'
              ? unique
              : metric === 'completed'
                ? completed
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
