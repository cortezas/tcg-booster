import { isRouletteGame } from '../../core/data/adapters/cs2/cs2-rarities';
import { LegoSetsComponent } from '../../shared/components/lego-sets/lego-sets.component';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, resource, signal, untracked, DestroyRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { GameId } from '../../core/models';
import { coverCard, dominantColor, PackHint, packHint, LEGO_CLOSED_BAG } from '../../core/pack/pack-art';
import { revealOrder } from '../../core/pack/pack-opener';
import { OpenedPack, PackService } from '../../core/pack/pack.service';
import { AuthService } from '../../core/auth/auth.service';
import { SeasonService } from '../../core/economy/season.service';
import { ShopService } from '../../core/economy/shop.service';
import { ShopTarget, shopPack, SHOP_MAX_QTY } from '../../core/economy/shop';
import { dailySeed, todayKey } from '../../core/economy/daily';
import { extrasErrorMessage, SocialExtrasService } from '../../core/social/extras.service';
import { activeEvent, eventBoosts, flashbackExpansionId } from '../../core/economy/events';
import { boostExpansion, boostGame } from '../../core/economy/daily';
import { CASE_LIMIT_MESSAGE, isCaseLimitError, isPackLimitError, PACK_LIMIT_MESSAGE } from '../../core/economy/limits';
import { BOX_SIZE, boostRule, boxMinHits, hasHit, PITY_LIMIT, pityApplies } from '../../core/pack/pack-boost';
import { CardBackService } from '../../shared/components/card-back/card-back.service';
import { FeedbackService } from '../../shared/services/feedback.service';
import { TiltService } from '../../shared/services/tilt.service';
import { BoosterBoxComponent } from './components/booster-box.component';
import { BoosterPackComponent } from './components/booster-pack.component';
import { PackSummaryComponent } from './components/pack-summary.component';
import { RevealItem } from './components/reveal-item';
import { RevealStackComponent } from './components/reveal-stack.component';
import { FanRevealComponent } from './components/fan-reveal.component';
import { DuelRevealComponent } from './components/duel-reveal.component';
import { DuelCard } from './duel-pairs';
import { CajaRuletaComponent } from './components/caja-ruleta.component';
import { FitPackDirective } from './fit-pack.directive';
import { CajaResumenComponent } from './components/caja-resumen.component';
import { OpeningPrefsService } from '../../shared/services/opening-prefs.service';
import { SeriesLabelPipe } from '../../shared/pipes/series-label.pipe';
import { CardInfoService, euros } from '../../core/data/card-info.service';
import { resolvePackConfig } from '../../core/pack/pack-config.resolver';
import { boostOdds, oddsText, packOdds } from '../../core/pack/pack-odds';
import { CollectionEntry, RarityTier, TIER_LABELS, tierScore } from '../../core/models';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { withTimeout } from '../../core/util/timeout';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../shared/pipes/is-vinyl.pipe';

type Stage = 'loading' | 'sealed' | 'revealing' | 'summary' | 'error';

@Component({
  selector: 'app-pack-opening-page',
  imports: [LegoSetsComponent, VinylComponent, IsVinylPipe, RouterLink, BoosterBoxComponent, BoosterPackComponent, RevealStackComponent, FanRevealComponent, DuelRevealComponent, PackSummaryComponent, CajaRuletaComponent, CajaResumenComponent, FitPackDirective, SeriesLabelPipe, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pack-opening.page.html',
  styleUrl: './pack-opening.page.scss',
})
export class PackOpeningPage {
  private readonly packs = inject(PackService);
  private readonly collection = inject(CollectionService);
  private readonly catalog = inject(CatalogService);
  private readonly tilt = inject(TiltService);
  private readonly router = inject(Router);
  private readonly backs = inject(CardBackService);
  private readonly feedback = inject(FeedbackService);
  private readonly auth = inject(AuthService);
  private readonly extras = inject(SocialExtrasService);
  protected readonly season = inject(SeasonService);
  private readonly shop = inject(ShopService);
  /** Sobre especial del pase elegido para el próximo sobre: con hit (ultra+) o dorado (especial+). */
  protected readonly special = signal<'hit_pack' | 'gold_pack' | null>(null);

  protected toggleSpecial(kind: 'hit_pack' | 'gold_pack'): void {
    this.special.set(this.special() === kind ? null : kind);
    void this.prepare();
  }

  /** Parámetros de ruta */
  readonly gameId = input.required<GameId>();
  readonly expansionId = input.required<string>();
  /** `?modo=diario` (sobre del día) o `?modo=duelo&duelo=<id>`. */
  readonly modo = input<string>();
  readonly duelo = input<string>();
  /** `?modo=tienda&sobre=<tipo>`: sobre comprado en la tienda (Jumbo, Dorado…). */
  readonly sobre = input<string>();
  /** `?sobres=5`: tanda elegida en la expansión (1, 5, 10 o 36 = caja). Con él no se vuelve a preguntar la cantidad. */
  readonly sobres = input<string>();
  protected readonly shopKind = computed(() => (this.modo() === 'tienda' ? shopPack(this.sobre()) ?? null : null));
  /**
   * De qué expansión es el sobre de la tienda: Hit, Mega, Dorado y Leyenda se compran para una y solo se abren en ella.
   * Los guardados antes del cambio (sin expansión) se siguen pudiendo abrir en cualquiera.
   */
  private shopTarget(): ShopTarget | null {
    const kind = this.shopKind()?.kind;
    const target = { gameId: this.gameId(), expansionId: this.expansionId() };
    return kind && this.shop.count(kind, target) < 1 && this.shop.count(kind) > 0 ? null : target;
  }
  protected readonly isDaily = computed(() => this.modo() === 'diario');
  protected readonly isDuel = computed(() => this.modo() === 'duelo' && !!this.duelo());
  /** Ya abriste el sobre del día. */
  protected readonly dailyDone = signal(false);
  /** Límite diario de sobres: cuántos quedan hoy (null = sin leer) y si ya se ha llegado. */
  protected readonly packsLeft = signal<number | null>(null);
  protected readonly limitReached = signal(false);
  protected readonly duelMsg = signal<string | null>(null);

  protected readonly stage = signal<Stage>('loading');
  protected readonly pack = signal<OpenedPack | null>(null);
  protected readonly items = signal<RevealItem[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly accent = computed(() => this.catalog.game(this.gameId())?.accentColor ?? '#ff8a5b');
  protected readonly gameName = computed(() => this.catalog.game(this.gameId())?.name ?? '');
  /** Clave para recrear los componentes hijos en cada sobre nuevo. */
  protected readonly round = signal(0);

  /** Se guarda en cuanto se rasga, para no perder cartas si el usuario sale. */
  private saving: Promise<RevealItem[]> | null = null;

  // ── Varios sobres seguidos ──
  protected readonly batchOptions = [1, 5, 10, BOX_SIZE] as const;
  protected readonly BOX_SIZE = BOX_SIZE;

  // ── Hit garantizado (pity), cajas y eventos ──
  protected readonly PITY_LIMIT = PITY_LIMIT;
  /** Sobres seguidos sin ultra o mejor (todos los juegos). */
  protected readonly pity = signal(0);
  /** ¿Hay hit garantizado en esta expansión? (no en las de hits rarísimos: Anime, Cómics…). */
  protected readonly pityOn = signal(true);
  private pityLoaded = false;
  /** Hits en la caja actual. */
  private boxHits = 0;
  /** La caja ya se ha abierto (animación) y salen los sobres. */
  protected readonly boxOpened = signal(false);
  /** Este sobre trae hit seguro (pity o caja). */
  protected readonly forcedHit = signal(false);
  /** Evento activo (se mira al pintar: las horas x2 del admin pueden empezar con la pantalla abierta). */
  protected get event() {
    return activeEvent();
  }
  /** Doble de hits en este sobre por el evento de hoy. */
  protected readonly boosted = signal(false);
  /** Esta es la expansión del día con doble de hits. */
  protected readonly boostOfDay = signal(false);
  /** Cuántos sobres seguidos (se elige antes de abrir el primero). */
  protected readonly batchSize = signal<number>(1);
  /** Sobre actual dentro de la tanda (0 = el primero). */
  protected readonly batchIndex = signal(0);
  /** Cartas de todos los sobres de la tanda (para el resumen conjunto). */
  protected readonly batchItems = signal<RevealItem[]>([]);
  /** Bolsas de LEGO nuevas de este sobre (para avisar de los sets que completa). */
  protected readonly newBagIds = computed(() => this.batchItems().filter((i) => i.isNew).map((i) => i.pulled.card.id));
  protected readonly batchGods = signal(0);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.slowTimer) clearTimeout(this.slowTimer);
      this.feedback.stopSong();
    });
    effect(() => {
      const gameId = this.gameId();
      const expansionId = this.expansionId();
      this.modo();
      this.duelo();
      this.sobre();
      this.sobres();
      untracked(() => {
        this.batchIndex.set(0);
        this.batchItems.set([]);
        this.batchGods.set(0);
        const asked = Number(this.sobres());
        // Tienda: "Comprar y abrir N" abre N sobres comprados seguidos (cada uno se gasta al empezar a abrirlo).
        if (this.modo() === 'tienda') this.batchSize.set(asked >= 1 && asked <= SHOP_MAX_QTY ? asked : 1);
        else if (this.modo()) this.batchSize.set(1);
        else if ([1, 5, 10, BOX_SIZE].includes(asked)) this.batchSize.set(asked);
        void this.prepare(gameId, expansionId);
      });
    });
  }

  /** La carga va lenta (mala cobertura): se avisa en vez de dejar solo "Preparando sobre". */
  protected readonly slow = signal(false);
  private slowTimer: ReturnType<typeof setTimeout> | null = null;

  protected async prepare(gameId = this.gameId(), expansionId = this.expansionId()): Promise<void> {
    this.stage.set('loading');
    this.saving = null;
    this.saved.set(false);
    this.slow.set(false);
    if (this.slowTimer) clearTimeout(this.slowTimer);
    this.slowTimer = setTimeout(() => this.stage() === 'loading' && this.slow.set(true), 5000);
    try {
      // Los dorsos se cargan en segundo plano (hacen falta al revelar, no para enseñar el sobre):
      // con poca cobertura, esperarlos dejaba la pantalla en "Preparando sobre".
      void this.backs.preload(gameId);
      void this.backs.preload(`${gameId}-leader`);
      // Nada de lo que se lee antes de enseñar el sobre puede dejarlo esperando para siempre (05-12-2026: con una llamada
      // colgada la pantalla se quedaba en negro): cada lectura tiene un tope y, si no llega, se sigue con lo que hay.
      if (!this.pityLoaded) {
        const n = await withTimeout(this.pityCount(), 3000, null);
        if (n !== null) {
          this.pityLoaded = true;
          this.pity.set(n);
        }
      }
      // El evento se mira al abrir (las horas x2 del admin pueden empezar con la pantalla abierta).
      const event = activeEvent();
      const flashback = event?.id === 'flashback' ? flashbackExpansionId(gameId, await this.catalog.expansions(gameId)) : null;
      const boostOfDay = gameId === boostGame(this.catalog.games) && expansionId === boostExpansion(await this.catalog.expansions(gameId))?.id;
      this.boostOfDay.set(boostOfDay);
      const boost = eventBoosts(event, expansionId, flashback) || boostOfDay;
      const remaining = this.batchSize() - this.batchIndex();
      const hitChance = await this.packs.hitChance(gameId, expansionId).catch(() => 1);
      this.pityOn.set(pityApplies(hitChance));
      const boxNeeds = this.batchSize() === BOX_SIZE && remaining <= boxMinHits(hitChance) - this.boxHits;
      const special = this.batchSize() === 1 && !this.modo() ? this.special() : null;
      const forceHit = (this.pityOn() && this.pity() >= PITY_LIMIT - 1) || boxNeeds || !!special;
      this.forcedHit.set(forceHit);
      this.boosted.set(boost);
      let seed: string | undefined;
      this.dailyDone.set(false);
      if (this.isDaily()) {
        const today = todayKey();
        if (await withTimeout(this.collection.hasDaily(today).catch(() => false), 5000, false)) {
          this.dailyDone.set(true);
          this.stage.set('error');
          this.error.set('Ya has abierto el sobre del día. ¡Vuelve mañana!');
          return;
        }
        seed = dailySeed(this.auth.user()?.id ?? null);
      } else {
        // Sin respuesta, no se bloquea: el servidor tiene la última palabra con el límite diario.
        const left = await withTimeout(this.collection.packsLeftToday(gameId), 3000, this.packsLeft() ?? 1);
        this.packsLeft.set(left);
        if (left <= 0) return this.showLimit();
      }
      const bought = this.shopKind();
      if (this.modo() === 'tienda') {
        if (!this.shop.loaded()) await withTimeout(this.shop.load(), 10_000);
        if (!bought || this.shop.count(bought.kind, this.shopTarget()) < 1) {
          this.stage.set('error');
          this.error.set('No te quedan sobres de ese tipo. Cómpralos en la tienda.');
          return;
        }
      }
      if (bought?.min) this.forcedHit.set(true);
      const pack = await this.packs.open(
        gameId,
        expansionId,
        seed,
        bought
          ? { forceHit: forceHit || !!bought.min, boost: boost || !!bought.boost, minTier: bought.min, packs: bought.packs }
          : { forceHit, boost, ...(special === 'gold_pack' ? { minTier: 'special' as const } : {}) },
      );
      if (pack.cards.length === 0) throw new Error('Esta expansión no tiene cartas.');
      await this.dress(gameId, expansionId);
      // La estela al abrir sale solo si hay hit, pero SIEMPRE del mismo color (usuario, 04-12-2026: con el color de la
      // mejor carta la gente se saltaba el sobre si no era rosa). La de 'ultra', pintada en perla (--tier-ultra en booster-pack).
      this.hint.set(packHint(pack.cards, pack.god) === 'none' ? 'none' : 'ultra');
      // Precarga de imágenes para que el revelado sea instantáneo.
      for (const p of pack.cards) new Image().src = p.card.imageLarge;
      this.pack.set(pack);
      this.sealedPack.set(this.sealed());
      this.round.update((r) => r + 1);
      this.ownedAtSeal.set(this.collection.entries());
      this.stage.set('sealed');
      this.slow.set(false);
    } catch (err) {
      console.error(err);
      this.error.set(err instanceof Error ? err.message : 'No se pudo abrir el sobre.');
      this.stage.set('error');
    }
  }

  // ── Aspecto del envoltorio ──
  /** LEGO: lo que asoma al rasgar el sobre (bolsas cerradas, no dorsos). */
  protected readonly closedBag = LEGO_CLOSED_BAG;
  protected readonly coverArt = signal<string | null>(null);
  protected readonly packColor = signal<string | null>(null);
  protected readonly hint = signal<PackHint>('none');
  /** Rarezas en el orden en que se revelan (abanico al abrir el sobre). */
  protected readonly fanTiers = computed(() => revealOrder(this.pack()?.cards ?? [], (c) => c).map((c) => c.tier));
  /** La mejor rareza del sobre (firma al rasgar; la numerada usa la de su rareza). */
  protected readonly bestTier = computed(() => {
    const cards = this.pack()?.cards ?? [];
    return cards.reduce<RarityTier | null>((best, c) => (!best || tierScore(c.tier) > tierScore(best) ? c.tier : best), null);
  });
  private dressedFor: string | null = null;

  /** Portada (carta destacada) y color del envoltorio; una vez por expansión. */
  private async dress(gameId: GameId, expansionId: string): Promise<void> {
    const key = `${gameId}/${expansionId}`;
    if (this.dressedFor === key) return;
    this.dressedFor = key;
    const cards = await this.catalog.cards(gameId, expansionId);
    const cover = coverCard(cards, (r) => this.catalog.adapter(gameId).rarityTier(r), expansionId);
    this.coverArt.set(cover?.imageLarge || cover?.imageSmall || null);
    if (cover?.imageLarge) new Image().src = cover.imageLarge;
    // El color no bloquea: si tarda o no hay CORS, se queda el del juego.
    this.packColor.set(null);
    if (cover) void dominantColor(cover.imageSmall).then((c) => this.dressedFor === key && this.packColor.set(c));
  }

  protected onInteracted(): void {
    // Gesto del usuario: momento válido para pedir permiso del giroscopio en iOS.
    void this.tilt.enable();
    this.save();
  }

  protected async onOpened(): Promise<void> {
    const saving = this.save();
    try {
      // Si guardar tarda (mala cobertura), las cartas salen igual a los 2,5 s en vez de dejar la pantalla en negro; el
      // guardado sigue y, si al final falla, se avisa.
      const items = await withTimeout(saving, 2500, null);
      if (items) {
        this.items.set(items);
      } else {
        this.items.set(this.localItems());
        saving.catch((err) => this.saveFailed(err));
      }
      this.stage.set('revealing');
    } catch (err) {
      this.saveFailed(err);
    }
  }

  /** Cartas del sobre para revelar sin esperar al servidor («¡NUEVA!» según la colección que ya está cargada). */
  private localItems(): RevealItem[] {
    const pack = this.pack()!;
    const owned = this.collection.entries();
    const seen = new Set<string>();
    return this.orderItems(
      pack.cards.map((pulled) => {
        const isNew = !owned.has(pulled.card.id) && !seen.has(pulled.card.id);
        seen.add(pulled.card.id);
        return { pulled, isNew };
      }),
      this.sealedPack(),
    );
  }

  private orderItems(items: RevealItem[], sealedNow: boolean): RevealItem[] {
    const ordered = revealOrder(items, (item) => item.pulled);
    // Sellado: la carta asegurada (la mejor) sale la primera, sola y en grande; luego el resto como siempre.
    return sealedNow ? [ordered[ordered.length - 1], ...ordered.slice(0, -1)] : ordered;
  }

  private saveFailed(err: unknown): void {
    console.error(err);
    if (isPackLimitError(err)) {
      if (isCaseLimitError(err)) this.collection.markCaseLimitReached(this.gameId());
      else this.collection.markPackLimitReached();
      this.showLimit();
      return;
    }
    this.error.set('No se pudo guardar el sobre en tu colección. Revisa la conexión y vuelve a intentarlo.');
    this.stage.set('error');
  }

  protected onRevealFinished(): void {
    this.batchItems.update((all) => [...all, ...this.items()]);
    if (this.pack()?.god) this.batchGods.update((n) => n + 1);
    // Tandas (5, 10 o caja): el siguiente sobre sale directamente y al final, el resumen general. Decisión del usuario
    // (01-12-2026): nada de resumen entre sobre y sobre.
    if (this.batchIndex() + 1 < this.batchSize()) {
      this.batchIndex.update((i) => i + 1);
      void this.prepare();
      return;
    }
    this.stage.set('summary');
  }

  /**
   * Sobre premium sellado (fase 8): los que traen una carta buena asegurada — de la tienda con mínimo (con Hit, Mega,
   * Dorado, Leyenda) o los del pase (con hit, dorado). Se abre manteniendo el sello y la asegurada sale la primera.
   */
  // Quitado por decisión del usuario (02-12-2026): todos los sobres se rasgan (`app-pack-seal` ya no se usa).
  private readonly sealed = computed(() => false);
  /** Se fija al preparar el sobre: el especial del pase se gasta al primer gesto y el sello no debe desaparecer. */
  protected readonly sealedPack = signal(false);

  // ── Abanico (Ajustes → "Elegir el orden"): las cartas boca abajo y tú eliges cuál revelar. No en duelos. ──
  private readonly prefs = inject(OpeningPrefsService);
  protected readonly useFan = computed(() => this.prefs.fan() && !this.isDuel());

  // ── Duelo cara a cara (fase 8): si el rival ya abrió su sobre, se ven por parejas en vez de la pila ──
  protected readonly duelData = resource({
    params: () => (this.isDuel() ? Number(this.duelo()) : undefined),
    loader: ({ params }) => this.extras.duelFaceOff(params).catch(() => null),
  });
  protected readonly duelView = computed(() => {
    const data = this.duelData.value();
    const items = this.items();
    if (!this.isDuel() || !data?.rivalCards?.length || !items.length) return null;
    const prices = this.prices.value()?.prices;
    const price = (id: string, reverse: boolean) => {
      const p = prices?.[id];
      return p ? (reverse && p.r ? p.r : p.t) || null : null;
    };
    const mine: DuelCard[] = items.map((it) => ({
      cardId: it.pulled.card.id,
      name: it.pulled.card.name,
      rarity: it.pulled.card.rarity,
      imageSmall: it.pulled.card.imageSmall,
      tier: it.pulled.tier,
      reverse: it.pulled.reverse,
      price: price(it.pulled.card.id, it.pulled.reverse),
    }));
    const theirs: DuelCard[] = data.rivalCards.map((c) => ({
      cardId: c.cardId,
      name: c.name,
      rarity: c.rarity,
      imageSmall: c.imageSmall,
      tier: c.tier,
      reverse: c.reverse,
      price: price(c.cardId, c.reverse),
    }));
    return { mine, theirs, rival: data.rival.username, expansion: data.duel.expansionName };
  });
  protected readonly myName = computed(() => this.auth.username() ?? 'Tú');

  // ── Rediseño v2: apertura de escritorio ──
  /** Puntos de progreso de la tanda (hasta 10). */
  protected readonly dots = computed(() => {
    const n = this.batchSize();
    if (n <= 1 || n > 10) return [];
    const at = this.batchIndex();
    const finished = this.stage() === 'summary';
    return Array.from({ length: n }, (_, i) => (i < at || (i === at && finished) ? 'done' : i === at ? 'now' : 'todo'));
  });
  /** Sobres que quedan en la cola después del actual (columna izquierda del ordenador). */
  protected readonly queueLeft = computed(() => Math.max(0, this.batchSize() - this.batchIndex() - 1));
  protected readonly queueThumbs = computed(() => Array.from({ length: Math.min(4, this.queueLeft()) }, (_, i) => i));

  private readonly info = inject(CardInfoService);
  /** Precios de la expansión: valor del sobre (resumen) y precio de la carta (revelado de escritorio). */
  protected readonly prices = resource({
    params: () => ({ gameId: this.gameId(), expansionId: this.expansionId() }),
    loader: ({ params }) => this.info.prices(params.gameId, params.expansionId).catch(() => null),
  });

  /** "Qué puede salir" (ordenador): la probabilidad de cada rareza por sobre, de la más común a la más rara. */
  protected readonly odds = resource({
    params: () => {
      const exp = this.pack()?.expansion;
      return exp ? { gameId: this.gameId(), exp, boost: this.boosted() } : undefined;
    },
    loader: async ({ params }) => {
      const adapter = this.catalog.adapter(params.gameId);
      const cards = await this.catalog.cards(params.gameId, params.exp.id);
      const base = packOdds(resolvePackConfig(adapter.packConfigs, params.exp), cards, (r) => adapter.rarityTier(r));
      // Con doble de hits (hora de hits, flashback, expansión del día), las del ×2.
      const odds = params.boost ? boostOdds(base, boostRule(params.gameId)) : base;
      const ids = new Map<string, string[]>();
      for (const c of cards) ids.set(c.rarity, [...(ids.get(c.rarity) ?? []), c.id]);
      return odds.byRarity.map((o) => ({ tier: o.tier, rarity: o.rarity, text: oddsText(o.p), ids: ids.get(o.rarity) ?? [] }));
    },
  });

  /**
   * Tu colección tal y como estaba al enseñar el sobre (05-12-2026): el sobre se guarda al primer gesto de rasgar y
   * «Te faltan» bajaba antes de ver las cartas (chivato). Se fija al preparar cada sobre y se pone al día con el siguiente.
   */
  private readonly ownedAtSeal = signal<ReadonlyMap<string, CollectionEntry>>(new Map());
  /** Las que te faltan de cada rareza de «Qué puede salir». */
  protected readonly oddsRows = computed(() => {
    const owned = this.ownedAtSeal();
    return (this.odds.value() ?? []).map((o) => ({ ...o, missing: o.ids.filter((id) => !owned.get(id)?.count).length }));
  });
  /** Cartas distintas de la expansión que tenías al enseñar el sobre. */
  protected readonly ownedAtSealCount = computed(() => {
    const exp = this.expansionId();
    let n = 0;
    for (const e of this.ownedAtSeal().values()) if (e.expansionId === exp && e.count > 0) n++;
    return n;
  });

  /** Colección de esta expansión (cartas distintas) y su total. */
  protected readonly owned = computed(() => this.collection.uniqueByExpansion().get(this.expansionId()) ?? 0);
  protected readonly expansionTotal = computed(() => this.pack()?.expansion.totalCards ?? 0);
  protected readonly socialOn = this.extras.enabled;

  /** Carta por la que va el revelado (ordenador: anterior, ficha y tira). */
  protected readonly revealPos = signal({ index: 0, faceUp: false });
  protected readonly revealCurrent = computed(() => this.items()[this.revealPos().index] ?? null);
  protected readonly revealPrev = computed(() => this.items()[this.revealPos().index - 1] ?? null);
  protected copiesOf(cardId: string): number {
    return this.collection.entries().get(cardId)?.count ?? 0;
  }
  protected priceOf(item: RevealItem): number | null {
    const p = this.prices.value()?.prices[item.pulled.card.id];
    if (!p) return null;
    return (item.pulled.reverse && p.r ? p.r : p.t) || null;
  }
  protected eur(n: number): string {
    return euros(n);
  }
  /** La tira de abajo: cada hueco lleno cuando su carta ya se ha visto. */
  protected stripShown(i: number): boolean {
    const pos = this.revealPos();
    return i < pos.index || (i === pos.index && pos.faceUp);
  }

  private showLimit(): void {
    this.packsLeft.set(0);
    this.limitReached.set(true);
    this.error.set(this.isCs2() && (this.collection.packsToday() ?? 0) < this.collection.packLimitToday() ? CASE_LIMIT_MESSAGE : PACK_LIMIT_MESSAGE);
    this.stage.set('error');
  }

  /** ¿Se puede elegir una tanda de n sobres con lo que queda hoy? */
  protected batchAllowed(n: number): boolean {
    const left = this.packsLeft();
    return left === null || n <= left;
  }

  /** Otra tanda del mismo tamaño (tras el sobre del día o un duelo, sobres normales). */
  protected again(): void {
    if (this.modo()) {
      void this.router.navigate([], { queryParams: {}, replaceUrl: true });
      return;
    }
    this.boxHits = 0;
    this.boxOpened.set(false);
    if (!this.batchAllowed(this.batchSize())) this.batchSize.set(1);
    this.batchIndex.set(0);
    this.batchItems.set([]);
    this.batchGods.set(0);
    void this.prepare();
  }

  protected goToCollection(): void {
    void this.router.navigate(['/', this.gameId(), this.expansionId()]);
  }

  private async submitDuel(): Promise<void> {
    const id = this.collection.lastOpeningId();
    if (!id) return;
    try {
      await this.extras.submitDuel(Number(this.duelo()), id);
      this.duelMsg.set('Sobre del duelo guardado: el resultado sale en Social → Duelos.');
    } catch (err) {
      this.duelMsg.set(extrasErrorMessage(err));
    }
  }

  // ── Cajas de armas (CS2): la ruleta hace de sobre y de revelado (`app-caja-ruleta`). ──
  /** Se abre con la ruleta de cajas (CS2 y Valorant). */
  protected readonly isCs2 = computed(() => isRouletteGame(this.gameId()));
  /** El sobre ya está guardado. */
  protected readonly saved = signal(false);
  /** Tras «Otra caja», la siguiente se abre sola (ya has pulsado). */
  protected readonly caseAuto = signal(false);
  /** Objetos de la caja, para rellenar la tira. */
  protected readonly caseCards = resource({
    params: () => (this.isCs2() ? { expansionId: this.expansionId() } : undefined),
    loader: ({ params }) => this.catalog.cards(this.gameId(), params.expansionId),
  });
  /** Botón para seguir en una tanda («Siguiente caja · 2 de 10», «Ver resumen»); suelta, «Otra caja». */
  protected readonly caseNext = computed(() => {
    const n = this.batchSize();
    if (n <= 1) return null;
    const i = this.batchIndex();
    return i + 1 < n ? `Siguiente caja · ${i + 2} de ${n}` : 'Ver resumen';
  });

  /** Cajas que quedan en la tanda después de la actual. */
  protected readonly caseRest = computed(() => (this.batchSize() > 1 ? this.batchSize() - this.batchIndex() - 1 : 0));
  /** Abriendo de golpe las que quedan (sin ruleta). */
  protected readonly caseFast = signal(false);

  /** «Abrir todas»: guarda esta y las que quedan de la tanda una tras otra, sin ruleta, y va al resumen. */
  protected async caseSkipAll(): Promise<void> {
    if (this.caseFast()) return;
    this.caseFast.set(true);
    this.caseAuto.set(true);
    try {
      while (this.stage() === 'sealed') {
        this.items.set(await this.save());
        this.batchItems.update((all) => [...all, ...this.items()]);
        if (this.batchIndex() + 1 >= this.batchSize()) {
          this.stage.set('summary');
          break;
        }
        this.batchIndex.update((i) => i + 1);
        await this.prepare();
      }
    } catch (err) {
      this.saveFailed(err);
    } finally {
      this.caseFast.set(false);
    }
  }

  /** Ruleta terminada: con la caja ya guardada, otra caja (suelta) o la siguiente de la tanda. */
  protected async caseDone(): Promise<void> {
    try {
      this.items.set(await this.save());
    } catch (err) {
      this.saveFailed(err);
      return;
    }
    this.caseAuto.set(true);
    if (this.batchSize() <= 1) this.again();
    else this.onRevealFinished();
  }

  private save(): Promise<RevealItem[]> {
    const pack = this.pack();
    if (!pack) return Promise.reject(new Error('No hay sobre'));
    const extra = this.isDaily()
      ? { kind: 'daily' as const, dailyDay: todayKey() }
      : this.isDuel()
        ? { kind: 'duel' as const }
        : this.batchSize() === BOX_SIZE
          ? { kind: 'box' as const }
          : {};
    const bought = this.shopKind();
    if (bought && !this.saving) void this.shop.use(bought.kind, this.shopTarget());
    const sealedNow = this.sealedPack();
    const usedSpecial = this.batchSize() === 1 && !this.modo() ? this.special() : null;
    if (usedSpecial) {
      void this.season.usePack(usedSpecial);
      this.special.set(null);
    }
    this.saving ??= this.collection.registerPack(this.gameId(), pack, extra).then((records) => {
      this.saved.set(true);
      if (this.isDuel()) void this.submitDuel();
      const hit = hasHit(pack.cards);
      // Solo cuentan los sobres de expansiones con hit garantizado (si no: 29 sobres de Anime y el siguiente de Pokémon traía hit).
      if (hit) this.pity.set(0);
      else if (this.pityOn()) this.pity.set(Math.min(PITY_LIMIT, this.pity() + 1));
      if (hit) this.boxHits++;
      return this.orderItems(
        pack.cards.map((pulled, i): RevealItem => ({ pulled, isNew: records[i].isNew })),
        sealedNow,
      );
    });
    return this.saving;
  }

  /**
   * Sobres seguidos sin hit para el pity, del más reciente hacia atrás, contando solo los de expansiones donde hay pity
   * (`pityApplies`): abrir Anime, Cómics o sobres antiguos sin ultras no adelanta el hit garantizado de otra expansión.
   */
  private async pityCount(): Promise<number> {
    // 60 bastan (pity a los 30) y pesan poco: antes se bajaban 200 sobres con todas sus cartas antes de enseñar el primero.
    const openings = await this.collection.recentOpenings(60).catch(() => []);
    const applies = new Map<string, Promise<boolean>>();
    let n = 0;
    for (const o of openings) {
      if (hasHit(o.cards)) break;
      const key = `${o.gameId}/${o.expansionId}`;
      if (!applies.has(key)) applies.set(key, this.packs.hitChance(o.gameId, o.expansionId).then(pityApplies, () => false));
      if (await applies.get(key)) n++;
      if (n >= PITY_LIMIT) break;
    }
    return n;
  }
}
