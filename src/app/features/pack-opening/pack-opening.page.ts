import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked, DestroyRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { CollectionService } from '../../core/collection/collection.service';
import { GameId } from '../../core/models';
import { coverCard, dominantColor, PackHint, packHint } from '../../core/pack/pack-art';
import { revealOrder } from '../../core/pack/pack-opener';
import { OpenedPack, PackService } from '../../core/pack/pack.service';
import { AuthService } from '../../core/auth/auth.service';
import { SeasonService } from '../../core/economy/season.service';
import { ShopService } from '../../core/economy/shop.service';
import { shopPack } from '../../core/economy/shop';
import { dailySeed, todayKey } from '../../core/economy/daily';
import { extrasErrorMessage, SocialExtrasService } from '../../core/social/extras.service';
import { activeEvent, eventBoosts, flashbackExpansionId } from '../../core/economy/events';
import { isPackLimitError, PACK_LIMIT_MESSAGE } from '../../core/economy/limits';
import { BOX_MIN_HITS, BOX_SIZE, hasHit, packsSinceHit, PITY_LIMIT } from '../../core/pack/pack-boost';
import { CardBackService } from '../../shared/components/card-back/card-back.service';
import { FeedbackService } from '../../shared/services/feedback.service';
import { TiltService } from '../../shared/services/tilt.service';
import { BoosterBoxComponent } from './components/booster-box.component';
import { BoosterPackComponent } from './components/booster-pack.component';
import { PackSummaryComponent } from './components/pack-summary.component';
import { RevealItem } from './components/reveal-item';
import { RevealStackComponent } from './components/reveal-stack.component';
import { SeriesLabelPipe } from '../../shared/pipes/series-label.pipe';

type Stage = 'loading' | 'sealed' | 'revealing' | 'summary' | 'error';

@Component({
  selector: 'app-pack-opening-page',
  imports: [RouterLink, BoosterBoxComponent, BoosterPackComponent, RevealStackComponent, PackSummaryComponent, SeriesLabelPipe],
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
  /** `?sobres=5`: tanda elegida en la expansión (1, 5 o 10). Se puede cambiar en el sobre cerrado. */
  readonly sobres = input<string>();
  protected readonly shopKind = computed(() => (this.modo() === 'tienda' ? shopPack(this.sobre()) ?? null : null));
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
  private pityLoaded = false;
  /** Hits en la caja actual. */
  private boxHits = 0;
  /** La caja ya se ha abierto (animación) y salen los sobres. */
  protected readonly boxOpened = signal(false);
  /** Este sobre trae hit seguro (pity o caja). */
  protected readonly forcedHit = signal(false);
  protected readonly event = activeEvent();
  /** Doble de hits en este sobre por el evento de hoy. */
  protected readonly boosted = signal(false);
  /** Cuántos sobres seguidos (se elige antes de abrir el primero). */
  protected readonly batchSize = signal<number>(1);
  /** Sobre actual dentro de la tanda (0 = el primero). */
  protected readonly batchIndex = signal(0);
  /** Cartas de todos los sobres de la tanda (para el resumen conjunto). */
  protected readonly batchItems = signal<RevealItem[]>([]);
  protected readonly batchGods = signal(0);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.slowTimer && clearTimeout(this.slowTimer));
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
        if (this.modo()) this.batchSize.set(1);
        else if ([1, 5, 10].includes(asked)) this.batchSize.set(asked);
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
    this.slow.set(false);
    if (this.slowTimer) clearTimeout(this.slowTimer);
    this.slowTimer = setTimeout(() => this.stage() === 'loading' && this.slow.set(true), 5000);
    try {
      // Los dorsos se cargan en segundo plano (hacen falta al revelar, no para enseñar el sobre):
      // con poca cobertura, esperarlos dejaba la pantalla en "Preparando sobre".
      void this.backs.preload(gameId);
      void this.backs.preload(`${gameId}-leader`);
      if (!this.pityLoaded) {
        this.pityLoaded = true;
        this.pity.set(packsSinceHit(await this.collection.getOpenings(PITY_LIMIT + 2).catch(() => [])));
      }
      const flashback = this.event?.id === 'flashback' ? flashbackExpansionId(gameId, await this.catalog.expansions(gameId)) : null;
      const boost = eventBoosts(this.event, expansionId, flashback);
      const remaining = this.batchSize() - this.batchIndex();
      const boxNeeds = this.batchSize() === BOX_SIZE && remaining <= BOX_MIN_HITS - this.boxHits;
      const special = this.batchSize() === 1 && !this.modo() ? this.special() : null;
      const forceHit = this.pity() >= PITY_LIMIT - 1 || boxNeeds || !!special;
      this.forcedHit.set(forceHit);
      this.boosted.set(boost);
      let seed: string | undefined;
      this.dailyDone.set(false);
      if (this.isDaily()) {
        const today = todayKey();
        if (await this.collection.hasDaily(today).catch(() => false)) {
          this.dailyDone.set(true);
          this.stage.set('error');
          this.error.set('Ya has abierto el sobre del día. ¡Vuelve mañana!');
          return;
        }
        seed = dailySeed(this.auth.user()?.id ?? null);
      } else {
        const left = await this.collection.packsLeftToday();
        this.packsLeft.set(left);
        if (left <= 0) return this.showLimit();
      }
      const bought = this.shopKind();
      if (this.modo() === 'tienda') {
        if (!this.shop.loaded()) await this.shop.load();
        if (!bought || this.shop.count(bought.kind) < 1) {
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
      this.hint.set(packHint(pack.cards, pack.god));
      // Precarga de imágenes para que el revelado sea instantáneo.
      for (const p of pack.cards) new Image().src = p.card.imageLarge;
      this.pack.set(pack);
      this.round.update((r) => r + 1);
      this.stage.set('sealed');
      this.slow.set(false);
    } catch (err) {
      console.error(err);
      this.error.set(err instanceof Error ? err.message : 'No se pudo abrir el sobre.');
      this.stage.set('error');
    }
  }

  // ── Aspecto del envoltorio ──
  protected readonly coverArt = signal<string | null>(null);
  protected readonly packColor = signal<string | null>(null);
  protected readonly hint = signal<PackHint>('none');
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
    try {
      this.items.set(await this.save());
      this.stage.set('revealing');
    } catch (err) {
      console.error(err);
      if (isPackLimitError(err)) {
        this.collection.markPackLimitReached();
        this.showLimit();
        return;
      }
      this.error.set('No se pudo guardar el sobre en tu colección.');
      this.stage.set('error');
    }
  }

  protected onRevealFinished(): void {
    this.batchItems.update((all) => [...all, ...this.items()]);
    if (this.pack()?.god) this.batchGods.update((n) => n + 1);
    if (this.batchIndex() + 1 < this.batchSize()) {
      // Siguiente sobre de la tanda, directamente.
      this.batchIndex.update((i) => i + 1);
      void this.prepare();
    } else {
      this.stage.set('summary');
    }
  }

  private showLimit(): void {
    this.packsLeft.set(0);
    this.limitReached.set(true);
    this.error.set(PACK_LIMIT_MESSAGE);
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
    if (bought && !this.saving) void this.shop.use(bought.kind);
    const usedSpecial = this.batchSize() === 1 && !this.modo() ? this.special() : null;
    if (usedSpecial) {
      void this.season.usePack(usedSpecial);
      this.special.set(null);
    }
    this.saving ??= this.collection.registerPack(this.gameId(), pack, extra).then((records) => {
      if (this.isDuel()) void this.submitDuel();
      const hit = hasHit(pack.cards);
      this.pity.set(hit ? 0 : Math.min(PITY_LIMIT, this.pity() + 1));
      if (hit) this.boxHits++;
      return revealOrder(
        pack.cards.map((pulled, i): RevealItem => ({ pulled, isNew: records[i].isNew })),
        (item) => item.pulled,
      );
    });
    return this.saving;
  }
}
