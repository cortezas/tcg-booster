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
import { TimeAgoPipe } from '../../shared/pipes/time-ago.pipe';

type Tab = 'activity' | 'ranking' | 'friends' | 'trades';
type Metric = 'unique' | 'completed' | 'best';

export interface RankedRow extends LeaderboardRow {
  best: BestPull | null;
  /** % de las cartas del juego. */
  pct: number;
  /** Expansiones completas. */
  completed: number;
  /** Valor de la métrica elegida (para ordenar y mostrar). */
  value: number;
}

/** Juego del que se calcula el ranking (por ahora el único activo). */
const GAME: GameId = 'pokemon';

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
  protected readonly metric = signal<Metric>('unique');

  protected readonly activity = resource({ loader: () => this.social.activity() });

  /** Ranking y amigos comparten datos: se cargan juntos. */
  protected readonly board = resource({
    loader: async () => {
      const [rows, best, counts, expansions] = await Promise.all([
        this.social.leaderboard(),
        this.social.bestPulls(),
        this.social.expansionCounts(),
        this.catalog.expansions(GAME),
      ]);
      return { rows, best, counts, expansions };
    },
  });

  protected readonly ranked = computed<RankedRow[]>(() => {
    if (!this.board.hasValue()) return [];
    const { rows, best, counts, expansions } = this.board.value();
    const totals = new Map(expansions.map((e) => [e.id, e.totalCards]));
    const gameTotal = expansions.reduce((n, e) => n + e.totalCards, 0);
    const metric = this.metric();
    return rows
      .map((r) => {
        const mine = counts.filter((c: ExpansionCount) => c.userId === r.id && c.gameId === GAME);
        const completed = mine.filter((c) => c.uniqueCards >= (totals.get(c.expansionId) ?? Infinity)).length;
        const unique = mine.reduce((n, c) => n + c.uniqueCards, 0);
        const b = best.find((x) => x.userId === r.id) ?? null;
        const value =
          metric === 'unique' ? r.uniqueCards : metric === 'completed' ? completed : b ? pullScore(b.card) : -1;
        return { ...r, best: b, completed, pct: gameTotal ? (unique / gameTotal) * 100 : 0, value };
      })
      .sort((a, b) => b.value - a.value || b.uniqueCards - a.uniqueCards || a.username.localeCompare(b.username));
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
