import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { CardValuesService } from '../../core/economy/card-values.service';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { CatalogService } from '../../core/data/catalog.service';
import { computePoints, countsFromEntries, totalsOf } from '../../core/economy/points';
import { Card, CollectionEntry, GameId, RARITY_TIER_ORDER, RarityTier, TIER_LABELS } from '../../core/models';
import { SocialExtrasService } from '../../core/social/extras.service';
import { GradedShowcaseComponent } from '../grading/graded-showcase.component';
import { compareCollections, SocialService } from '../../core/social/social.service';
import { TradeDraftService } from '../../core/social/trade-draft.service';
import { DAILY_GOLDEN_LIMIT, DAILY_TRADE_LIMIT, GOLDEN_LIMIT_MESSAGE, GOLDEN_ONE_MESSAGE, goldenIn, goldenNames, goldenSidesOk, TRADE_LIMIT_MESSAGE } from '../../core/social/trade-limit';
import { NO_DUST, TradeDust, tradeErrorMessage, TradeLine, TradeService } from '../../core/social/trade.service';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { GroupHeaderComponent } from '../../shared/components/trade-pick/group-header.component';
import { PickCardComponent } from '../../shared/components/trade-pick/pick-card.component';
import { MesaSide, TradeMesaComponent } from '../../shared/components/trade-pick/trade-mesa.component';
import { TradeTrayComponent } from '../../shared/components/trade-pick/trade-tray.component';
import { itemsValue, mesaOk } from '../../shared/components/trade-pick/trade-values';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { timeAgo } from '../../shared/pipes/time-ago.pipe';
import { ToastService } from '../../shared/services/toast.service';
import { DuelSheetComponent } from './duel-sheet.component';
import {
  ExpansionInfo,
  FRIEND_SORTS,
  FriendItem,
  FriendSort,
  filterItems,
  groupByExpansion,
  itemFromLine,
  pendingWith,
  proposalSummary,
  readMesa,
  StoredMesa,
  writeMesa,
} from './friend-trade';
import { POINT_GAMES, TRADE_GAMES, storeSocialGame, storedSocialGame } from './social-game';

type Tab = 'cambiar' | 'coleccion';
/** Ancho mínimo de carta en la rejilla del ordenador (igual que `.pgrid` en el SCSS) y su hueco. */
const CARD_MIN = 140;
const CARD_GAP = 14;
/** Grupos abiertos al entrar (el resto, plegados). */
const GROUPS_OPEN = 3;
const COMPS_FIRST = 10;

/**
 * Perfil de un amigo (rediseño fase 13.3, `PerfilEscritorio/Movil.dc.html`): cabecera con puntos y puesto, aviso de
 * cambio pendiente, pestañas Cambiar (listas agrupadas por expansión + mesa fija en el ordenador / bandeja y hoja en
 * el móvil, guardada en el dispositivo por amigo) y Su colección (vitrina, expansiones comparadas, mejores tiradas).
 */
@Component({
  selector: 'app-friend-page',
  imports: [
    DropdownComponent,
    DuelSheetComponent,
    GradedShowcaseComponent,
    GroupHeaderComponent,
    HoloCardComponent,
    PickCardComponent,
    RarityLabelPipe,
    RouterLink,
    TradeMesaComponent,
    TradeTrayComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './friend.page.html',
  styleUrl: './friend.page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class FriendPage {
  private readonly social = inject(SocialService);
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  private readonly tradesApi = inject(TradeService);
  private readonly values = inject(CardValuesService);
  /** Valor de una línea de un cambio ya enviado (su expansión si la trae; si no, la de tu colección o el tier). */
  private readonly lineValue = (l: TradeLine): number => {
    const e = this.collection.entries().get(l.cardId);
    return this.values.craft({ gameId: l.gameId ?? e?.gameId, expansionId: l.expansionId ?? e?.expansionId, rarity: l.rarity, tier: l.tier });
  };
  private readonly extras = inject(SocialExtrasService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Parámetro de ruta */
  readonly username = input.required<string>();
  /** `?retar=1` (desde Social → Retar a un amigo): abre el reto al entrar. */
  readonly retar = input<string>();

  protected readonly tab = signal<Tab>('cambiar');
  private readonly duelSheet = viewChild(DuelSheetComponent);

  /**
   * Tiempo real: si el amigo abre sobres mientras miras su perfil, sus cartas nuevas aparecen solas. Cada 5 min como
   * mucho: recarga su colección entera (miles de filas) y cada 20 s agotaba el tráfico del plan de Supabase (16-12-2026).
   */
  private readonly _live = (() => {
    const destroy = inject(DestroyRef);
    let stop: (() => void) | null = null;
    const friendId = computed(() => this.data.value()?.profile.id ?? null);
    effect(() => {
      const id = friendId();
      stop?.();
      stop = id ? this.social.live([{ table: 'pack_openings', filter: `user_id=eq.${id}` }], () => {
            this.social.forgetCollection(id);
            this.data.reload();
          }, 300_000) : null;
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
      const pointGames = new Set<string>(POINT_GAMES.map((g) => g.id));
      const totals = totalsOf(allExpansions.flat());
      // Puntos totales (todos los juegos), igual que en el ranking.
      const points = computePoints(
        countsFromEntries(entries.filter((e) => pointGames.has(e.gameId))),
        totals,
        tiers.get(profile.id) ?? {},
        challengePoints.get(profile.id) ?? 0,
      );
      const games = new Set(entries.map((e) => e.gameId)).size;
      // Su top 9, con los datos de cada carta.
      const binderCards: { card: Card; tier: RarityTier }[] = [];
      for (const b of binder) {
        const card = (await this.catalog.cards(b.gameId, b.expansionId).catch(() => [] as Card[])).find((c) => c.id === b.cardId);
        if (card) binderCards.push({ card, tier: this.catalog.adapter(b.gameId).rarityTier(card.rarity) });
      }
      return { profile, entries, points, games, binderCards, tiers, totals, challengePoints };
    },
  });
  protected readonly profileOk = computed(() => (this.data.hasValue() ? this.data.value() : null));
  /** Sus fundas reveladas (vitrina de tasación). */
  protected readonly slabs = resource({
    params: () => this.profileOk()?.profile.id,
    loader: ({ params }) => this.extras.gradedShowcase(params),
  });

  /** Su puesto en el ranking por puntos (no bloquea: si falla, no sale). */
  protected readonly rank = resource({
    params: () => this.profileOk() ?? undefined,
    loader: async ({ params: d }) => {
      const [rows, counts] = await Promise.all([this.social.leaderboard(), this.social.expansionCounts()]);
      const pointGames = new Set<string>(POINT_GAMES.map((g) => g.id));
      const pts = rows.map((r) => ({
        id: r.id,
        total: computePoints(
          counts.filter((c) => c.userId === r.id && pointGames.has(c.gameId)),
          d.totals,
          d.tiers.get(r.id) ?? {},
          d.challengePoints.get(r.id) ?? 0,
        ).total,
      }));
      pts.sort((a, b) => b.total - a.total);
      const i = pts.findIndex((p) => p.id === d.profile.id);
      return i >= 0 ? i + 1 : null;
    },
  });

  /** Sus mejores tiradas recientes (Su colección). */
  protected readonly pulls = resource({
    params: () => (this.tab() === 'coleccion' ? this.profileOk()?.profile.id : undefined),
    loader: ({ params }) => this.extras.recentPullsOf(params).catch(() => []),
  });

  // ── Cambio pendiente con este amigo ──
  private readonly _loadTrades = (() => {
    void this.tradesApi.load().catch(() => undefined);
  })();
  protected readonly pending = computed(() => {
    const d = this.profileOk();
    const me = this.auth.user()?.id;
    return d && me ? pendingWith(this.tradesApi.trades(), me, d.profile.id) : { mine: null, theirs: null };
  });
  protected readonly theirsText = computed(() => {
    const t = this.pending().theirs;
    return t ? proposalSummary(t) : '';
  });

  // ── Juego (desplegable: son muchos) ──
  /** Comparación con todos los juegos (para los contadores del desplegable y validar la mesa guardada). */
  private readonly allCmp = computed(() => {
    const d = this.profileOk();
    return d ? compareCollections(this.collection.entries(), d.entries) : null;
  });
  private readonly perGame = computed(() => {
    const m = new Map<string, number>();
    const cmp = this.allCmp();
    const tradeable = new Set<string>(TRADE_GAMES.map((g) => g.id));
    for (const e of [...(cmp?.theyCanGive ?? []), ...(cmp?.youCanGive ?? [])]) if (tradeable.has(e.gameId)) m.set(e.gameId, (m.get(e.gameId) ?? 0) + 1);
    return m;
  });
  private readonly draft = inject(TradeDraftService).take();
  protected readonly game = linkedSignal<ReturnType<FriendPage['allCmp']>, GameId>({
    source: () => this.allCmp(),
    computation: (cmp, prev) => {
      if (prev && prev.source) return prev.value;
      if (this.draft && TRADE_GAMES.some((g) => g.id === this.draft!.gameId)) return this.draft.gameId;
      const stored = TRADE_GAMES.some((g) => g.id === storedSocialGame()) ? storedSocialGame() : 'pokemon';
      if (!cmp || (this.perGame().get(stored) ?? 0) > 0) return stored;
      // Si en tu juego de siempre no hay nada que cambiar, el que más tenga.
      const best = [...this.perGame()].sort((a, b) => b[1] - a[1])[0];
      return (best?.[0] as GameId | undefined) ?? stored;
    },
  });
  protected readonly gameOpts = computed<DropdownOption[]>(() =>
    TRADE_GAMES.map((g) => {
      const n = this.perGame().get(g.id) ?? 0;
      return { value: g.id, label: n ? `${g.name} · ${n}` : g.name };
    }),
  );
  protected setGame(id: string | null): void {
    if (!id || id === this.game()) return;
    this.game.set(id as GameId);
    storeSocialGame(id as GameId);
  }

  private readonly expansions = resource({
    params: () => this.game(),
    loader: ({ params }) => this.catalog.expansions(params),
  });
  private readonly expInfo = computed(() => {
    const m = new Map<string, ExpansionInfo>();
    for (const e of this.expansions.value() ?? []) m.set(e.id, { name: e.name, releaseDate: e.releaseDate, totalCards: e.totalCards });
    return m;
  });

  // ── Listas del modo cambio ──
  protected readonly side = signal<MesaSide>(this.draft ? 'give' : 'get');
  protected readonly q = signal('');
  /**
   * Expansión elegida en las pestañas de arriba ('' = todas). null = sin elegir: se abre la que más cartas tiene, así no
   * hay que bajar por todas las expansiones apiladas (usuario, 05-12-2026).
   */
  protected readonly fExp = linkedSignal<GameId, string | null>({ source: this.game, computation: () => null });
  protected readonly fTier = signal('');
  protected readonly sort = signal<FriendSort>('value');
  protected readonly sorts: DropdownOption[] = FRIEND_SORTS.map((s) => ({ value: s.value, label: s.label }));
  protected readonly tierOpts: DropdownOption[] = [
    { value: '', label: 'Todas las rarezas' },
    ...RARITY_TIER_ORDER.map((t) => ({ value: t, label: TIER_LABELS[t] })),
  ];

  /** Cartas de las dos listas del juego elegido, con sus datos (carga solo las expansiones implicadas). */
  protected readonly items = resource({
    params: () => {
      const cmp = this.allCmp();
      const game = this.game();
      return cmp ? { game, get: cmp.theyCanGive.filter((e) => e.gameId === game), give: cmp.youCanGive.filter((e) => e.gameId === game) } : undefined;
    },
    loader: async ({ params: { game, get, give } }) => ({ get: await this.resolve(game, get), give: await this.resolve(game, give) }),
  });
  protected readonly counts = computed(() => {
    const cmp = this.allCmp();
    const game = this.game();
    return {
      get: cmp?.theyCanGive.filter((e) => e.gameId === game).length ?? 0,
      give: cmp?.youCanGive.filter((e) => e.gameId === game).length ?? 0,
    };
  });
  /** Pestañas de expansión de la lista que se ve, de la que más cartas tiene a la que menos. */
  protected readonly expChips = computed(() => {
    const list = (this.side() === 'get' ? this.items.value()?.get : this.items.value()?.give) ?? [];
    const n = new Map<string, number>();
    for (const i of list) n.set(i.expansionId, (n.get(i.expansionId) ?? 0) + 1);
    const info = this.expInfo();
    return [...n].map(([id, count]) => ({ id, count, name: info.get(id)?.name ?? id })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  });
  protected readonly sideTotal = computed(() => this.expChips().reduce((s, c) => s + c.count, 0));
  /** La expansión que se ve: la elegida o, sin elegir (y sin buscar), la que más cartas tiene. */
  protected readonly selExp = computed(() => {
    const f = this.fExp();
    if (f !== null) return this.expChips().some((c) => c.id === f) || f === '' ? f : (this.expChips()[0]?.id ?? '');
    return this.q().trim() ? '' : (this.expChips()[0]?.id ?? '');
  });
  /** Etiqueta de cada carta: las de su lista te faltan a ti; las de la tuya le faltan a él. */
  protected readonly badge = computed(() =>
    this.side() === 'get' ? { text: 'Te falta', kind: 'me' as const } : { text: 'Le falta', kind: 'them' as const },
  );
  protected readonly filtering = computed(() => !!(this.q().trim() || this.fExp() || this.fTier()));
  protected readonly groups = computed(() => {
    const list = this.side() === 'get' ? this.items.value()?.get : this.items.value()?.give;
    return groupByExpansion(filterItems(list ?? [], { q: this.q(), expansionId: this.selExp(), tier: this.fTier(), sort: this.sort() }), this.expInfo());
  });
  /** Tu % en cada expansión (cabecera de grupo). */
  protected groupMeta(expansionId: string): string {
    const total = this.expInfo().get(expansionId)?.totalCards ?? 0;
    const mine = this.collection.uniqueByExpansion().get(expansionId) ?? 0;
    return total ? `tú ${Math.floor((mine / total) * 100)} %` : '';
  }
  private readonly openOverride = linkedSignal<GameId, ReadonlyMap<string, boolean>>({ source: this.game, computation: () => new Map() });
  private readonly shownOverride = linkedSignal<GameId, ReadonlyMap<string, number>>({ source: this.game, computation: () => new Map() });
  protected isOpen(id: string, index: number): boolean {
    return this.openOverride().get(id) ?? (this.filtering() || index < GROUPS_OPEN);
  }
  protected toggleGroup(id: string, index: number): void {
    const next = !this.isOpen(id, index);
    this.openOverride.update((m) => new Map(m).set(id, next));
  }
  /** Columnas de la rejilla según el ancho de la lista: cada grupo enseña una fila (dos en el móvil) y «Ver más» añade 4. */
  private readonly listWidth = signal(0);
  private readonly cols = computed(() => {
    const w = this.listWidth();
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && w) return Math.max(1, Math.floor((w + CARD_GAP) / (CARD_MIN + CARD_GAP)));
    return typeof window !== 'undefined' && window.innerWidth >= 700 ? 6 : 3;
  });
  private readonly groupFirst = computed(() => (this.cols() <= 3 ? this.cols() * 2 : this.cols()));
  private readonly _measure = (() => {
    const destroy = inject(DestroyRef);
    let ro: ResizeObserver | null = null;
    effect(() => {
      const el = this.listEl()?.nativeElement;
      ro?.disconnect();
      if (!el || typeof ResizeObserver === 'undefined') return;
      ro = new ResizeObserver(() => this.listWidth.set(el.clientWidth));
      ro.observe(el);
    });
    destroy.onDestroy(() => ro?.disconnect());
  })();
  private readonly listEl = viewChild<ElementRef<HTMLElement>>('list');
  protected shown(id: string): number {
    return this.shownOverride().get(id) ?? this.groupFirst();
  }
  protected showMore(id: string): void {
    this.shownOverride.update((m) => new Map(m).set(id, this.shown(id) + this.cols() * 4));
  }
  protected clearFilters(): void {
    this.q.set('');
    this.fExp.set(null);
    this.fTier.set('');
  }

  // ── Mesa (guardada en el dispositivo por amigo) ──
  protected readonly mesa = linkedSignal<string, StoredMesa>({ source: this.username, computation: (u) => readMesa(u) });
  private readonly _persist = effect(() => writeMesa(this.username(), this.mesa()));
  /** Lo guardado que sigue siendo posible (la otra persona aún la tiene repetida y a ti te falta, o al revés). */
  private readonly validMesa = computed<StoredMesa>(() => {
    const m = this.mesa();
    const cmp = this.allCmp();
    if (!cmp) return m;
    const they = new Set(cmp.theyCanGive.map((e) => e.cardId));
    const you = new Set(cmp.youCanGive.map((e) => e.cardId));
    return { get: m.get.filter((i) => they.has(i.id)), give: m.give.filter((i) => you.has(i.id)) };
  });
  protected readonly mesaGet = computed(() => {
    const t = this.pending().mine;
    return t ? t.request.map((l) => itemFromLine(l, this.lineValue)) : this.validMesa().get;
  });
  protected readonly mesaGive = computed(() => {
    const t = this.pending().mine;
    return t ? t.offer.map((l) => itemFromLine(l, this.lineValue)) : this.validMesa().give;
  });
  protected readonly sent = computed(() => !!this.pending().mine);
  /** Polvo del cambio (en una sola dirección). No se guarda con la mesa: se pone al proponer. */
  protected readonly mesaDust = linkedSignal<string, TradeDust>({ source: this.username, computation: () => NO_DUST });
  protected readonly giveDust = computed(() => { const t = this.pending().mine; return t ? (t.offerDust ?? 0) : this.mesaDust().offer; });
  protected readonly getDust = computed(() => { const t = this.pending().mine; return t ? (t.requestDust ?? 0) : this.mesaDust().request; });
  protected readonly myDust = computed(() => this.collection.wallet().dust);
  protected readonly dustEnabled = computed(() => this.tradesApi.dustReady() && !!this.auth.user());
  protected setDust(e: { side: MesaSide; amount: number }): void {
    this.mesaDust.set(e.side === 'give' ? { offer: e.amount, request: 0 } : { offer: 0, request: e.amount });
  }
  protected readonly mesaCount = computed(() => this.mesaGet().length + this.mesaGive().length);
  private readonly selectedIds = computed(() => new Set([...this.validMesa().get, ...this.validMesa().give].map((i) => i.id)));
  protected isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }
  protected toggle(item: FriendItem): void {
    if (this.sent()) {
      this.toast.show('Ya tienes una propuesta enviada a este amigo: cancélala para hacer otra.', 'swap', 3200);
      return;
    }
    const side = this.side();
    this.mesa.update((m) => {
      const list = m[side];
      const next = list.some((i) => i.id === item.id) ? list.filter((i) => i.id !== item.id) : [...list, item];
      return { ...m, [side]: next };
    });
    this.msg.set(null);
  }
  protected removeFromMesa(e: { side: MesaSide; id: string }): void {
    this.mesa.update((m) => ({ ...m, [e.side]: m[e.side].filter((i) => i.id !== e.id) }));
  }
  protected clearMesa(): void {
    this.mesa.set({ get: [], give: [] });
    this.mesaDust.set(NO_DUST);
  }
  protected pickSide(side: MesaSide): void {
    this.side.set(side);
    this.mesaSheet.set(false);
    this.tab.set('cambiar');
  }

  /** Repetidas elegidas en el Inventario («Ofrecer en un cambio»): entran en la mesa al cargar sus datos. */
  private readonly _draftIn = effect(() => {
    const d = this.draft;
    const give = this.items.value()?.give;
    if (!d || !give || this.game() !== d.gameId || this.draftDone) return;
    this.draftDone = true;
    const ids = new Set(d.cardIds);
    const add = give.filter((i) => ids.has(i.id));
    this.mesa.update((m) => ({ ...m, give: [...m.give.filter((i) => !ids.has(i.id)), ...add] }));
  });
  private draftDone = false;

  // ── Enviar / cancelar ──
  protected readonly busy = signal(false);
  protected readonly msg = signal<{ ok: boolean; text: string } | null>(null);
  protected async send(): Promise<void> {
    const d = this.profileOk();
    const get = this.validMesa().get;
    const give = this.validMesa().give;
    if (!d || this.busy() || !(get.length + give.length)) return;
    const dust = this.mesaDust();
    if (!mesaOk(itemsValue(give) + dust.offer, itemsValue(get) + dust.request)) {
      this.msg.set({ ok: false, text: 'Pides más del doble de lo que das: añade alguna carta o quita otra.' });
      return;
    }
    if (this.tradesApi.doneToday() >= DAILY_TRADE_LIMIT) {
      this.msg.set({ ok: false, text: TRADE_LIMIT_MESSAGE });
      return;
    }
    const golden = goldenIn([...give, ...get]);
    const which = golden ? ` (Dorada${golden > 1 ? 's' : ''}: ${goldenNames([...give, ...get])}.)` : '';
    if (!goldenSidesOk(give, get)) {
      this.msg.set({ ok: false, text: GOLDEN_ONE_MESSAGE + which });
      return;
    }
    if (golden && this.tradesApi.goldenToday() >= DAILY_GOLDEN_LIMIT) {
      this.msg.set({ ok: false, text: GOLDEN_LIMIT_MESSAGE + which });
      return;
    }
    const line = (i: FriendItem): TradeLine => ({
      cardId: i.id,
      qty: 1,
      name: i.name,
      rarity: i.rarity,
      tier: i.tier,
      imageSmall: i.imageSmall,
      gameId: i.gameId,
      expansionId: i.expansionId,
    });
    this.busy.set(true);
    this.msg.set(null);
    try {
      await this.tradesApi.propose(d.profile.id, give.map(line), get.map(line), dust);
      this.mesa.set({ get: [], give: [] });
      this.mesaDust.set(NO_DUST);
      this.toast.show(`Propuesta enviada a ${d.profile.username}`, 'swap');
    } catch (err) {
      this.msg.set({ ok: false, text: tradeErrorMessage(err) });
    } finally {
      this.busy.set(false);
    }
  }
  protected async cancelSent(): Promise<void> {
    const t = this.pending().mine;
    if (!t || this.busy()) return;
    this.busy.set(true);
    this.msg.set(null);
    try {
      await this.tradesApi.cancel(t.id);
      this.toast.show('Propuesta cancelada', 'check');
    } catch (err) {
      this.msg.set({ ok: false, text: tradeErrorMessage(err) });
    } finally {
      this.busy.set(false);
    }
  }

  // ── Hoja de la mesa (móvil) ──
  protected readonly mesaSheet = signal(false);
  private returnFocus: HTMLElement | null = null;
  protected openMesaSheet(): void {
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.mesaSheet.set(true);
    setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('.msheet .msheet__x')?.focus());
  }
  protected closeMesaSheet(): void {
    this.mesaSheet.set(false);
    this.returnFocus?.focus();
  }
  protected onKey(e: KeyboardEvent): void {
    if (!this.mesaSheet()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.closeMesaSheet();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...this.el.nativeElement.querySelectorAll<HTMLElement>('.msheet button:not([disabled])')];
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

  // ── Cabecera ──
  protected challenge(): void {
    const d = this.profileOk();
    if (d) this.duelSheet()?.open({ id: d.profile.id, username: d.profile.username }, this.game());
  }
  private readonly _retar = effect(() => {
    if (this.retar() && this.profileOk() && !this.retarDone) {
      this.retarDone = true;
      setTimeout(() => this.challenge());
    }
  });
  private retarDone = false;
  protected goCambiar(): void {
    this.tab.set('cambiar');
    setTimeout(() => this.el.nativeElement.querySelector('#cambiar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  // ── Su colección ──
  /** Vitrina: 9 huecos (los que falten, rayados). */
  protected readonly emptySlots = computed(() => Array.from({ length: Math.max(0, 9 - (this.profileOk()?.binderCards.length ?? 0)) }, (_, i) => i));
  /** Expansiones del juego que tenéis empezadas alguno de los dos, comparadas. */
  protected readonly comps = computed(() => {
    const d = this.profileOk();
    if (!d) return [];
    const theirs = new Map<string, number>();
    for (const e of d.entries) if (e.gameId === this.game()) theirs.set(e.expansionId, (theirs.get(e.expansionId) ?? 0) + 1);
    const mine = this.collection.uniqueByExpansion();
    return (this.expansions.value() ?? [])
      .map((e) => {
        const a = e.totalCards ? Math.floor(((mine.get(e.id) ?? 0) / e.totalCards) * 100) : 0;
        const b = e.totalCards ? Math.floor(((theirs.get(e.id) ?? 0) / e.totalCards) * 100) : 0;
        return { id: e.id, name: e.name, a, b, any: (mine.get(e.id) ?? 0) + (theirs.get(e.id) ?? 0) };
      })
      .filter((x) => x.any > 0)
      .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b) || y.any - x.any);
  });
  protected readonly compsShown = signal(COMPS_FIRST);

  // ── Utilidades ──
  protected fmt(n: number): string {
    return n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
  }
  protected ago(ms: number): string {
    return timeAgo(ms);
  }
  protected initial(name: string): string {
    return name.slice(0, 1).toUpperCase();
  }
  protected gameName(): string {
    return TRADE_GAMES.find((g) => g.id === this.game())?.name ?? '';
  }
  protected errorText(): string {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'Sin conexión. Si tenías cartas en la mesa, siguen guardadas.';
    return 'Si tenías cartas en la mesa, siguen guardadas.';
  }

  private async resolve(game: GameId, entries: readonly CollectionEntry[]): Promise<FriendItem[]> {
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
          .map(({ e, card }): FriendItem => {
            const tier = adapter.rarityTier(card.rarity);
            return {
              id: card.id,
              name: card.name,
              imageSmall: card.imageSmall,
              tier,
              rarity: card.rarity,
              value: this.values.craft({ gameId: game, expansionId, rarity: card.rarity, tier }),
              count: e.count,
              gameId: game,
              expansionId,
            };
          });
      }),
    );
    return lists.flat();
  }
}
