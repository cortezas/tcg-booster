import { isRouletteGame } from '../../core/data/adapters/cs2/cs2-rarities';
import { LegoSetsComponent } from '../../shared/components/lego-sets/lego-sets.component';
import { GameCardComponent } from '../../shared/components/game-card/game-card.component';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { setWweViewAsUser, wweViewAsUser } from '../../core/data/adapters/wwe/wwe.adapter';
import { AuthService } from '../../core/auth/auth.service';
import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, input, resource, signal, untracked } from '@angular/core';
import { CardValuesService } from '../../core/economy/card-values.service';
import { useCardPlaceholder } from '../../shared/card-placeholder';
import { OfflineService } from '../../core/data/offline.service';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { Card, CollectionEntry, GameId, RARITY_TIER_ORDER, RarityTier, TIER_LABELS, tierScore } from '../../core/models';
import { SocialService } from '../../core/social/social.service';
import { reverseName } from '../../core/data/reverse-name';
import { CardInfoService, euros, reverseCheck } from '../../core/data/card-info.service';
import { duplicatesOf, dustFor, dustPlan } from '../../core/economy/dust';
import { InsufficientDustError } from '../../core/collection/collection.repository';
import { ToastService } from '../../shared/services/toast.service';
import { packSize, resolvePackConfig } from '../../core/pack/pack-config.resolver';
import { boostOdds, expansionAbbr, oddsText, packOdds } from '../../core/pack/pack-odds';
import { boostReason } from '../../core/economy/daily';
import { coverCard, dominantColor, proxiedImage } from '../../core/pack/pack-art';
import { PackThumbComponent } from '../../shared/components/pack-thumb/pack-thumb.component';
import { BOX_SIZE, boostRule } from '../../core/pack/pack-boost';

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'binder' ? 'binder' : 'grid';
  } catch {
    return 'grid';
  }
}
import { CardDetailComponent, CardNav, cardNavOf, stepIn } from './components/card-detail.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { SeriesLabelPipe } from '../../shared/pipes/series-label.pipe';
import { ArmaTileComponent } from '../../shared/components/cs2/arma-tile.component';
import { CajaArtComponent } from '../../shared/components/cs2/caja-art.component';
import { InspeccionComponent } from '../../shared/components/cs2/inspeccion.component';
import { CS2_RARITY_ORDER } from '../../core/data/adapters/cs2/cs2-rarities';
import { bestFloats } from '../inventory/inventory';

type OwnershipFilter = 'all' | 'owned' | 'missing' | 'dups' | 'fav' | 'wish';
type ViewMode = 'grid' | 'binder';

/** Cartas por página de la carpeta (3×3, como las de verdad). */
export const BINDER_PAGE = 9;
const VIEW_KEY = 'tb-collection-view';

interface CardView {
  card: Card;
  tier: RarityTier;
  count: number;
  /** Copias en holo inverso. */
  reverse: number;
  forYou: boolean;
}

@Component({
  selector: 'app-collection-page',
  imports: [LegoSetsComponent, GameCardComponent, RouterLink, CardDetailComponent, RarityLabelPipe, SeriesLabelPipe, PackThumbComponent, ArmaTileComponent, CajaArtComponent, InspeccionComponent, VinylComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './collection.page.html',
  styleUrl: './collection.page.scss',
})
export class CollectionPage {
  private readonly catalog = inject(CatalogService);
  private readonly values = inject(CardValuesService);
  protected readonly offline = inject(OfflineService);
  protected readonly noImage = useCardPlaceholder;
  protected readonly offlineMsg = signal<string | null>(null);

  protected async downloadOffline(): Promise<void> {
    if (this.offline.progress()) return;
    this.offlineMsg.set(null);
    try {
      const r = await this.offline.download(this.gameId(), this.expansionId());
      this.offlineMsg.set(r.failed ? `Descargada (${r.failed} imágenes no se pudieron bajar).` : 'Lista para abrir sobres sin conexión.');
    } catch {
      this.offlineMsg.set('No se pudo descargar. Comprueba la conexión.');
    }
  }
  protected readonly collection = inject(CollectionService);
  private readonly auth = inject(AuthService);
  /** Admin en WWE: botón «Ver como usuario» (solo Stadium Club 2026 y sus cartas con foto). */
  protected readonly wweAsUser = computed(() => (this.gameId() === 'wwe' && this.auth.isAdmin() ? wweViewAsUser() : null));
  protected toggleWweAsUser(): void {
    setWweViewAsUser(!wweViewAsUser());
    location.reload();
  }
  private readonly social = inject(SocialService);
  private readonly info = inject(CardInfoService);

  /** Parámetros de ruta */
  readonly gameId = input.required<GameId>();
  /** "holo inverso", "foil" (Magic) o "refractor" (WWE). */
  protected readonly revName = computed(() => reverseName(this.gameId()));
  readonly expansionId = input.required<string>();
  /** Query param `?de=usuario`: ver la colección de un amigo (solo lectura). */
  readonly de = input<string>();
  /** Query param `?carta=<id>`: abre su ficha al cargar (atajo desde Misiones: ver o fabricar la que falta). */
  readonly carta = input<string>();
  private cartaOpened: string | null = null;
  private readonly openCarta = effect(() => {
    const id = this.carta();
    const list = this.views();
    if (!id || id === this.cartaOpened || list.length === 0) return;
    const v = list.find((x) => x.card.id === id);
    if (!v) return;
    this.cartaOpened = id;
    untracked(() => this.open(v));
  });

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
    const list = this.data.value().cards.map((c) => ({
      ...c,
      count: entries.get(c.card.id)?.count ?? 0,
      reverse: entries.get(c.card.id)?.reverseCount ?? 0,
      // Viendo a un amigo: la tiene repetida y a ti te falta (candidata a cambio).
      forYou: !!this.de() && (entries.get(c.card.id)?.count ?? 0) >= 2 && !mine.has(c.card.id),
    }));
    // Cajas de armas: como en el juego, de la más rara a la menos y los ★ (cuchillos y guantes) al final.
    if (this.isCs2()) {
      const rank = (r: string) => (r === 'Excepcional' ? 99 : CS2_RARITY_ORDER.indexOf(r));
      list.sort((a, b) => rank(a.card.rarity) - rank(b.card.rarity) || a.card.name.localeCompare(b.card.name));
    }
    return list;
  });

  // ── Cajas de armas (CS2): misma página que el resto, con la caja, armas y la inspección 2.5D ──
  /** Se abre como caja de armas (CS2 y Valorant). Contratos y desgaste, solo CS2 (`isRealCs2`). */
  protected readonly isCs2 = computed(() => isRouletteGame(this.gameId()));
  protected readonly isRealCs2 = computed(() => this.gameId() === 'cs2');
  /** Mejor float de cada arma que tienes (del histórico; solo en las cajas). */
  private readonly floats = resource({
    params: () => (this.isRealCs2() && !this.de() ? this.collection.packsOpened() : undefined),
    loader: async () => {
      const [openings, extra] = await Promise.all([this.collection.gameOpenings('cs2'), this.collection.getContractFloats()]);
      return bestFloats(openings, extra);
    },
  });
  protected floatOf(id: string): number | null {
    return this.floats.hasValue() ? (this.floats.value().get(id) ?? null) : null;
  }
  /** Arma inspeccionada (por id: así se actualizan las copias al comprar o vender). */
  protected readonly inspectingId = signal<string | null>(null);
  protected readonly inspecting = computed(() => {
    const id = this.inspectingId();
    return id ? (this.views().find((v) => v.card.id === id) ?? null) : null;
  });
  private readonly toast = inject(ToastService);
  protected readonly trading = signal(false);
  protected readonly walletDust = computed(() => this.collection.wallet().dust);
  private valueRef(v: CardView) {
    return { gameId: this.gameId() as GameId, expansionId: this.expansionId(), rarity: v.card.rarity, tier: v.tier };
  }
  /** Comprar con polvo un arma de la caja (como "Comprarla" en las cartas; mismo precio que fabricar). */
  protected buyCost(v: CardView): number {
    return this.values.craft(this.valueRef(v));
  }
  /** Lo que da vender sus repetidas (se queda 1, la StatTrak™ si la hay). */
  private sellPlan(v: CardView) {
    return dustPlan(v.count, v.reverse, v.count - 1);
  }
  protected sellGain(v: CardView): number {
    return dustFor(v.tier, this.sellPlan(v), this.inspectDust(v));
  }
  protected async buyArma(v: CardView): Promise<void> {
    const cost = this.buyCost(v);
    if (this.trading() || this.walletDust() < cost) return;
    this.trading.set(true);
    try {
      await this.collection.craft({ cardId: v.card.id, gameId: this.gameId() as GameId, expansionId: this.expansionId() }, v.tier, { rarity: v.card.rarity, cost });
      this.toast.show(`¡${v.card.name} ya es tuya!`, 'check');
    } catch (err) {
      this.toast.show(err instanceof InsufficientDustError ? err.message : 'No se pudo comprar. Inténtalo otra vez.');
    } finally {
      this.trading.set(false);
    }
  }
  protected async sellArma(v: CardView): Promise<void> {
    const plan = this.sellPlan(v);
    const qty = plan.normal + plan.reverse;
    if (this.trading() || !qty) return;
    this.trading.set(true);
    try {
      const gain = await this.collection.dustDuplicates([{ cardId: v.card.id, qty, tier: v.tier, rarity: v.card.rarity, value: this.inspectDust(v) }]);
      this.toast.show(`Vendidas ${qty} por ✦ ${gain.toLocaleString('es-ES')}`, 'check');
    } catch {
      this.toast.show('No se pudo vender. Inténtalo otra vez.');
    } finally {
      this.trading.set(false);
    }
  }
  /** Ancho de la caja dibujada: como el sobre en el móvil y más grande en el panel del ordenador. */
  protected readonly caseW = typeof window !== 'undefined' && window.matchMedia('(min-width: 960px)').matches ? 270 : 140;
  protected readonly caseZoom = this.caseW > 200 ? 1.45 : 1;
  protected inspectDust(v: CardView): number {
    return this.values.dust({ gameId: this.gameId() as GameId, expansionId: this.expansionId(), rarity: v.card.rarity, tier: v.tier });
  }

  protected readonly owned = computed(() => this.views().filter((v) => v.count > 0).length);
  protected readonly total = computed(() => this.views().length);

  /**
   * Rarezas de la expansión con su progreso, en el mismo orden que las probabilidades (de la que más sale a la que
   * menos, 04-12-2026); las que no salen en los sobres, al final por color.
   */
  protected readonly rarities = computed(() => {
    const map = new Map<string, { rarity: string; tier: RarityTier; owned: number; total: number }>();
    for (const v of this.views()) {
      const r = map.get(v.card.rarity) ?? { rarity: v.card.rarity, tier: v.tier, owned: 0, total: 0 };
      r.total++;
      if (v.count > 0) r.owned++;
      map.set(v.card.rarity, r);
    }
    const order = new Map((map.size ? (this.pack()?.byRarity ?? []) : []).map((o, i) => [o.rarity, i]));
    const pos = (r: string) => order.get(r) ?? Infinity;
    return [...map.values()].sort((a, b) => pos(a.rarity) - pos(b.rarity) || tierScore(a.tier) - tierScore(b.tier));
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
        case 'dups':
          return v.count > 1;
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

  // ── Set maestro: cada carta + su holo inverso (si esa versión existe) ──
  private readonly reverseInfo = resource({
    params: () => ({ gameId: this.gameId(), expansionId: this.expansionId() }),
    loader: ({ params }) => this.info.prices(params.gameId, params.expansionId),
  });

  /** Cartas con versión holo inversa: según TCGdex (rv) o, si no hay datos, según los slots de reverse. */
  private readonly reverseEligible = computed<ReadonlySet<string>>(() => {
    const views = this.views();
    const file = this.reverseInfo.value();
    // Archivos de precios con datos de variantes fiables (ver reverseCheck).
    const has = reverseCheck(file);
    if (has) return new Set(views.filter((v) => has(v.card.id)).map((v) => v.card.id));
    const exp = this.exp();
    if (!exp) return new Set();
    const config = resolvePackConfig(this.catalog.adapter(this.gameId()).packConfigs, exp);
    const rarities = new Set(config.slots.flatMap((s) => s.reverseFor ?? []));
    return new Set(views.filter((v) => rarities.has(v.card.rarity)).map((v) => v.card.id));
  });

  protected readonly master = computed(() => {
    const eligible = this.reverseEligible();
    if (!eligible.size) return null;
    const views = this.views();
    const reverses = views.filter((v) => v.reverse > 0 && eligible.has(v.card.id)).length;
    return { owned: this.owned() + reverses, total: views.length + eligible.size, reverses, eligible: eligible.size };
  });

  // ── Rediseño v2: sobre, probabilidades y cuántos sobres abrir ──
  protected readonly game = computed(() => this.catalog.game(this.gameId()));
  /** La expansión (sin lanzar si la carga falla: `data.value()` lanza en estado de error). */
  protected readonly exp = computed(() => (this.data.hasValue() ? this.data.value().expansion : undefined));
  protected readonly dups = computed(() => this.views().filter((v) => v.count > 1).length);
  protected readonly pct = computed(() => (this.total() ? Math.floor((this.owned() / this.total()) * 100) : 0));

  /** Doble de hits ahora mismo en esta expansión (hora de hits, flashback o expansión del día): su nombre, o null. */
  protected readonly boost = resource({
    params: () => ({ gameId: this.gameId(), expansionId: this.expansionId() }),
    loader: async ({ params }) =>
      boostReason(this.catalog.games, params.gameId, params.expansionId, await this.catalog.expansions(params.gameId).catch(() => [])),
  });

  /** Sobre de la expansión: config, nº de cartas y probabilidades (mismos pesos que la apertura; con el ×2 si toca). */
  protected readonly pack = computed(() => {
    const exp = this.exp();
    if (!exp) return null;
    const adapter = this.catalog.adapter(this.gameId());
    const config = resolvePackConfig(adapter.packConfigs, exp);
    const cards = this.data.value()!.cards.map((c) => c.card);
    const base = packOdds(config, cards, (r) => adapter.rarityTier(r));
    const odds = this.boost.value() ? boostOdds(base, boostRule(this.gameId())) : base;
    return {
      size: packSize(config),
      abbr: expansionAbbr(exp.name),
      atLeast: odds.atLeast.map((o) => ({ ...o, text: oddsText(o.p) })),
      byRarity: odds.byRarity.map((o) => ({ ...o, text: oddsText(o.p) })),
    };
  });
  /** Las 4 líneas del resumen: de holo en adelante (las mejores, que son las que importan). */
  protected readonly topOdds = computed(() => {
    const all = this.pack()?.atLeast ?? [];
    const fromHolo = all.filter((o) => tierScore(o.tier) >= tierScore('holo'));
    return (fromHolo.length ? fromHolo : all).slice(-4);
  });
  protected readonly showOdds = signal(false);
  /** Nombre corto del nivel para las probabilidades ("Ultra", no "Ultra rara"). */
  protected shortTier(tier: RarityTier): string {
    return tier === 'ultra' ? 'Ultra' : TIER_LABELS[tier];
  }

  /** Color del sobre: el dominante de la carta de portada; mientras, el del juego. */
  private readonly packColor = resource({
    params: () => (this.data.hasValue() ? this.data.value() : undefined),
    loader: async ({ params }) => {
      const adapter = this.catalog.adapter(this.gameId());
      const cover = coverCard(params.cards.map((c) => c.card), (r) => adapter.rarityTier(r), this.expansionId());
      return cover ? await dominantColor(proxiedImage(cover.imageSmall)).catch(() => null) : null;
    },
  });
  protected readonly color = computed(() => this.packColor.value() ?? this.game()?.accentColor ?? '#ff8a5b');

  /** Cuántos sobres seguidos (1, 5 o 10); los que no caben en el límite de hoy se desactivan. */
  /** 36 = caja (se abre como siempre, con la caja animada). */
  protected readonly qtys = [1, 5, 10, BOX_SIZE] as const;
  /** Cajas de armas: 1 o 10 (la caja de 36 sobres no tiene sentido). */
  protected readonly qtyList = computed((): readonly (1 | 5 | 10 | typeof BOX_SIZE)[] => (this.isCs2() ? [1, 10] : this.qtys));
  protected readonly BOX_SIZE = BOX_SIZE;
  protected readonly qty = signal<1 | 5 | 10 | typeof BOX_SIZE>(1);
  /** Barra de abrir sobres plegada en el móvil (solo el botón de abrir); se recuerda en este dispositivo. */
  protected readonly panelFolded = signal(typeof localStorage !== 'undefined' && localStorage.getItem('tb-open-panel-folded') === '1');
  protected toggleFold(): void {
    const v = !this.panelFolded();
    this.panelFolded.set(v);
    try {
      localStorage.setItem('tb-open-panel-folded', v ? '1' : '0');
    } catch {
      /* sin almacenamiento: solo esta vez */
    }
  }
  /** Sobres que se pintan en el panel: 1, un abanico de 3 (×5) o de 5 (×10). */
  protected readonly packSlots = computed(() => {
    const q = this.qty();
    return q === 1 ? [0] : q === 5 ? [-1, 1, 0] : [-2, 2, -1, 1, 0];
  });
  protected readonly packsLeft = resource({
    params: () => (this.de() ? undefined : this.expansionId()),
    loader: () => this.collection.packsLeftToday(this.gameId()),
  });
  protected qtyAllowed(n: number): boolean {
    const left = this.packsLeft.value();
    return left === undefined || n <= left;
  }
  /** Siempre se pasa la cantidad: así la apertura no la vuelve a preguntar. */
  protected readonly openQuery = computed(() => ({ sobres: this.qty() }));

  @HostListener('document:keydown.escape')
  protected closeOdds(): void {
    this.showOdds.set(false);
  }

  protected toggleRarity(rarity: string): void {
    this.rarityFilter.update((r) => (r === rarity ? null : rarity));
  }

  /** Tocar una carta abre su ficha (si te falta, la ficha para conseguirla; en la de un amigo, solo las suyas). */
  protected open(view: CardView): void {
    if (this.isCs2()) {
      this.inspectingId.set(view.card.id);
      return;
    }
    if (view.count > 0 || !this.de()) this.selected.set(view);
  }

  /** Lista para anterior/siguiente en la ficha: lo que se ve (rejilla filtrada o carpeta). */
  private readonly navList = computed(() =>
    (this.view() === 'binder' ? this.views() : this.filtered()).filter((v) => !this.de() || v.count > 0),
  );
  private readonly selectedIndex = computed(() => {
    const s = this.selected();
    return s ? this.navList().findIndex((v) => v.card.id === s.card.id) : -1;
  });
  protected readonly selectedNav = computed<CardNav | null>(() =>
    cardNavOf(this.navList(), this.selectedIndex(), (v) => v.card, this.exp()?.name),
  );
  protected stepSelected(dir: -1 | 1): void {
    const next = stepIn(this.navList(), this.selectedIndex(), dir);
    if (next) this.selected.set(next);
  }

  // ── Polvo ──
  protected readonly confirmDust = signal(false);
  protected readonly dusting = signal(false);
  protected readonly dustMessage = signal<string | null>(null);

  /** Copias que te quedas al convertir (2 = una para cambiar con un amigo). */
  protected readonly dustKeep = signal<1 | 2>(1);
  /** No convertir las buenas (ultra o mejor): por defecto se guardan. */
  protected readonly dustSafe = signal(true);

  /** Repetidas de esta expansión (según las opciones) y el polvo que darían. */
  protected readonly duplicates = computed(() => {
    const tiers = new Map(this.views().map((v) => [v.card.id, v.tier]));
    const rarities = new Map(this.views().map((v) => [v.card.id, v.card.rarity]));
    const entries = this.views().filter((v) => v.count > 1).map((v) => this.collection.entries().get(v.card.id)!).filter(Boolean);
    const [gameId, expansionId] = [this.gameId(), this.expansionId()];
    return duplicatesOf(entries, (id) => tiers.get(id), { keep: this.dustKeep(), maxTier: this.dustSafe() ? 'holo' : undefined }, (id, tier) => {
      const rarity = rarities.get(id);
      return { rarity, value: this.values.dust({ gameId, expansionId, rarity, tier }) };
    });
  });

  /** ¿Hay alguna repetida? (el botón sale aunque las opciones dejen 0 para convertir). */
  protected readonly anyDuplicates = computed(() => this.views().some((v) => v.count > 1));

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
