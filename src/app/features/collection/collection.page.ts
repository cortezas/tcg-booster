import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { Card, CollectionEntry, GameId, RARITY_TIER_ORDER, RarityTier, tierScore } from '../../core/models';
import { SocialService } from '../../core/social/social.service';
import { CardInfoService, euros } from '../../core/data/card-info.service';
import { duplicatesOf } from '../../core/economy/dust';

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'binder' ? 'binder' : 'grid';
  } catch {
    return 'grid';
  }
}
import { CardDetailComponent } from './components/card-detail.component';
import { CraftSheetComponent } from './components/craft-sheet.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { SeriesLabelPipe } from '../../shared/pipes/series-label.pipe';

type OwnershipFilter = 'all' | 'owned' | 'missing' | 'fav' | 'wish';
type ViewMode = 'grid' | 'binder';

/** Cartas por página de la carpeta (3×3, como las de verdad). */
export const BINDER_PAGE = 9;
const VIEW_KEY = 'tb-collection-view';

interface CardView {
  card: Card;
  tier: RarityTier;
  count: number;
  forYou: boolean;
}

@Component({
  selector: 'app-collection-page',
  imports: [RouterLink, CardDetailComponent, CraftSheetComponent, RarityLabelPipe, SeriesLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './collection.page.html',
  styleUrl: './collection.page.scss',
})
export class CollectionPage {
  private readonly catalog = inject(CatalogService);
  protected readonly collection = inject(CollectionService);
  private readonly social = inject(SocialService);
  private readonly info = inject(CardInfoService);

  /** Parámetros de ruta */
  readonly gameId = input.required<GameId>();
  readonly expansionId = input.required<string>();
  /** Query param `?de=usuario`: ver la colección de un amigo (solo lectura). */
  readonly de = input<string>();

  /** Colección del amigo en esta expansión (null = la mía). */
  protected readonly friend = resource({
    params: () => (this.de() ? { username: this.de()!, expansionId: this.expansionId() } : undefined),
    loader: async ({ params }) => {
      const profile = await this.social.profileByUsername(params.username);
      if (!profile) throw new Error(`No existe "${params.username}"`);
      const entries = await this.social.collectionOf(profile.id, params.expansionId);
      return new Map<string, CollectionEntry>(entries.map((e) => [e.cardId, e]));
    },
  });

  /** Entradas que se muestran: las del amigo o las mías. */
  protected readonly entries = computed<ReadonlyMap<string, CollectionEntry>>(() =>
    this.de() ? (this.friend.value() ?? new Map()) : this.collection.entries(),
  );

  protected readonly ownership = signal<OwnershipFilter>('all');
  protected readonly rarityFilter = signal<string | null>(null);
  protected readonly selected = signal<CardView | null>(null);

  protected readonly data = resource({
    params: () => ({ gameId: this.gameId(), expansionId: this.expansionId() }),
    loader: async ({ params }) => {
      const [expansion, cards] = await Promise.all([
        this.catalog.expansion(params.gameId, params.expansionId),
        this.catalog.cards(params.gameId, params.expansionId),
      ]);
      const adapter = this.catalog.adapter(params.gameId);
      return {
        expansion,
        cards: cards.map((card) => ({ card, tier: adapter.rarityTier(card.rarity) })),
      };
    },
  });

  protected readonly views = computed<CardView[]>(() => {
    if (!this.data.hasValue()) return [];
    const entries = this.entries();
    const mine = this.collection.entries();
    return this.data.value().cards.map((c) => ({
      ...c,
      count: entries.get(c.card.id)?.count ?? 0,
      // Viendo a un amigo: la tiene repetida y a ti te falta (candidata a cambio).
      forYou: !!this.de() && (entries.get(c.card.id)?.count ?? 0) >= 2 && !mine.has(c.card.id),
    }));
  });

  protected readonly owned = computed(() => this.views().filter((v) => v.count > 0).length);
  protected readonly total = computed(() => this.views().length);

  /** Rarezas de la expansión ordenadas de común a hyper, con su progreso. */
  protected readonly rarities = computed(() => {
    const map = new Map<string, { rarity: string; tier: RarityTier; owned: number; total: number }>();
    for (const v of this.views()) {
      const r = map.get(v.card.rarity) ?? { rarity: v.card.rarity, tier: v.tier, owned: 0, total: 0 };
      r.total++;
      if (v.count > 0) r.owned++;
      map.set(v.card.rarity, r);
    }
    return [...map.values()].sort((a, b) => tierScore(a.tier) - tierScore(b.tier));
  });

  /** Segmentos de la barra de progreso: cartas conseguidas por nivel + lo que falta. */
  protected readonly segments = computed(() => {
    const owned = new Map<RarityTier, number>();
    for (const v of this.views()) if (v.count > 0) owned.set(v.tier, (owned.get(v.tier) ?? 0) + 1);
    return RARITY_TIER_ORDER.filter((t) => owned.has(t)).map((tier) => ({ tier, count: owned.get(tier)! }));
  });

  protected readonly missing = computed(() => this.total() - this.owned());

  protected readonly filtered = computed(() => {
    const own = this.ownership();
    const rarity = this.rarityFilter();
    const favs = this.collection.favorites();
    const wish = this.collection.wishlist();
    const keep = (v: CardView) => {
      switch (own) {
        case 'owned':
          return v.count > 0;
        case 'missing':
          return v.count === 0;
        case 'fav':
          return favs.has(v.card.id);
        case 'wish':
          return wish.has(v.card.id);
        default:
          return true;
      }
    };
    return this.views().filter((v) => keep(v) && (rarity === null || v.card.rarity === rarity));
  });

  // ── Vista carpeta (3×3, por número, todas las cartas como en un álbum) ──
  protected readonly view = signal<ViewMode>(readView());
  protected readonly page = signal(0);
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.views().length / BINDER_PAGE)));
  protected readonly binderSlots = computed(() => {
    const start = Math.min(this.page(), this.pages() - 1) * BINDER_PAGE;
    return this.views().slice(start, start + BINDER_PAGE);
  });

  protected setView(mode: ViewMode): void {
    this.view.set(mode);
    try {
      localStorage.setItem(VIEW_KEY, mode);
    } catch {
      /* sin almacenamiento: solo esta visita */
    }
  }

  protected turn(delta: number): void {
    this.page.update((p) => Math.max(0, Math.min(this.pages() - 1, p + delta)));
  }

  private swipeX: number | null = null;
  protected onBinderDown(e: PointerEvent): void {
    this.swipeX = e.clientX;
  }
  protected onBinderUp(e: PointerEvent): void {
    if (this.swipeX === null) return;
    const dx = e.clientX - this.swipeX;
    this.swipeX = null;
    if (Math.abs(dx) > 50) this.turn(dx < 0 ? 1 : -1);
  }

  // ── Valor (precios de Cardmarket descargados con npm run prices:pokemon) ──
  protected readonly value = resource({
    params: () => [...this.entries().values()].filter((e) => e.expansionId === this.expansionId()),
    loader: ({ params }) => this.info.valueOf(params),
  });

  protected eur(n: number): string {
    return euros(n);
  }

  protected toggleRarity(rarity: string): void {
    this.rarityFilter.update((r) => (r === rarity ? null : rarity));
  }

  protected open(view: CardView): void {
    if (view.count > 0) this.selected.set(view);
    else if (!this.de()) this.crafting.set(view);
  }

  // ── Polvo ──
  protected readonly crafting = signal<CardView | null>(null);
  protected readonly confirmDust = signal(false);
  protected readonly dusting = signal(false);
  protected readonly dustMessage = signal<string | null>(null);

  /** Repetidas de esta expansión (todas las copias menos 1) y el polvo que darían. */
  protected readonly duplicates = computed(() => {
    const tiers = new Map(this.views().map((v) => [v.card.id, v.tier]));
    const entries = this.views().filter((v) => v.count > 1).map((v) => this.collection.entries().get(v.card.id)!).filter(Boolean);
    return duplicatesOf(entries, (id) => tiers.get(id));
  });

  protected async dustAll(): Promise<void> {
    if (this.dusting()) return;
    this.dusting.set(true);
    this.dustMessage.set(null);
    try {
      const { cards } = this.duplicates();
      const gained = await this.collection.dustDuplicates(this.duplicates().items);
      this.dustMessage.set(`+${gained.toLocaleString('es-ES')} de polvo (${cards} ${cards === 1 ? 'repetida' : 'repetidas'})`);
      this.confirmDust.set(false);
    } catch {
      this.dustMessage.set(
        typeof navigator !== 'undefined' && !navigator.onLine
          ? 'Sin conexión: no se ha convertido nada.'
          : 'No se pudo convertir. Inténtalo otra vez.',
      );
    } finally {
      this.dusting.set(false);
    }
  }
}
