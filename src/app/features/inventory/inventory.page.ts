import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { CardValuesService } from '../../core/economy/card-values.service';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, resource, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { SupabaseClientProvider } from '../../core/auth/supabase-client';
import { AuthService } from '../../core/auth/auth.service';
import { isHiddenGame } from '../../core/data/games';
import { CardInfoService, PriceFile, euros } from '../../core/data/card-info.service';
import { CatalogService } from '../../core/data/catalog.service';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { GameIconComponent } from '../../shared/components/game-icon/game-icon.component';
import { gameAbbr } from '../../core/data/game-meta';
import { CollectionService } from '../../core/collection/collection.service';
import { Card, Expansion, Game, GameId, RARITY_TIER_ORDER, RarityTier, TIER_LABELS } from '../../core/models';
import { TradeDraftService } from '../../core/social/trade-draft.service';
import { CardDetailComponent, cardNavOf, stepIn } from '../collection/components/card-detail.component';
import { useCardPlaceholder } from '../../shared/card-placeholder';
import { ArmaTileComponent } from '../../shared/components/cs2/arma-tile.component';
import { CajaArtComponent } from '../../shared/components/cs2/caja-art.component';
import { InspeccionComponent } from '../../shared/components/cs2/inspeccion.component';
import { GradingService } from '../../core/grading/grading.service';
import { SeasonService } from '../../core/economy/season.service';
import { GradedGridComponent } from '../grading/graded-grid.component';
import {
  ARMA_STATES,
  EMPTY_FILTER,
  ExpansionSummary,
  InvFilter,
  InvItem,
  InvSort,
  InvState,
  SORT_LABELS,
  STATE_LABELS,
  bestFloats,
  bulkDuplicates,
  dustSelection,
  filterItems,
  isNewEntry,
  mapLimit,
  matchesState,
  selectable,
  sortItems,
  summarizeExpansions,
} from './inventory';

/** Datos cargados de una expansión: sus cartas, precios y cómo se traduce la rareza. */
interface ExpansionData {
  cards: ReadonlyMap<string, Card>;
  prices: PriceFile | null;
  tierOf: (rarity: string) => RarityTier;
}

const PAGE = 60;
/** Juegos que no salen en el inventario: las bolsas de LEGO se montan, no se cambian ni se venden. */
const NOT_IN_INVENTORY: ReadonlySet<GameId> = new Set<GameId>(['lego']);

/**
 * Inventario (rediseño v2): todas tus cartas de todos los juegos sin entrar en cada expansión, con resumen, filtros,
 * orden, modo selección (convertir en polvo / ofrecer en un cambio) y la vista "Por expansión".
 */
@Component({
  selector: 'app-inventory-page',
  imports: [DropdownComponent, RouterLink, CardDetailComponent, GameIconComponent, HoloCardComponent, ArmaTileComponent, CajaArtComponent, InspeccionComponent, GradedGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inventory.page.html',
  styleUrl: './inventory.page.scss',
  host: { '(document:keydown.escape)': 'showFilters.set(false)' },
})
export class InventoryPage {
  protected readonly collection = inject(CollectionService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly values = inject(CardValuesService);
  private readonly cardInfo = inject(CardInfoService);
  private readonly router = inject(Router);
  private readonly drafts = inject(TradeDraftService);
  protected readonly socialEnabled = inject(SupabaseClientProvider).enabled;

  protected readonly euros = euros;
  protected readonly tierLabels = TIER_LABELS;
  protected readonly sortLabels = SORT_LABELS;
  protected readonly sorts = Object.keys(SORT_LABELS) as InvSort[];
  /** Estados del filtro: «Armas» y «StatTrak™» solo si tienes armas de CS2. */
  protected readonly states = computed(() =>
    (Object.keys(STATE_LABELS) as InvState[]).filter((s) => this.hasArmas() || !ARMA_STATES.has(s)),
  );
  /** Tienes armas de CS2: la pestaña pasa a llamarse «Objetos». */
  protected readonly hasArmas = computed(() => {
    for (const e of this.collection.entries().values()) if (e.gameId === 'cs2') return true;
    return false;
  });
  /** Mejor float de cada arma (del histórico de aperturas; solo se pide si tienes armas). */
  private readonly floats = resource({
    params: () => (this.hasArmas() ? this.collection.packsOpened() : undefined),
    loader: async () => {
      const [openings, extra] = await Promise.all([this.collection.gameOpenings('cs2'), this.collection.getContractFloats()]);
      return bestFloats(openings, extra);
    },
  });
  protected readonly stateLabels = STATE_LABELS;

  /** "Cartas", "Por expansión" o "Tasadas". */
  protected readonly view = signal<'cards' | 'sets' | 'graded'>('cards');
  /** `?ver=tasadas` (aviso push, «Ver mis tasaciones»). */
  readonly ver = input<string>();
  protected readonly grading = inject(GradingService);
  private readonly season = inject(SeasonService);
  /** Fundas reveladas (las del mercadillo también, marcadas «En venta»). */
  protected readonly gradedList = computed(() => this.grading.revealed());
  protected readonly showGraded = computed(() => this.grading.available() && (this.gradedList().length > 0 || this.view() === 'graded'));

  // ── Carga: metadatos de expansiones (rápido) y cartas + precios de cada expansión (poco a poco) ──
  private readonly meta = signal<ReadonlyMap<string, Expansion>>(new Map());
  private readonly data = signal<ReadonlyMap<string, ExpansionData>>(new Map());
  private readonly requested = new Set<string>();
  protected readonly loading = signal({ done: 0, total: 0 });

  /** Expansiones (juego/expansión) en las que tienes cartas. */
  private readonly expansionKeys = computed(() => {
    const keys = new Set<string>();
    const admin = this.auth.isAdmin();
    for (const e of this.collection.entries().values()) if (!isHiddenGame(e.gameId, admin) && !NOT_IN_INVENTORY.has(e.gameId)) keys.add(`${e.gameId}/${e.expansionId}`);
    return [...keys];
  });
  /** Lo que cuenta en el inventario: sin las bolsas de LEGO (se montan, no se cambian ni se venden). */
  private readonly invEntries = computed(() => [...this.collection.entries().values()].filter((e) => !NOT_IN_INVENTORY.has(e.gameId)));

  constructor() {
    void this.collection.load();
    void this.season.load();
    if (this.grading.available()) this.grading.ensureLoaded();
    effect(() => {
      if (this.ver() === 'tasadas') untracked(() => this.view.set('graded'));
    });
    // Cada vez que aparece una expansión nueva en la colección, se cargan sus datos.
    effect(() => {
      const keys = this.expansionKeys().filter((k) => !this.requested.has(k));
      if (keys.length) untracked(() => void this.loadExpansions(keys));
    });
  }

  private async loadExpansions(keys: string[]): Promise<void> {
    for (const k of keys) this.requested.add(k);
    this.loading.update((l) => ({ done: l.done, total: l.total + keys.length }));
    // Primero los metadatos de cada juego (un sets.json por juego): con eso ya sale "Por expansión".
    const games = [...new Set(keys.map((k) => k.split('/')[0] as GameId))];
    await Promise.all(
      games.map(async (g) => {
        const list = await this.catalog.expansions(g).catch(() => [] as Expansion[]);
        this.meta.update((m) => {
          const next = new Map(m);
          for (const e of list) next.set(`${g}/${e.id}`, e);
          return next;
        });
      }),
    );
    // Después las cartas y precios, 6 expansiones a la vez, y se van pintando según llegan.
    await mapLimit(keys, 6, async (key) => {
      const [gameId, expansionId] = key.split('/') as [GameId, string];
      const [cards, prices] = await Promise.all([
        this.catalog.cards(gameId, expansionId).catch(() => [] as Card[]),
        this.cardInfo.prices(gameId, expansionId).catch(() => null),
      ]);
      const adapter = this.catalog.adapter(gameId);
      this.data.update((m) =>
        new Map(m).set(key, { cards: new Map(cards.map((c) => [c.id, c])), prices, tierOf: (r) => adapter.rarityTier(r) }),
      );
      this.loading.update((l) => ({ ...l, done: l.done + 1 }));
    });
  }

  protected readonly loadingPct = computed(() => {
    const l = this.loading();
    return l.total ? Math.round((l.done / l.total) * 100) : 100;
  });
  protected readonly isLoading = computed(() => this.loading().done < this.loading().total);

  /** Todas tus cartas con sus datos (las de expansiones aún sin cargar no salen todavía). */
  protected readonly items = computed((): InvItem[] => {
    const data = this.data();
    const meta = this.meta();
    const favs = this.collection.favorites();
    const now = Date.now();
    const out: InvItem[] = [];
    for (const entry of this.collection.entries().values()) {
      const key = `${entry.gameId}/${entry.expansionId}`;
      const d = data.get(key);
      const card = d?.cards.get(entry.cardId);
      if (!d || !card) continue;
      const p = d.prices?.prices[entry.cardId];
      const rev = Math.min(entry.reverseCount ?? 0, entry.count);
      const unit = p?.t ?? null;
      const revUnit = p ? (p.r ?? p.t) : null;
      const isArma = entry.gameId === 'cs2';
      const floats = this.floats.hasValue() ? this.floats.value() : null;
      out.push({
        ...(isArma
          ? {
              arma: {
                float: card.cs2?.float ? (floats?.get(entry.cardId) ?? null) : null,
                st: rev > 0,
                dust: this.values.dust({ gameId: entry.gameId, expansionId: entry.expansionId, rarity: card.rarity, tier: d.tierOf(card.rarity) }),
              },
            }
          : {}),
        entry,
        card,
        tier: d.tierOf(card.rarity),
        expansionName: meta.get(key)?.name ?? entry.expansionId,
        price: unit === null ? null : rev > 0 ? Math.max(unit, revUnit ?? unit) : unit,
        value: unit === null ? 0 : unit * (entry.count - rev) + (revUnit ?? unit) * rev,
        golden: this.collection.isGolden(entry.cardId),
        stars: this.collection.goldenStars(entry.cardId),
        favorite: favs.has(entry.cardId),
        isNew: isNewEntry(entry, now),
      });
    }
    // Cartas exclusivas del pase (JAWS…): no están en la colección; van como Magic con la rareza «Exclusiva».
    for (const s of this.season.seasonCards()) {
      const id = `pase-${s.season}`;
      out.push({
        entry: { cardId: id, gameId: 'magic', expansionId: id, count: 1, firstObtainedAt: 0 },
        card: { id, expansionId: id, number: s.number, name: s.name, rarity: 'Exclusiva', imageSmall: s.image, imageLarge: s.image, supertype: '', exclusive: true },
        tier: 'hyper',
        exclusive: true,
        expansionName: `Pase · ${s.seasonName}`,
        price: null,
        value: 0,
        golden: false,
        stars: 0,
        favorite: false,
        isNew: false,
      });
    }
    return out;
  });

  // ── Resumen ──
  protected readonly Math = Math;
  protected readonly totalCards = computed(() => this.invEntries().reduce((n, e) => n + e.count, 0));
  /** Cartas distintas que existen en TODO el juego (todas las expansiones de los juegos activos): "2.000 de 210.000". */
  protected readonly catalogTotal = resource({
    loader: async () => {
      const games = this.catalog.games.filter((g) => g.enabled && !g.adminOnly && !NOT_IN_INVENTORY.has(g.id));
      const lists = await Promise.all(games.map((g) => this.catalog.expansions(g.id).catch(() => [] as Expansion[])));
      return lists.flat().reduce((n, e) => n + (e.totalCards ?? 0), 0);
    },
  });
  protected readonly catalogPct = computed(() => {
    const total = this.catalogTotal.value();
    if (!total) return 0;
    return Math.min(100, (this.catalogOwned() / total) * 100);
  });
  protected readonly catalogPctText = computed(() => {
    const p = this.catalogPct();
    return p > 0 && p < 0.1 ? '<0,1' : p.toLocaleString('es-ES', { maximumFractionDigits: p < 10 ? 1 : 0 });
  });
  protected readonly uniqueCards = computed(() => this.invEntries().length);
  /** Cartas distintas de los juegos que cuentan en "Todo el juego" (sin los de pruebas, como `catalogTotal`). */
  protected readonly catalogOwned = computed(() => {
    let n = 0;
    for (const e of this.invEntries()) if (!isHiddenGame(e.gameId, false)) n++;
    return n;
  });
  protected readonly dupes = computed(() => {
    let n = 0;
    for (const e of this.invEntries()) n += Math.max(0, e.count - 1);
    return n;
  });
  /** Lo que valen en polvo todas tus armas (no tienen precio en euros). */
  protected readonly armaDust = computed(() => this.items().reduce((n, i) => n + (i.arma ? i.arma.dust * i.entry.count : 0), 0));
  protected readonly totalValue = computed(() => this.items().reduce((n, i) => n + i.value, 0));

  // ── Filtros y orden ──
  protected readonly filter = signal<InvFilter>(EMPTY_FILTER);
  protected readonly sort = signal<InvSort>('rarity');
  protected readonly showFilters = signal(false);

  protected readonly gameOptions = computed(() => {
    const counts = new Map<GameId, number>();
    for (const i of this.items()) counts.set(i.entry.gameId, (counts.get(i.entry.gameId) ?? 0) + 1);
    return [...counts]
      .map(([id, n]) => ({ id, n, name: this.catalog.game(id)?.name ?? id, color: this.catalog.game(id)?.accentColor ?? '#888' }))
      .sort((a, b) => b.n - a.n);
  });
  /** Desplegable de juego (móvil): "Todos los juegos" + los tuyos con su número de cartas. */
  protected readonly gameDropdown = computed((): DropdownOption[] => [
    { value: '', label: 'Todos los juegos' },
    ...this.gameOptions().map((g) => ({ value: g.id, label: g.name, hint: g.n.toLocaleString('es-ES') })),
  ]);
  protected readonly gameDropdownValue = computed(() => (this.filter().games.size === 1 ? [...this.filter().games][0] : ''));
  protected readonly sortDropdown: DropdownOption[] = (Object.keys(SORT_LABELS) as InvSort[]).map((s) => ({ value: s, label: SORT_LABELS[s] }));
  protected readonly tierOptions = computed(() => {
    const counts = new Map<RarityTier, number>();
    for (const i of this.items()) counts.set(i.tier, (counts.get(i.tier) ?? 0) + 1);
    return [...RARITY_TIER_ORDER].reverse().filter((t) => counts.has(t)).map((t) => ({ id: t, n: counts.get(t)! }));
  });
  /** Desplegable de rareza: "Todas" + las que tienes, de mejor a peor, con su número de cartas. */
  protected readonly tierDropdown = computed((): DropdownOption[] => [
    { value: '', label: 'Todas las rarezas' },
    ...this.tierOptions().map((t) => ({ value: t.id, label: TIER_LABELS[t.id], hint: t.n.toLocaleString('es-ES') })),
  ]);
  protected readonly tierDropdownValue = computed(() => (this.filter().tiers.size === 1 ? [...this.filter().tiers][0] : ''));
  protected readonly stateCounts = computed(() => {
    const out = {} as Record<InvState, number>;
    for (const s of this.states()) out[s] = this.items().filter((i) => matchesState(i, s)).length;
    return out;
  });

  protected readonly filtered = computed(() => sortItems(filterItems(this.items(), this.filter()), this.sort()));

  /** Filtros activos (chips que se pueden quitar). */
  protected readonly activeChips = computed(() => {
    const f = this.filter();
    const chips: { label: string; clear: () => void }[] = [];
    for (const g of f.games) chips.push({ label: this.catalog.game(g)?.name ?? g, clear: () => this.toggleGame(g) });
    for (const t of f.tiers) chips.push({ label: TIER_LABELS[t], clear: () => this.toggleTier(t) });
    for (const s of f.states) chips.push({ label: STATE_LABELS[s], clear: () => this.toggleState(s) });
    if (f.minPrice != null || f.maxPrice != null)
      chips.push({
        label: `${f.minPrice ?? 0} – ${f.maxPrice ?? '∞'} €`,
        clear: () => this.filter.update((x) => ({ ...x, minPrice: null, maxPrice: null })),
      });
    return chips;
  });
  protected readonly filterCount = computed(() => this.activeChips().length);

  private toggle<T>(set: ReadonlySet<T>, v: T): Set<T> {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    return next;
  }
  protected toggleGame(g: GameId): void {
    this.filter.update((f) => ({ ...f, games: this.toggle(f.games, g) }));
  }
  protected setGame(g: string): void {
    this.filter.update((f) => ({ ...f, games: g ? new Set([g as GameId]) : new Set() }));
  }
  protected setTier(t: string): void {
    this.filter.update((f) => ({ ...f, tiers: t ? new Set([t as RarityTier]) : new Set() }));
  }
  protected toggleTier(t: RarityTier): void {
    this.filter.update((f) => ({ ...f, tiers: this.toggle(f.tiers, t) }));
  }
  protected toggleState(s: InvState): void {
    this.filter.update((f) => ({ ...f, states: this.toggle(f.states, s) }));
  }
  protected setQuery(q: string): void {
    this.filter.update((f) => ({ ...f, query: q }));
  }
  protected setPrice(which: 'minPrice' | 'maxPrice', v: string): void {
    const n = v === '' ? null : Math.max(0, Number(v));
    this.filter.update((f) => ({ ...f, [which]: Number.isFinite(n) ? n : null }));
  }
  protected clearFilters(): void {
    this.filter.update((f) => ({ ...EMPTY_FILTER, query: f.query }));
  }

  // ── Paginación ──
  protected readonly shown = signal(PAGE);
  protected readonly page = computed(() => this.filtered().slice(0, this.shown()));
  private readonly resetPage = effect(() => {
    this.filter();
    this.sort();
    untracked(() => this.shown.set(PAGE));
  });
  protected more(): void {
    this.shown.update((n) => n + PAGE * 2);
  }

  // ── Detalle de carta ──
  protected readonly detail = signal<InvItem | null>(null);
  private readonly detailIndex = computed(() => {
    const d = this.detail();
    return d ? this.filtered().findIndex((i) => i.entry.cardId === d.entry.cardId) : -1;
  });
  protected readonly detailNav = computed(() =>
    cardNavOf(this.filtered(), this.detailIndex(), (i) => i.card, 'Inventario'),
  );
  protected stepDetail(dir: -1 | 1): void {
    const next = stepIn(this.filtered(), this.detailIndex(), dir);
    if (next) this.detail.set(next);
  }

  protected tap(item: InvItem): void {
    if (this.selecting()) {
      if (!selectable(item)) return;
      this.selected.update((s) => this.toggle(s, item.entry.cardId));
      this.confirmDust.set(false);
      return;
    }
    if (item.arma) this.inspect.set(item);
    else this.detail.set(item);
  }

  // ── Inspección de un arma ──
  protected readonly inspect = signal<InvItem | null>(null);
  /** Lo que se inspecciona, al día (después de convertir cambian las copias). */
  protected readonly inspected = computed(() => {
    const i = this.inspect();
    return i ? (this.items().find((x) => x.entry.cardId === i.entry.cardId) ?? i) : null;
  });
  protected offerOne(item: InvItem): void {
    this.drafts.draft.set({ gameId: item.entry.gameId, cardIds: [item.entry.cardId] });
    void this.router.navigate(['/social'], { queryParams: { tab: 'amigos' } });
  }
  protected sellGain(item: InvItem): number {
    return dustSelection([item], (i) =>
      this.values.dust({ gameId: i.entry.gameId, expansionId: i.entry.expansionId, rarity: i.card.rarity, tier: i.tier }),
    ).dust;
  }
  protected async convertOne(item: InvItem): Promise<void> {
    const sel = dustSelection([item], (i) =>
      this.values.dust({ gameId: i.entry.gameId, expansionId: i.entry.expansionId, rarity: i.card.rarity, tier: i.tier }),
    );
    if (!sel.items.length || this.busy()) return;
    this.busy.set(true);
    try {
      await this.collection.dustDuplicates(sel.items);
      this.msg.set({ ok: true, text: `Convertidas ${sel.copies.toLocaleString('es-ES')} copias en ${sel.dust.toLocaleString('es-ES')} de polvo.` });
    } catch (err) {
      console.error(err);
      this.msg.set({ ok: false, text: 'No se pudo convertir en polvo. Inténtalo otra vez.' });
    } finally {
      this.busy.set(false);
    }
  }

  // ── Modo selección ──
  protected readonly selecting = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly confirmDust = signal(false);
  protected readonly busy = signal(false);
  protected readonly msg = signal<{ ok: boolean; text: string } | null>(null);
  protected readonly selectable = selectable;

  private readonly selectedItems = computed(() => {
    const ids = this.selected();
    return this.items().filter((i) => ids.has(i.entry.cardId));
  });
  protected readonly selection = computed(() =>
    dustSelection(this.selectedItems(), (i) =>
      this.values.dust({ gameId: i.entry.gameId, expansionId: i.entry.expansionId, rarity: i.card.rarity, tier: i.tier }),
    ),
  );

  protected startSelecting(): void {
    this.selecting.set(true);
    this.selected.set(new Set());
    this.confirmDust.set(false);
    this.msg.set(null);
  }
  protected cancelSelecting(): void {
    this.selecting.set(false);
    this.selected.set(new Set());
    this.confirmDust.set(false);
  }
  /** Todas las repetidas de lo que se ve (sin fundidas ni ultra o mejor). */
  protected selectDuplicates(): void {
    this.selected.set(new Set(bulkDuplicates(this.filtered()).map((i) => i.entry.cardId)));
    this.confirmDust.set(false);
  }

  /** Quita de la selección todas las cartas de una rareza. */
  protected dropTier(t: RarityTier): void {
    const drop = new Set(this.selectedItems().filter((i) => i.tier === t).map((i) => i.entry.cardId));
    this.selected.update((s) => new Set([...s].filter((id) => !drop.has(id))));
    this.confirmDust.set(false);
  }

  protected tierName(t: RarityTier): string {
    return TIER_LABELS[t];
  }

  protected async dust(): Promise<void> {
    if (!this.confirmDust()) {
      this.confirmDust.set(true);
      return;
    }
    const { items, dust, copies } = this.selection();
    if (!items.length) return;
    this.busy.set(true);
    try {
      await this.collection.dustDuplicates(items);
      this.msg.set({ ok: true, text: `Convertidas ${copies.toLocaleString('es-ES')} copias en ${dust.toLocaleString('es-ES')} de polvo.` });
      this.cancelSelecting();
    } catch (err) {
      console.error(err);
      this.msg.set({ ok: false, text: 'No se pudo convertir en polvo. Inténtalo otra vez.' });
    } finally {
      this.busy.set(false);
      this.confirmDust.set(false);
    }
  }

  /** Ofrecer en un cambio: lo elegido (del juego con más cartas elegidas) va marcado al perfil del amigo que elijas. */
  protected offer(): void {
    const byGame = new Map<GameId, string[]>();
    for (const i of this.selectedItems()) {
      if (!selectable(i)) continue;
      byGame.set(i.entry.gameId, [...(byGame.get(i.entry.gameId) ?? []), i.entry.cardId]);
    }
    const best = [...byGame].sort((a, b) => b[1].length - a[1].length)[0];
    if (!best) return;
    this.drafts.draft.set({ gameId: best[0], cardIds: best[1] });
    void this.router.navigate(['/social'], { queryParams: { tab: 'amigos' } });
  }
  protected readonly offerGames = computed(() => new Set(this.selectedItems().map((i) => i.entry.gameId)).size);

  // ── Vista "Por expansión" ──
  protected readonly setSort = signal<'recent' | 'pct' | 'cards' | 'value'>('recent');
  protected readonly expansionValue = computed(() => {
    const out = new Map<string, number>();
    for (const i of this.items()) {
      const key = `${i.entry.gameId}/${i.entry.expansionId}`;
      out.set(key, (out.get(key) ?? 0) + i.value);
    }
    return out;
  });
  protected readonly sets = computed((): { gameId: GameId; game: Game | undefined; name: string; color: string; abbr: string; rows: ExpansionSummary[]; owned: number; copies: number }[] => {
    const meta = this.meta();
    const values = this.expansionValue();
    const loaded = this.data();
    const list = summarizeExpansions(
      this.collection.entries().values(),
      (g, e) => {
        const m = meta.get(`${g}/${e}`);
        return m ? { name: m.name, logo: (g === 'cs2' ? m.coverUrl : m.logoUrl || m.coverUrl) || null, releaseDate: m.releaseDate, total: m.totalCards } : null;
      },
      (key) => (loaded.get(key)?.prices ? (values.get(key) ?? 0) : null),
    );
    const sorter = {
      recent: (a: ExpansionSummary, b: ExpansionSummary) => b.releaseDate.localeCompare(a.releaseDate),
      pct: (a: ExpansionSummary, b: ExpansionSummary) => b.pct - a.pct || b.owned - a.owned,
      cards: (a: ExpansionSummary, b: ExpansionSummary) => b.copies - a.copies,
      value: (a: ExpansionSummary, b: ExpansionSummary) => (b.value ?? -1) - (a.value ?? -1),
    }[this.setSort()];
    const byGame = new Map<GameId, ExpansionSummary[]>();
    for (const s of list) byGame.set(s.gameId, [...(byGame.get(s.gameId) ?? []), s]);
    return [...byGame]
      .map(([gameId, rows]) => {
        const game = this.catalog.game(gameId);
        return {
          gameId,
          game,
          name: gameId === 'cs2' ? 'Cajas de armas' : (game?.name ?? gameId),
          color: game?.accentColor ?? '#888',
          abbr: game ? gameAbbr(game) : gameId,
          rows: rows.sort(sorter),
          owned: rows.reduce((n, r) => n + r.owned, 0),
          copies: rows.reduce((n, r) => n + r.copies, 0),
        };
      })
      .sort((a, b) => b.copies - a.copies);
  });

  /** Logos de expansión que no cargan: en su lugar sale la abreviatura del juego. */
  protected readonly brokenLogos = signal<ReadonlySet<string>>(new Set());
  protected logoFailed(id: string): void {
    this.brokenLogos.update((s) => new Set(s).add(id));
  }

  /** Imagen de carta que no existe: carta de reserva con su nombre y rareza. */
  protected cardImageFailed(event: Event, i: InvItem): void {
    useCardPlaceholder(event, i.card.name, TIER_LABELS[i.tier]);
  }

  protected ariaFor(i: InvItem): string {
    const parts = [i.card.name, i.exclusive ? 'Exclusiva' : TIER_LABELS[i.tier], i.expansionName, `${i.entry.count} ${i.entry.count === 1 ? 'copia' : 'copias'}`];
    if (i.arma) {
      const f = i.arma.float;
      if (f !== null) parts.push(`float ${f.toFixed(4).replace('.', ',')}`);
      if (i.arma.st) parts.push('StatTrak');
      parts.push(`vale ${i.arma.dust.toLocaleString('es-ES')} de polvo`);
    }
    if (i.golden) parts.push('fundida');
    if (i.price !== null) parts.push(euros(i.price));
    if (this.selecting()) parts.push(selectable(i) ? (this.selected().has(i.entry.cardId) ? 'seleccionada' : 'sin seleccionar') : 'no se puede seleccionar');
    return parts.join(', ');
  }
}
