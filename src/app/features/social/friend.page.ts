import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { Card, CollectionEntry, GameId, RarityTier, tierScore } from '../../core/models';
import { compareCollections, SocialService } from '../../core/social/social.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';

const GAME: GameId = 'pokemon';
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
  imports: [RouterLink, ProgressBarComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './friend.page.html',
  styleUrl: './friend.page.scss',
})
export class FriendPage {
  private readonly social = inject(SocialService);
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);

  /** Parámetro de ruta */
  readonly username = input.required<string>();

  protected readonly side = signal<Side>('get');

  protected readonly data = resource({
    params: () => this.username(),
    loader: async ({ params }) => {
      const profile = await this.social.profileByUsername(params);
      if (!profile) return null;
      const [entries, expansions] = await Promise.all([
        this.social.collectionOf(profile.id),
        this.catalog.expansions(GAME),
        this.collection.load(),
      ]);
      return { profile, entries, expansions };
    },
  });

  protected readonly comparison = computed(() =>
    this.data.value() ? compareCollections(this.collection.entries(), this.data.value()!.entries, GAME) : null,
  );

  /** Datos de carta de las repetidas a cambiar (carga solo las expansiones implicadas). */
  protected readonly trades = resource({
    params: () => this.comparison(),
    loader: async ({ params }) => {
      if (!params) return { get: [], give: [] };
      return {
        get: await this.resolve(params.theyCanGive),
        give: await this.resolve(params.youCanGive),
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
    const owned = new Map<string, number>();
    for (const e of d.entries) if (e.gameId === GAME) owned.set(e.expansionId, (owned.get(e.expansionId) ?? 0) + 1);
    return d.expansions
      .filter((e) => owned.has(e.id))
      .map((e) => ({ expansion: e, owned: owned.get(e.id)!, pct: Math.floor((owned.get(e.id)! / e.totalCards) * 100) }))
      .sort((a, b) => b.pct - a.pct || b.owned - a.owned);
  });

  protected readonly stats = computed(() => {
    const d = this.data.value();
    if (!d) return null;
    const total = d.expansions.reduce((n, e) => n + e.totalCards, 0);
    const unique = d.entries.filter((e) => e.gameId === GAME).length;
    const dupes = d.entries.reduce((n, e) => n + Math.max(0, e.count - 1), 0);
    const pct = total ? Math.floor((unique / total) * 1000) / 10 : 0;
    return { unique, dupes, pct: pct.toLocaleString('es-ES', { maximumFractionDigits: 1 }) };
  });

  private async resolve(entries: readonly CollectionEntry[]): Promise<TradeCard[]> {
    const byExp = new Map<string, CollectionEntry[]>();
    for (const e of entries) byExp.set(e.expansionId, [...(byExp.get(e.expansionId) ?? []), e]);
    const adapter = this.catalog.adapter(GAME);
    const lists = await Promise.all(
      [...byExp].map(async ([expansionId, es]) => {
        const cards = await this.catalog.cards(GAME, expansionId).catch(() => [] as Card[]);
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
