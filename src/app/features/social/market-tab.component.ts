import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { CardValuesService, ValueRef } from '../../core/economy/card-values.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import { CollectionService } from '../../core/collection/collection.service';
import { GRADE_WORDS, clampGrade } from '../../core/grading/grading';
import { GradingService } from '../../core/grading/grading.service';
import { CardInfoService } from '../../core/data/card-info.service';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/data/catalog.service';
import { GAMES, isHiddenGame } from '../../core/data/games';
import { CollectionEntry, GameId, RARITY_TIER_ORDER, RarityTier, TIER_LABELS, tierScore } from '../../core/models';
import { MarketHistoryEntry, MarketListing, SocialExtrasService, extrasErrorMessage } from '../../core/social/extras.service';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { DustBoxComponent } from '../../shared/components/market/dust-box.component';
import { ListingCardComponent } from '../../shared/components/market/listing-card.component';
import { MarketShelfComponent, ShelfTab } from '../../shared/components/market/market-shelf.component';
import { ListingView, MARKET_MAX_PRICE, dealIds, dustText } from '../../shared/components/market/market';
import { PickCardComponent } from '../../shared/components/trade-pick/pick-card.component';
import { TradeItem } from '../../shared/components/trade-pick/trade-item';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { ToastService } from '../../shared/services/toast.service';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../shared/pipes/is-vinyl.pipe';

type Sort = 'recent' | 'price-up' | 'price-down' | 'rarity' | 'deal';
const SORTS: DropdownOption[] = [
  { value: 'recent', label: 'Recientes' },
  { value: 'price-up', label: 'Precio ↑' },
  { value: 'price-down', label: 'Precio ↓' },
  { value: 'rarity', label: 'Rareza' },
  { value: 'deal', label: 'Chollos' },
];
/** Un anuncio con lo que pinta. */
interface Row {
  raw: MarketListing;
  v: ListingView;
}
/** Una repetida mía que se puede vender. */
interface Dupe extends TradeItem {
  gameId: GameId;
  expansionId: string;
  expansionName: string;
}

/** Los anuncios llegan con la carta en jsonb; esto la pinta sin cargar el catálogo. */
function toView(l: MarketListing, me: string, owned: number, deal: boolean, expName: string): ListingView {
  return {
    id: l.id,
    cardId: l.cardId,
    name: l.card.name,
    imageSmall: l.card.imageSmall,
    tier: l.card.tier,
    rarity: l.card.rarity,
    reverse: l.reverse,
    expansionName: expName,
    seller: l.seller.username,
    createdAt: l.createdAt,
    price: l.price,
    mine: l.seller.id === me,
    owned,
    deal,
    grade: l.graded?.grade ?? null,
    cert: l.graded?.cert ?? null,
  };
}

/**
 * Social → Mercadillo (rediseño fase 13): cabecera con tu polvo, Mis anuncios y Vender; estante destacado; filtros y
 * orden en la URL; escaparate de cartas; compra con confirmación, «¡Comprada!» y «Llegas tarde».
 */
@Component({
  selector: 'app-market-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VinylComponent, IsVinylPipe, 
    DropdownComponent,
    DustBoxComponent,
    HoloCardComponent,
    ListingCardComponent,
    MarketShelfComponent,
    PickCardComponent,
    RarityLabelPipe,
  ],
  templateUrl: './market-tab.component.html',
  styleUrl: './market-tab.component.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class MarketTabComponent {
  private readonly extras = inject(SocialExtrasService);
  protected readonly collection = inject(CollectionService);
  private readonly grading = inject(GradingService);
  protected gradeWord(n: number): string {
    return GRADE_WORDS[clampGrade(n)];
  }
  private readonly catalog = inject(CatalogService);
  private readonly values = inject(CardValuesService);
  /** Valor de la carta de un anuncio (su expansión y rareza). */
  private refOf(l: MarketListing): ValueRef {
    return { gameId: l.gameId, expansionId: l.expansionId, rarity: l.card.rarity, tier: l.card.tier };
  }
  private readonly auth = inject(AuthService);
  private readonly cardInfo = inject(CardInfoService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Mi id (lo pasa Social). */
  readonly me = input.required<string>();

  protected readonly list = resource({ loader: () => this.extras.listings() });
  /** Recarga (tiempo real, tras comprar o vender). */
  reload(): void {
    this.list.reload();
  }

  protected readonly dust = computed(() => this.collection.wallet().dust);
  private readonly owned = computed(() => {
    const m = new Map<string, number>();
    for (const e of this.collection.entries().values()) m.set(e.cardId, e.count);
    return m;
  });
  /** Anuncios comprados aquí (salen de la rejilla sin esperar a recargar). */
  private readonly boughtHere = signal<ReadonlySet<number>>(new Set());
  protected readonly rows = computed<Row[]>(() => {
    if (!this.list.hasValue()) return [];
    const admin = this.auth.isAdmin();
    const open = this.list.value().filter((l) => !this.boughtHere().has(l.id) && !isHiddenGame(l.gameId, admin));
    const deals = dealIds(open.map((l) => ({ id: l.id, tier: l.card.tier, price: l.price, suggested: this.values.suggested(this.refOf(l)) })));
    const names = this.expNames.value() ?? new Map<string, string>();
    return open.map((raw) => ({
      raw,
      v: toView(raw, this.me(), this.owned().get(raw.cardId) ?? 0, deals.has(raw.id), this.expName(raw, names)),
    }));
  });
  /** Nombres de expansión del catálogo: los anuncios antiguos no guardaban `expansionName` en el jsonb. */
  private readonly expNames = resource({
    params: () => (this.list.hasValue() ? [...new Set(this.list.value().map((l) => l.gameId))].sort().join(',') : undefined),
    loader: async ({ params }) => {
      const m = new Map<string, string>();
      for (const g of params.split(',').filter(Boolean)) {
        for (const e of await this.catalog.expansions(g as GameId).catch(() => [])) m.set(`${g}|${e.id}`, e.name);
      }
      return m;
    },
  });
  private expName(l: MarketListing, names: Map<string, string>): string {
    return l.card.expansionName || names.get(`${l.gameId}|${l.expansionId}`) || l.expansionId;
  }
  /** Expansiones del juego elegido en el filtro (todas, no solo las que tienen anuncios). */
  private readonly gameExps = resource({
    params: () => this.fGame() || undefined,
    loader: ({ params }) => this.catalog.expansions(params as GameId).catch(() => []),
  });
  protected readonly myRows = computed(() => this.rows().filter((r) => r.v.mine));

  // ── Filtros (en la URL) ──
  private readonly qp = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly fGame = computed(() => this.qp().get('juego') ?? '');
  protected readonly fExp = computed(() => this.qp().get('exp') ?? '');
  protected readonly fTier = computed(() => this.qp().get('rareza') ?? '');
  protected readonly fMissing = computed(() => this.qp().get('faltan') === '1');
  protected readonly fReverse = computed(() => this.qp().get('inverso') === '1');
  /** Fundas tasadas: '1' = solo tasadas, '9' = nota 9 o más. */
  protected readonly fGraded = computed(() => this.qp().get('tasadas') ?? '');
  protected readonly fSort = computed(() => (SORTS.some((s) => s.value === this.qp().get('orden')) ? (this.qp().get('orden') as Sort) : 'recent'));
  protected readonly q = linkedSignal(() => this.qp().get('q') ?? '');
  protected readonly sorts = SORTS;
  protected readonly activeFilters = computed(
    () => [this.fGame(), this.fExp(), this.fTier(), this.fMissing(), this.fReverse(), this.fGraded()].filter(Boolean).length,
  );

  protected setParam(key: string, value: string | null): void {
    const patch: Record<string, string | null> = { [key]: value || null };
    if (key === 'juego') patch['exp'] = null;
    void this.router.navigate([], { queryParams: patch, queryParamsHandling: 'merge', replaceUrl: true });
  }
  protected setQuery(v: string): void {
    this.q.set(v);
    this.setParam('q', v.trim());
  }
  protected clearFilters(): void {
    this.q.set('');
    void this.router.navigate([], {
      queryParams: { juego: null, exp: null, rareza: null, faltan: null, inverso: null, tasadas: null, q: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Todos los juegos que se pueden jugar (no solo los que tienen anuncios ahora). */
  protected readonly gameOpts = computed<DropdownOption[]>(() => [
    { value: '', label: 'Todos los juegos' },
    ...GAMES.filter((g) => g.enabled && (!g.adminOnly || this.auth.isAdmin())).map((g) => ({ value: g.id, label: g.name })),
  ]);
  /** Con un juego elegido, todas sus expansiones; sin juego, las que tienen algo a la venta. */
  protected readonly expOpts = computed<DropdownOption[]>(() => {
    const m = new Map<string, string>();
    if (this.fGame()) {
      for (const e of this.gameExps.value() ?? []) m.set(e.id, e.name);
    } else {
      for (const r of this.rows()) m.set(r.raw.expansionId, r.v.expansionName);
    }
    return [
      { value: '', label: 'Todas las expansiones' },
      ...[...m].sort((a, b) => a[1].localeCompare(b[1], 'es')).map(([value, label]) => ({ value, label })),
    ];
  });
  /** El escaparate se pinta de 48 en 48 («Ver más»): con cientos de anuncios no se cargan todas las cartas de golpe. */
  protected readonly gridLimit = linkedSignal({
    source: () => [this.q(), this.fGame(), this.fExp(), this.fTier(), this.fMissing(), this.fReverse(), this.fGraded(), this.fSort()],
    computation: () => 48,
  });
  protected readonly gridShown = computed(() => this.filtered().slice(0, this.gridLimit()));
  protected readonly tierOpts: DropdownOption[] = [
    { value: '', label: 'Todas las rarezas' },
    ...RARITY_TIER_ORDER.map((t) => ({ value: t, label: TIER_LABELS[t] })),
  ];

  protected readonly filtered = computed<Row[]>(() => {
    const q = this.q().trim().toLocaleLowerCase('es');
    const out = this.rows().filter(
      (r) =>
        (!this.fGame() || r.raw.gameId === this.fGame()) &&
        (!this.fExp() || r.raw.expansionId === this.fExp()) &&
        (!this.fTier() || r.v.tier === this.fTier()) &&
        (!this.fMissing() || (!r.v.mine && r.v.owned === 0)) &&
        (!this.fReverse() || r.v.reverse) &&
        (!this.fGraded() || (!!r.v.grade && (this.fGraded() !== '9' || r.v.grade >= 9))) &&
        (!q || r.v.name.toLocaleLowerCase('es').includes(q)),
    );
    const by: Record<Sort, (a: Row, b: Row) => number> = {
      recent: (a, b) => b.v.createdAt - a.v.createdAt,
      'price-up': (a, b) => a.v.price - b.v.price,
      'price-down': (a, b) => b.v.price - a.v.price,
      rarity: (a, b) => tierScore(b.v.tier) - tierScore(a.v.tier) || a.v.price - b.v.price,
      deal: (a, b) => Number(b.v.deal) - Number(a.v.deal) || a.v.price / this.values.craft(this.refOf(a.raw)) - b.v.price / this.values.craft(this.refOf(b.raw)),
    };
    return [...out].sort(by[this.fSort()]);
  });

  protected readonly shelf = computed<ShelfTab[]>(() => {
    const others = this.rows().filter((r) => !r.v.mine).map((r) => r.v);
    return [
      { key: 'need', label: 'Te faltan y están a la venta', short: 'Te faltan', items: others.filter((l) => l.owned === 0).slice(0, 16) },
      { key: 'deal', label: 'Chollos', items: others.filter((l) => l.deal).slice(0, 16) },
      { key: 'new', label: 'Recién puestas', items: [...others].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12) },
    ];
  });

  // ── Hojas (filtros del móvil, compra, mis anuncios, vender) ──
  protected readonly sheet = signal<'filters' | 'buy' | 'mine' | 'sell' | 'history' | null>(null);
  private opener: HTMLElement | null = null;
  protected openSheet(s: 'filters' | 'buy' | 'mine' | 'sell' | 'history'): void {
    this.opener = document.activeElement as HTMLElement | null;
    this.sheet.set(s);
    setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('.msheet [autofocus], .msheet .msheet__x')?.focus());
  }
  protected closeSheet(): void {
    if (this.busy()) return;
    this.sheet.set(null);
    this.opener?.focus();
  }
  protected onKey(e: KeyboardEvent): void {
    if (!this.sheet()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.closeSheet();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...this.el.nativeElement.querySelectorAll<HTMLElement>('.msheet button:not([disabled]), .msheet input, .msheet a[href]')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // ── Comprar ──
  protected readonly chosen = signal<Row | null>(null);
  protected readonly busy = signal(false);
  protected readonly buyErr = signal<string | null>(null);
  protected readonly flyId = signal<number | null>(null);
  protected readonly gone = signal<ReadonlyMap<number, string | null>>(new Map());
  protected readonly late = signal<{ id: number; name: string; buyer: string | null } | null>(null);

  /** Precio de Cardmarket (referencia), si el juego tiene ficheros de precios. */
  protected readonly eur = resource({
    params: () => {
      const r = this.chosen() ?? this.sellPick();
      return r ? ('raw' in r ? { g: r.raw.gameId, e: r.raw.expansionId, id: r.raw.cardId, rev: r.raw.reverse } : { g: r.gameId, e: r.expansionId, id: r.id, rev: false }) : undefined;
    },
    loader: async ({ params }) => {
      const f = await this.cardInfo.prices(params.g, params.e).catch(() => null);
      const p = f?.prices[params.id];
      const v = (params.rev ? p?.r : null) ?? p?.t ?? null;
      return v == null ? null : v.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
    },
  });

  protected openListing(r: Row): void {
    if (this.gone().has(r.v.id)) return;
    if (r.v.mine) {
      this.openMine();
      return;
    }
    this.chosen.set(r);
    this.buyErr.set(null);
    this.openSheet('buy');
  }
  protected openListingView(v: ListingView): void {
    const r = this.rows().find((x) => x.v.id === v.id);
    if (r) this.openListing(r);
  }

  protected async confirmBuy(): Promise<void> {
    const r = this.chosen();
    if (!r || this.busy()) return;
    if (this.dust() < r.v.price) return;
    this.busy.set(true);
    this.buyErr.set(null);
    try {
      await this.extras.buy(r.v.id);
      this.busy.set(false);
      this.closeSheet();
      this.flyId.set(r.v.id);
      setTimeout(async () => {
        this.flyId.set(null);
        this.boughtHere.update((s) => new Set([...s, r.v.id]));
        await this.collection.refresh();
        if (r.v.grade) await this.grading.load().catch(() => undefined);
        this.toast.show(r.v.grade ? `¡Comprada! La funda de ${r.v.name} ya está en tus tasadas` : `¡Comprada! ${r.v.name} ya está en tu inventario`, 'check');
        this.list.reload();
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1700);
    } catch (err) {
      this.busy.set(false);
      if ((err as { hint?: string } | null)?.hint === 'not_open') {
        this.closeSheet();
        const buyer = await this.extras.listingBuyer(r.v.id);
        this.gone.update((m) => new Map(m).set(r.v.id, buyer));
        this.late.set({ id: r.v.id, name: r.v.name, buyer });
      } else {
        this.buyErr.set(extrasErrorMessage(err));
      }
    }
  }
  /** Otras copias de la misma carta aún a la venta. */
  protected otherCopies(id: number): Row[] {
    const r = this.list.value()?.find((l) => l.id === id);
    return r ? this.rows().filter((x) => x.raw.cardId === r.cardId && x.v.id !== id && !x.v.mine && !this.gone().has(x.v.id)) : [];
  }
  protected seeOthers(): void {
    const l = this.late();
    if (!l) return;
    this.late.set(null);
    this.setQuery(l.name);
  }

  // ── Historial (lo que he vendido y comprado) ──
  protected readonly history = resource({
    params: () => (this.sheet() === 'history' ? true : undefined),
    loader: (): Promise<MarketHistoryEntry[]> => this.extras.marketHistory(),
  });
  protected readonly histFilters: { value: 'all' | 'sold' | 'bought'; label: string }[] = [
    { value: 'all', label: 'Todo' },
    { value: 'sold', label: 'Vendidas' },
    { value: 'bought', label: 'Compradas' },
  ];
  protected readonly histFilter = signal<'all' | 'sold' | 'bought'>('all');
  protected readonly histRows = computed(() => {
    const all = this.history.hasValue() ? this.history.value() : [];
    const f = this.histFilter();
    return f === 'all' ? all : all.filter((h) => h.side === f);
  });
  protected readonly histTotals = computed(() => {
    const t = { sold: 0, earned: 0, bought: 0, spent: 0 };
    for (const h of this.history.hasValue() ? this.history.value() : []) {
      if (h.side === 'sold') (t.sold++, (t.earned += h.listing.price));
      else (t.bought++, (t.spent += h.listing.price));
    }
    return t;
  });
  protected openHistory(): void {
    this.histFilter.set('all');
    this.openSheet('history');
  }
  protected when(ms: number): string {
    return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms);
  }

  // ── Mis anuncios ──
  protected readonly sold = resource({
    params: () => (this.sheet() === 'mine' ? true : undefined),
    loader: () => this.extras.soldThisMonth().catch(() => null),
  });
  protected readonly myTotal = computed(() => this.myRows().reduce((n, r) => n + r.v.price, 0));
  protected readonly prices = signal<ReadonlyMap<number, number>>(new Map());
  protected priceOf(r: Row): number {
    return this.prices().get(r.v.id) ?? r.v.price;
  }
  protected setPrice(id: number, v: string): void {
    const n = Math.max(1, Math.min(MARKET_MAX_PRICE, Math.round(Number(v) || 0)));
    this.prices.update((m) => new Map(m).set(id, n));
  }
  protected readonly mineErr = signal<string | null>(null);
  protected readonly mineBusy = signal<number | null>(null);
  protected openMine(): void {
    this.prices.set(new Map());
    this.mineErr.set(null);
    this.openSheet('mine');
  }
  protected async savePrice(r: Row): Promise<void> {
    const p = this.priceOf(r);
    if (p === r.v.price) return;
    this.mineBusy.set(r.v.id);
    this.mineErr.set(null);
    try {
      await this.extras.updateListingPrice(r.raw, p);
      await this.collection.refresh();
      this.list.reload();
      this.toast.show(`${r.v.name} ahora a ${dustText(p)} de polvo`, 'dust');
    } catch (err) {
      this.mineErr.set(extrasErrorMessage(err));
    } finally {
      this.mineBusy.set(null);
    }
  }
  protected async retire(r: Row): Promise<void> {
    this.mineBusy.set(r.v.id);
    this.mineErr.set(null);
    try {
      await this.extras.cancelListing(r.v.id);
      await this.collection.refresh();
      if (r.v.grade) await this.grading.load().catch(() => undefined);
      this.list.reload();
      this.toast.show(r.v.grade ? `La funda de ${r.v.name} ha vuelto a tus tasadas` : `${r.v.name} ha vuelto a tu colección`, 'check');
    } catch (err) {
      this.mineErr.set(extrasErrorMessage(err));
    } finally {
      this.mineBusy.set(null);
    }
  }

  // ── Vender una repetida ──
  protected readonly dupes = resource({
    params: () => (this.sheet() === 'sell' ? this.collection.entries() : undefined),
    loader: async ({ params: entries }): Promise<Dupe[]> => {
      const byExp = new Map<string, CollectionEntry[]>();
      for (const e of entries.values()) {
        // LEGO no se vende: las bolsas son para montar tus sets.
        if (e.count < 2 || e.gameId === 'lego') continue;
        const k = `${e.gameId}|${e.expansionId}`;
        byExp.set(k, [...(byExp.get(k) ?? []), e]);
      }
      const out: Dupe[] = [];
      await Promise.all(
        [...byExp].map(async ([k, es]) => {
          const [gameId, expansionId] = k.split('|') as [GameId, string];
          const [cards, exp] = await Promise.all([this.catalog.cards(gameId, expansionId).catch(() => []), this.catalog.expansion(gameId, expansionId).catch(() => undefined)]);
          const adapter = this.catalog.adapter(gameId);
          const byId = new Map(cards.map((c) => [c.id, c]));
          for (const e of es) {
            const c = byId.get(e.cardId);
            if (!c) continue;
            const tier = adapter.rarityTier(c.rarity);
            out.push({ id: c.id, name: c.name, imageSmall: c.imageSmall, tier, rarity: c.rarity, value: this.values.craft({ gameId, expansionId, rarity: c.rarity, tier }), count: e.count, gameId, expansionId, expansionName: exp?.name ?? '' });
          }
        }),
      );
      return out.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
    },
  });
  protected readonly sellQ = signal('');
  protected readonly sellGame = signal('');
  protected readonly sellMode = signal<'value' | 'ultra'>('value');
  protected readonly sellModeOpts: DropdownOption[] = [
    { value: 'value', label: 'Más valiosas' },
    { value: 'ultra', label: 'Ultra o mejor' },
  ];
  protected readonly sellGames = computed(() => {
    const ids = new Set((this.dupes.value() ?? []).map((d) => d.gameId));
    return GAMES.filter((g) => ids.has(g.id));
  });
  protected readonly sellGameOpts = computed<DropdownOption[]>(() => [
    { value: '', label: 'Todos tus juegos' },
    ...this.sellGames().map((g) => ({ value: g.id, label: g.name })),
  ]);
  protected readonly sellList = computed(() => {
    const q = this.sellQ().trim().toLocaleLowerCase('es');
    const game = this.sellGame();
    const ultra = this.sellMode() === 'ultra';
    return (this.dupes.value() ?? [])
      .filter((d) => (!game || d.gameId === game) && (!ultra || tierScore(d.tier) >= tierScore('ultra')))
      .filter((d) => !q || d.name.toLocaleLowerCase('es').includes(q));
  });
  /** Se pintan de 60 en 60 («Ver más») para no cargar cientos de cartas de golpe; nunca se esconden. */
  protected readonly sellLimit = linkedSignal({ source: () => [this.sellQ(), this.sellGame(), this.sellMode()], computation: () => 60 });
  protected readonly sellShown = computed(() => this.sellList().slice(0, this.sellLimit()));
  protected readonly sellPick = signal<Dupe | null>(null);
  protected readonly sellPrice = signal(0);
  protected readonly suggested = computed(() => {
    const d = this.sellPick();
    return d ? Math.max(1, Math.round(d.value / 2)) : 0;
  });
  /** Quién la vende ya (el más barato primero). */
  protected readonly alreadySelling = computed(() => {
    const d = this.sellPick();
    return d ? this.rows().filter((r) => r.raw.cardId === d.id).sort((a, b) => a.v.price - b.v.price) : [];
  });
  protected readonly sellBusy = signal(false);
  protected readonly sellErr = signal<string | null>(null);
  protected openSell(): void {
    this.sellPick.set(null);
    this.sellErr.set(null);
    this.sellQ.set('');
    this.openSheet('sell');
  }
  protected pickDupe(d: Dupe): void {
    this.sellPick.set(this.sellPick()?.id === d.id ? null : d);
    this.sellPrice.set(Math.max(1, Math.round(d.value / 2)));
  }
  protected setSellPrice(v: string | number): void {
    this.sellPrice.set(Math.max(1, Math.min(MARKET_MAX_PRICE, Math.round(Number(v) || 0))));
  }
  protected async sell(): Promise<void> {
    const d = this.sellPick();
    if (!d || this.sellBusy()) return;
    this.sellBusy.set(true);
    this.sellErr.set(null);
    try {
      await this.extras.listCard(d.id, this.sellPrice(), { name: d.name, rarity: d.rarity, tier: d.tier, imageSmall: d.imageSmall, expansionName: d.expansionName });
      await this.collection.refresh();
      this.list.reload();
      this.sellBusy.set(false);
      this.closeSheet();
      this.toast.show(`${d.name} ya está a la venta por ${dustText(this.sellPrice())} de polvo`, 'dust');
    } catch (err) {
      this.sellErr.set(extrasErrorMessage(err));
      this.sellBusy.set(false);
    }
  }

  protected fmt(n: number): string {
    return dustText(n);
  }
  protected tierLabel(t: RarityTier): string {
    return TIER_LABELS[t];
  }
  protected readonly skeleton = Array.from({ length: 6 }, (_, i) => i);
}
