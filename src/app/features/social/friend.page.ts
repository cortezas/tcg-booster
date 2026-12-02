import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { Router } from '@angular/router';
import { extrasErrorMessage, SocialExtrasService } from '../../core/social/extras.service';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { Card, CollectionEntry, GameId, RarityTier, tierScore } from '../../core/models';
import { tradeBalance } from '../../core/social/trade-balance';
import { compareCollections, SocialService } from '../../core/social/social.service';
import { lineFrom, tradeErrorMessage, TradeService } from '../../core/social/trade.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { computePoints, countsFromEntries, totalsOf } from '../../core/economy/points';
import { POINT_GAMES, SOCIAL_GAMES, storeSocialGame, storedSocialGame } from './social-game';
import { TradeDraftService } from '../../core/social/trade-draft.service';

type Side = 'get' | 'give';

interface TradeCard {
  card: Card;
  tier: RarityTier;
  /** Copias que tiene quien la da. */
  count: number;
}

/** Perfil de un amigo: comparar colecciones (para cambiar repetidas) y ver su colección. */
@Component({
  selector: 'app-friend-page',
  imports: [DropdownComponent, RouterLink, ProgressBarComponent, RarityLabelPipe, HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './friend.page.html',
  styleUrl: './friend.page.scss',
})
export class FriendPage {
  private readonly social = inject(SocialService);
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly tradesApi = inject(TradeService);

  /** Parámetro de ruta */
  readonly username = input.required<string>();
  /** `?retar=1` (desde Social → Retar a un amigo): abre el reto al entrar. */
  readonly retar = input<string>();

  protected readonly side = signal<Side>('get');
  protected readonly games = SOCIAL_GAMES;
  protected readonly game = signal<GameId>(storedSocialGame());

  protected setGame(id: GameId): void {
    if (id === this.game()) return;
    this.game.set(id);
    storeSocialGame(id);
    // Lo elegido para cambiar era del otro juego.
    this.requestIds.set(new Set());
    this.offerIds.set(new Set());
    this.proposeMsg.set(null);
  }

  /** Tiempo real: si el amigo abre sobres mientras miras su perfil, sus cartas nuevas aparecen solas (cada 8 s como mucho). */
  private readonly _live = (() => {
    const destroy = inject(DestroyRef);
    let stop: (() => void) | null = null;
    const friendId = computed(() => this.data.value()?.profile.id ?? null);
    effect(() => {
      const id = friendId();
      stop?.();
      stop = id ? this.social.live([{ table: 'pack_openings', filter: `user_id=eq.${id}` }], () => this.data.reload(), 8000) : null;
    });
    destroy.onDestroy(() => stop?.());
  })();

  protected readonly data = resource({
    params: () => this.username(),
    loader: async ({ params }) => {
      const profile = await this.social.profileByUsername(params);
      if (!profile) return null;
      const [entries, tiers, allExpansions, , challengePoints, binder] = await Promise.all([
        this.social.collectionOf(profile.id),
        this.social.tierCounts().catch(() => new Map()),
        Promise.all(POINT_GAMES.map((g) => this.catalog.expansions(g.id).catch(() => []))),
        this.collection.load(),
        this.extras.challengePoints().catch(() => new Map<string, number>()),
        this.extras.binderOf(profile.id).catch(() => []),
      ]);
      const socialGames = new Set<string>(POINT_GAMES.map((g) => g.id));
      // Puntos totales (todos los juegos), igual que en el ranking.
      const points = computePoints(
        countsFromEntries(entries.filter((e) => socialGames.has(e.gameId))),
        totalsOf(allExpansions.flat()),
        tiers.get(profile.id) ?? {},
        challengePoints.get(profile.id) ?? 0,
      );
      // Su top 9, con los datos de cada carta.
      const binderCards: { card: Card; tier: RarityTier; gameId: GameId; expansionId: string }[] = [];
      for (const b of binder) {
        const card = (await this.catalog.cards(b.gameId, b.expansionId).catch(() => [] as Card[])).find((c) => c.id === b.cardId);
        if (card) binderCards.push({ card, tier: this.catalog.adapter(b.gameId).rarityTier(card.rarity), gameId: b.gameId, expansionId: b.expansionId });
      }
      return { profile, entries, points, binderCards };
    },
  });

  private readonly expansions = resource({
    params: () => this.game(),
    loader: ({ params }) => this.catalog.expansions(params),
  });

  // ── Duelo ──
  protected readonly extras = inject(SocialExtrasService);

  private readonly router = inject(Router);
  protected readonly duelOpen = linkedSignal(() => !!this.retar());
  protected readonly duelExpansion = signal<string>('');
  protected readonly duelBusy = signal(false);
  protected readonly duelMsg = signal<string | null>(null);
  /** Expansiones del juego elegido, de la más nueva a la más vieja (para elegir la del duelo). */
  protected readonly duelDropdown = computed((): DropdownOption[] => this.duelOptions().map((e) => ({ value: e.id, label: e.name })));
  protected readonly duelOptions = computed(() =>
    [...(this.expansions.value() ?? [])].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)),
  );

  protected async challenge(): Promise<void> {
    const d = this.data.value();
    const exp = this.duelOptions().find((e) => e.id === (this.duelExpansion() || this.duelOptions()[0]?.id));
    if (!d || !exp) return;
    this.duelBusy.set(true);
    this.duelMsg.set(null);
    try {
      const duel = await this.extras.createDuel(d.profile.id, this.game(), exp.id, exp.name);
      void this.router.navigate(['/', this.game(), exp.id, 'open'], { queryParams: { modo: 'duelo', duelo: duel.id } });
    } catch (err) {
      this.duelMsg.set(extrasErrorMessage(err));
    } finally {
      this.duelBusy.set(false);
    }
  }

  protected readonly comparison = computed(() =>
    this.data.value() ? compareCollections(this.collection.entries(), this.data.value()!.entries, this.game()) : null,
  );

  /** Datos de carta de las repetidas a cambiar (carga solo las expansiones implicadas). */
  protected readonly trades = resource({
    params: () => ({ cmp: this.comparison(), game: this.game() }),
    loader: async ({ params: { cmp, game } }) => {
      if (!cmp) return { get: [], give: [] };
      return {
        get: await this.resolve(game, cmp.theyCanGive),
        give: await this.resolve(game, cmp.youCanGive),
      };
    },
  });

  protected readonly current = computed(() => {
    const t = this.trades.value();
    return t ? (this.side() === 'get' ? t.get : t.give) : [];
  });

  /** Expansiones que tiene empezadas, de más a menos completas. */
  protected readonly progress = computed(() => {
    const d = this.data.value();
    if (!d) return [];
    const game = this.game();
    const owned = new Map<string, number>();
    for (const e of d.entries) if (e.gameId === game) owned.set(e.expansionId, (owned.get(e.expansionId) ?? 0) + 1);
    return (this.expansions.value() ?? [])
      .filter((e) => owned.has(e.id))
      .map((e) => ({ expansion: e, owned: owned.get(e.id)!, pct: Math.floor((owned.get(e.id)! / e.totalCards) * 100) }))
      .sort((a, b) => b.pct - a.pct || b.owned - a.owned);
  });

  protected readonly stats = computed(() => {
    const d = this.data.value();
    if (!d) return null;
    const total = (this.expansions.value() ?? []).reduce((n, e) => n + e.totalCards, 0);
    const mine = d.entries.filter((e) => e.gameId === this.game());
    const unique = mine.length;
    const dupes = mine.reduce((n, e) => n + Math.max(0, e.count - 1), 0);
    const pct = total ? Math.floor((unique / total) * 1000) / 10 : 0;
    return { unique, dupes, pct: pct.toLocaleString('es-ES', { maximumFractionDigits: 1 }) };
  });

  // ── Proponer intercambio (1 copia de cada carta elegida) ──
  /** Cartas suyas que pides (de "Te puede dar"). */
  protected readonly requestIds = signal<ReadonlySet<string>>(new Set());
  /** Repetidas tuyas que ofreces (de "Le puedes dar"). */
  protected readonly offerIds = signal<ReadonlySet<string>>(new Set());
  protected readonly proposing = signal(false);
  protected readonly proposeMsg = signal<{ ok: boolean; text: string } | null>(null);

  /** Repetidas elegidas en el inventario ("Ofrecer en un cambio"): salen ya marcadas en "Le puedes dar". */
  private readonly draft = (() => {
    const d = inject(TradeDraftService).take();
    if (d && SOCIAL_GAMES.some((g) => g.id === d.gameId)) {
      this.game.set(d.gameId);
      this.offerIds.set(new Set(d.cardIds));
      this.side.set('give');
    }
    return d;
  })();

  protected isSelected(id: string): boolean {
    return (this.side() === 'get' ? this.requestIds() : this.offerIds()).has(id);
  }

  protected toggle(id: string): void {
    const target = this.side() === 'get' ? this.requestIds : this.offerIds;
    target.update((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    this.proposeMsg.set(null);
  }

  protected readonly selectionCount = computed(() => this.requestIds().size + this.offerIds().size);

  /** Equilibrio del cambio: lo que pides no puede valer más del doble de lo que das (ver trade-balance.ts). */
  protected readonly balance = computed(() => {
    const t = this.trades.value();
    if (!t) return null;
    const tiersOf = (list: TradeCard[], ids: ReadonlySet<string>) => list.filter((c) => ids.has(c.card.id)).map((c) => c.tier);
    return tradeBalance(tiersOf(t.give, this.offerIds()), tiersOf(t.get, this.requestIds()));
  });

  protected async propose(): Promise<void> {
    const d = this.data.value();
    const t = this.trades.value();
    if (!d || !t || this.proposing()) return;
    if (this.balance()?.ok === false) {
      this.proposeMsg.set({ ok: false, text: 'Cambio desequilibrado: pides cartas mucho mejores de las que das. Añade alguna de nivel parecido.' });
      return;
    }
    const pick = (list: TradeCard[], ids: ReadonlySet<string>) =>
      list.filter((c) => ids.has(c.card.id)).map((c) => lineFrom(c.card, c.tier));
    this.proposing.set(true);
    this.proposeMsg.set(null);
    try {
      await this.tradesApi.propose(d.profile.id, pick(t.give, this.offerIds()), pick(t.get, this.requestIds()));
      this.requestIds.set(new Set());
      this.offerIds.set(new Set());
      this.proposeMsg.set({ ok: true, text: `Propuesta enviada a ${d.profile.username}. La verás en Social → Cambios.` });
    } catch (err) {
      this.proposeMsg.set({ ok: false, text: tradeErrorMessage(err) });
    } finally {
      this.proposing.set(false);
    }
  }

  private async resolve(game: GameId, entries: readonly CollectionEntry[]): Promise<TradeCard[]> {
    const byExp = new Map<string, CollectionEntry[]>();
    for (const e of entries) byExp.set(e.expansionId, [...(byExp.get(e.expansionId) ?? []), e]);
    const adapter = this.catalog.adapter(game);
    const lists = await Promise.all(
      [...byExp].map(async ([expansionId, es]) => {
        const cards = await this.catalog.cards(game, expansionId).catch(() => [] as Card[]);
        const byId = new Map(cards.map((c) => [c.id, c]));
        return es
          .map((e) => ({ e, card: byId.get(e.cardId) }))
          .filter((x): x is { e: CollectionEntry; card: Card } => !!x.card)
          .map(({ e, card }) => ({ card, tier: adapter.rarityTier(card.rarity), count: e.count }));
      }),
    );
    // Las más valiosas primero.
    return lists.flat().sort((a, b) => tierScore(b.tier) - tierScore(a.tier) || a.card.name.localeCompare(b.card.name));
  }

  protected errorText(): string {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión. Conéctate para ver su colección.';
    return 'Inténtalo otra vez en un momento.';
  }
}
