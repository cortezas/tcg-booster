import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { CatalogService } from '../../core/data/catalog.service';
import { CardInfoService, PriceFile, euros } from '../../core/data/card-info.service';
import { SHOWCASE } from '../../core/data/showcase';
import { Card, Expansion, GameId, RARITY_TIER_ORDER, RarityTier, TIER_LABELS } from '../../core/models';
import { CardSpreadComponent, SpreadCard } from '../../shared/components/card-spread/card-spread.component';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { ToastService } from '../../shared/services/toast.service';
import { CardDetailComponent, cardNavOf, stepIn } from '../collection/components/card-detail.component';
import { Goal, loadGoals, normalize, saveGoals } from './goals';
import { Hit, HitSort, OwnFilter, SORT_LABELS, didYouMean, filterHits, quickPicks, sortHits } from './search';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../shared/pipes/is-vinyl.pipe';

/** Cartas que se pintan de golpe (luego «Ver N más»). */
const PAGE = 48;
/** Descargas de expansiones a la vez. */
const PARALLEL = 6;

interface Pool {
  expansions: Expansion[];
  /** Cartas de cada expansión (undefined = aún no descargada o falló). */
  lists: (Card[] | undefined)[];
}

interface TopCard {
  card: Card;
  tier: RarityTier;
  price: number;
  expansionName: string;
}

/**
 * Buscador global (rediseño fase 12): busca una carta por nombre en TODAS las expansiones de un juego. Los
 * resultados salen según llegan las expansiones (6 a la vez, luego en caché), con filtros (las tengo / me faltan,
 * rareza) y orden (precio, rareza, expansión). Sin búsqueda: «¿Qué carta persigues hoy?» con las más caras del
 * juego (`prices/top.json`), tus objetivos y la lista de las más caras. Tocar una carta abre su ficha.
 */
@Component({
  selector: 'app-search-page',
  imports: [VinylComponent, IsVinylPipe, CardDetailComponent, CardSpreadComponent, DropdownComponent, HoloCardComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search.page.html',
  styleUrl: './search.page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class SearchPage {
  private readonly catalog = inject(CatalogService);
  protected readonly collection = inject(CollectionService);
  private readonly info = inject(CardInfoService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** `?juego=pokemon&q=charizard` para abrir una búsqueda directa. */
  readonly juego = input<string>();
  readonly q = input<string>();

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  protected readonly games = computed(() =>
    this.catalog.games.filter((g) => g.enabled && (!g.adminOnly || this.auth.isAdmin())),
  );
  /** Juegos en un desplegable (son muchos y crecen: nunca una fila de chips). */
  protected readonly gameOptions = computed<DropdownOption[]>(() => this.games().map((g) => ({ value: g.id, label: g.name })));
  protected readonly game = signal<GameId>('pokemon');
  protected readonly gameName = computed(() => this.catalog.game(this.game())?.name ?? '');
  protected readonly query = signal('');
  /** Lo buscado ('' = estado inicial). */
  protected readonly searched = signal('');
  protected readonly progress = signal<{ done: number; total: number } | null>(null);
  /** Expansiones que fallaron en la última búsqueda (se reintentan solo esas). */
  protected readonly failed = signal(0);
  private readonly found = signal<Omit<Hit, 'owned' | 'price'>[]>([]);
  private readonly priceFiles = signal<ReadonlyMap<string, PriceFile | null>>(new Map());
  protected readonly goals = signal<Goal[]>(loadGoals());

  protected readonly own = signal<OwnFilter>('all');
  protected readonly tier = signal<RarityTier | 'all'>('all');
  protected readonly sort = signal<HitSort>('price');
  protected readonly shown = signal(PAGE);
  protected readonly detail = signal<Hit | null>(null);

  private readonly pools = new Map<GameId, Pool>();
  private runId = 0;

  protected readonly searching = computed(() => this.progress() !== null);
  protected readonly isStart = computed(() => !this.searched());
  protected readonly nExpansions = resource({
    params: () => ({ game: this.game() }),
    loader: ({ params }) => this.catalog.expansions(params.game).then((e) => e.length),
  });

  // ── Resultados ──
  protected readonly hits = computed<Hit[]>(() => {
    const entries = this.collection.entries();
    const files = this.priceFiles();
    return this.found().map((h) => ({
      ...h,
      owned: (entries.get(h.card.id)?.count ?? 0) > 0,
      price: files.get(h.card.expansionId)?.prices[h.card.id]?.t,
    }));
  });
  protected readonly ownedCount = computed(() => this.hits().filter((h) => h.owned).length);
  protected readonly view = computed(() => sortHits(filterHits(this.hits(), this.own(), this.tier()), this.sort()));
  protected readonly page = computed(() => this.view().slice(0, this.shown()));
  /** Huecos de carta mientras sigue buscando (para que la rejilla no salte). */
  protected readonly ghosts = computed(() => {
    const p = this.progress();
    if (!p) return [];
    const left = Math.max(0, this.shown() - this.page().length);
    return Array.from({ length: Math.min(8, left) }, (_, i) => i);
  });
  protected readonly tierOptions = computed<DropdownOption[]>(() => {
    const present = new Set(this.hits().map((h) => h.tier));
    return [
      { value: 'all', label: 'Rareza: todas' },
      ...[...RARITY_TIER_ORDER].reverse().filter((t) => present.has(t)).map((t) => ({ value: t, label: TIER_LABELS[t] })),
    ];
  });
  protected readonly sortOptions: DropdownOption[] = (Object.keys(SORT_LABELS) as HitSort[]).map((k) => ({
    value: k,
    label: SORT_LABELS[k],
  }));
  protected readonly isGoal = computed(() =>
    this.goals().some((g) => g.gameId === this.game() && normalize(g.query) === normalize(this.searched())),
  );
  protected readonly empty = computed(() => !!this.searched() && !this.searching() && !this.failed() && !this.found().length);
  /** «¿Querías decir…?» con los nombres del juego ya descargados. */
  protected readonly suggestions = computed(() => {
    if (!this.empty()) return [];
    const pool = this.pools.get(this.game());
    const names = (pool?.lists ?? []).flatMap((l) => (l ?? []).map((c) => c.name));
    return didYouMean(this.searched(), names);
  });
  /** Coincidencias en otros juegos (solo los ya descargados en esta visita: buscar en todos sería bajarlo todo). */
  protected readonly elsewhere = computed(() => {
    if (!this.empty()) return [];
    const needle = normalize(this.searched());
    const out: { id: GameId; name: string; n: number }[] = [];
    for (const [id, pool] of this.pools) {
      if (id === this.game()) continue;
      const n = pool.lists.reduce((sum, l) => sum + (l ?? []).filter((c) => normalize(c.name).includes(needle)).length, 0);
      if (n) out.push({ id, name: this.catalog.game(id)?.name ?? id, n });
    }
    return out;
  });

  // ── Estado inicial: las más caras del juego ──
  protected readonly top = resource({
    params: () => ({ game: this.game() }),
    loader: async ({ params }): Promise<TopCard[]> => {
      const file = await fetch(`assets/data/${params.game}/prices/top.json`)
        .then((r) => (r.ok ? (r.json() as Promise<{ top: { id: string; e: string; p: number }[] }>) : null))
        .catch(() => null);
      if (!file?.top?.length) return [];
      const rows = file.top.slice(0, 5);
      const [expansions, ...lists] = await Promise.all([
        this.catalog.expansions(params.game),
        ...[...new Set(rows.map((r) => r.e))].map((e) => this.catalog.cards(params.game, e).catch(() => [] as Card[])),
      ]);
      const cards = new Map(lists.flat().map((c) => [c.id, c]));
      const adapter = this.catalog.adapter(params.game);
      return rows.flatMap((r) => {
        const card = cards.get(r.id);
        if (!card) return [];
        const expansionName = expansions.find((e) => e.id === r.e)?.name ?? '';
        return [{ card, tier: adapter.rarityTier(card.rarity), price: r.p, expansionName }];
      });
    },
  });
  protected readonly topList = computed(() => (this.top.hasValue() ? this.top.value() : []));
  /** Abanico: la más cara en el centro. */
  protected readonly topFan = computed<SpreadCard[]>(() => {
    const t = this.topList();
    const order = t.length >= 5 ? [3, 1, 0, 2, 4] : t.length >= 3 ? [1, 0, 2] : [0];
    return order
      .filter((i) => t[i])
      .map((i) => ({ key: t[i].card.id, card: t[i].card, tier: t[i].tier }));
  });
  protected readonly priceSource = computed(() =>
    this.game() === 'pokemon' || this.game() === 'magic' ? 'Cardmarket' : 'TCGplayer aprox.',
  );
  protected readonly quick = computed(() =>
    quickPicks([
      ...(SHOWCASE[this.game()] ?? []).flatMap((trio) => [trio[1], trio[0], trio[2]]).filter(Boolean).map((c) => c.name),
      ...this.topList().map((t) => t.card.name),
    ]),
  );

  constructor() {
    effect(() => {
      const game = this.juego();
      const q = this.q();
      untracked(() => {
        if (game && this.catalog.game(game as GameId)) this.game.set(game as GameId);
        if (q && normalize(q) !== normalize(this.searched())) {
          this.query.set(q);
          void this.run();
        }
      });
    });
  }

  protected euros = euros;
  protected tierLabel(t: RarityTier): string {
    return TIER_LABELS[t];
  }
  protected nameOf(id: GameId): string {
    return this.catalog.game(id)?.name ?? id;
  }
  protected owns(id: string): boolean {
    return (this.collection.entries().get(id)?.count ?? 0) > 0;
  }
  protected pct(g: Goal): number {
    return g.total ? Math.round(((g.owned ?? 0) / g.total) * 100) : 0;
  }

  protected pickGame(id: GameId): void {
    if (id === this.game()) return;
    this.game.set(id);
    this.tier.set('all');
    if (this.searched()) void this.run();
  }

  protected setOwn(v: OwnFilter): void {
    this.own.set(v);
    this.shown.set(PAGE);
  }
  protected setTier(v: string): void {
    this.tier.set(v as RarityTier | 'all');
    this.shown.set(PAGE);
  }

  protected go(q: string): void {
    this.query.set(q);
    void this.run();
  }

  protected clear(): void {
    this.runId++;
    this.query.set('');
    this.searched.set('');
    this.found.set([]);
    this.progress.set(null);
    this.failed.set(0);
    void this.router.navigate([], { queryParams: { juego: null, q: null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.field()?.nativeElement.focus();
  }

  protected focusField(): void {
    const el = this.field()?.nativeElement;
    el?.focus();
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /** «/» enfoca el campo (si no estás escribiendo en otro sitio ni hay una ficha abierta). */
  protected onKey(e: KeyboardEvent): void {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || this.detail()) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault();
    this.field()?.nativeElement.focus();
  }

  /** Busca en todas las expansiones del juego; los resultados salen según llegan. */
  protected async run(): Promise<void> {
    const q = this.query().trim();
    if (q.length < 2) return;
    const id = ++this.runId;
    const game = this.game();
    const needle = normalize(q);
    const adapter = this.catalog.adapter(game);
    this.searched.set(q);
    this.found.set([]);
    this.failed.set(0);
    this.own.set('all');
    this.tier.set('all');
    this.shown.set(PAGE);
    this.detail.set(null);
    void this.router.navigate([], { queryParams: { juego: game, q }, replaceUrl: true });

    let pool = this.pools.get(game);
    if (!pool) {
      try {
        const expansions = await this.catalog.expansions(game);
        pool = { expansions, lists: new Array(expansions.length) };
        this.pools.set(game, pool);
      } catch {
        if (id === this.runId) this.failed.set(1);
        return;
      }
    }
    if (id !== this.runId) return;
    const p = pool;
    const total = p.expansions.length;
    let done = 0;
    let failed = 0;
    const add = (i: number, cards: Card[]) => {
      const exp = p.expansions[i];
      const matches = cards
        .filter((card) => normalize(card.name).includes(needle))
        .map((card) => ({ card, expansionName: exp.name, order: i, tier: adapter.rarityTier(card.rarity) }));
      if (!matches.length) return;
      this.found.update((list) => [...list, ...matches]);
      void this.loadPrices(game, exp.id);
    };
    const pending: number[] = [];
    p.lists.length = total;
    for (let i = 0; i < total; i++) {
      const cards = p.lists[i];
      if (cards) {
        add(i, cards);
        done++;
      } else pending.push(i);
    }
    if (!pending.length) {
      this.progress.set(null);
      this.updateGoal(game, q);
      return;
    }
    this.progress.set({ done, total });
    const worker = async () => {
      for (let i = pending.shift(); i !== undefined; i = pending.shift()) {
        try {
          const cards = await this.catalog.cards(game, p.expansions[i].id);
          p.lists[i] = cards;
          if (id !== this.runId) return;
          add(i, cards);
        } catch {
          failed++;
        }
        if (id !== this.runId) return;
        this.progress.set({ done: ++done, total });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (id !== this.runId) return;
    this.progress.set(null);
    this.failed.set(failed);
    if (!failed) this.updateGoal(game, q);
  }

  private async loadPrices(game: GameId, expansionId: string): Promise<void> {
    if (this.priceFiles().has(expansionId)) return;
    const file = await this.info.prices(game, expansionId);
    this.priceFiles.update((m) => new Map(m).set(expansionId, file));
  }

  // ── Objetivos ──
  private goalOf(game: GameId, q: string): Goal {
    const missing = sortHits(
      this.hits().filter((h) => !h.owned),
      'rarity',
    ).slice(0, 3);
    return {
      gameId: game,
      query: q,
      owned: this.ownedCount(),
      total: this.hits().length,
      miss: missing.map((h) => ({ img: h.card.imageSmall, tier: h.tier })),
    };
  }

  protected saveGoal(): void {
    this.goals.update((list) => [...list, this.goalOf(this.game(), this.searched())]);
    saveGoals(this.goals());
    this.toast.show(`Objetivo guardado · ${this.ownedCount()} de ${this.hits().length}`, 'check');
  }

  protected removeGoal(goal: Goal): void {
    this.goals.update((list) => list.filter((g) => g !== goal));
    saveGoals(this.goals());
  }

  protected openGoal(goal: Goal): void {
    this.game.set(goal.gameId);
    this.go(goal.query);
  }

  /** Tras buscar, refresca el progreso guardado del objetivo (si lo es). */
  private updateGoal(game: GameId, q: string): void {
    const list = this.goals();
    const i = list.findIndex((g) => g.gameId === game && normalize(g.query) === normalize(q));
    if (i < 0) return;
    const next = [...list];
    next[i] = { ...this.goalOf(game, next[i].query) };
    this.goals.set(next);
    saveGoals(next);
  }

  // ── Ficha ──
  private readonly detailIndex = computed(() => {
    const d = this.detail();
    return d ? this.view().findIndex((h) => h.card.id === d.card.id) : -1;
  });
  protected readonly detailNav = computed(() => cardNavOf(this.view(), this.detailIndex(), (h) => h.card, 'Buscar'));
  protected stepDetail(dir: -1 | 1): void {
    const next = stepIn(this.view(), this.detailIndex(), dir);
    if (next) this.detail.set(next);
  }
  protected openTop(t: TopCard): void {
    const order = 0;
    this.detail.set({ card: t.card, tier: t.tier, expansionName: t.expansionName, order, owned: this.owns(t.card.id), price: t.price });
  }

  protected resetPage(): void {
    this.shown.set(PAGE);
  }
  protected more(): void {
    this.shown.update((n) => n + PAGE);
  }

  /** Ordenador (≥1024): abanico más grande. */
  protected readonly wide = signal(typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches);
}
