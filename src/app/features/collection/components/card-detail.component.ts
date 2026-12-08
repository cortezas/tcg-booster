import { FeedbackService } from '../../../shared/services/feedback.service';
import { isMissingObject } from '../../../core/social/db-missing';
import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { GOLDEN_LEVEL_NAMES, GOLDEN_MIN_TIER, GOLDEN_STAR_COSTS, InsufficientDustError, nextStarCost } from '../../../core/collection/collection.repository';
import { CollectionService } from '../../../core/collection/collection.service';
import { CardImagesService, backId, isLandscapeUrl } from '../../../core/data/card-images.service';
import { CardInfoService, euros } from '../../../core/data/card-info.service';
import { CardLanguageService } from '../../../core/data/card-language';
import { CatalogService } from '../../../core/data/catalog.service';
import { gameAbbr } from '../../../core/data/game-meta';
import { reverseName } from '../../../core/data/reverse-name';
import { completeCost, dustFor, dustPlan, isExpansionComplete } from '../../../core/economy/dust';
import { CardValuesService } from '../../../core/economy/card-values.service';
import { MusicLinksComponent } from '../../../shared/components/music-links/music-links.component';
import { InspeccionComponent } from '../../../shared/components/cs2/inspeccion.component';
import { GradingService, GradingTarget } from '../../../core/grading/grading.service';
import { GradingRevealComponent } from '../../grading/grading-reveal.component';
import { GradingSheetComponent, GradingSheetMode } from '../../grading/grading-sheet.component';
import { WILDCARD_NAME, wildcardFor } from '../../../core/economy/season';
import { SeasonService } from '../../../core/economy/season.service';
import { bagProgress, legoBagIds } from '../../../core/data/lego';
import { Card, CollectionEntry, GameId, RarityTier, tierScore } from '../../../core/models';
import { extrasErrorMessage, SocialExtrasService } from '../../../core/social/extras.service';
import { SocialService } from '../../../core/social/social.service';
import { backVariant, CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { vinylOf } from '../../../core/data/vinyl';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { StageTiltDirective } from '../../../shared/directives/stage-tilt.directive';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';
import { TiltService } from '../../../shared/services/tilt.service';
import { ToastService } from '../../../shared/services/toast.service';

/** Tipos de energía de Pokémon en español (para costes de ataque y debilidades). */
const TYPE_ES: Record<string, string> = {
  Grass: 'Planta',
  Fire: 'Fuego',
  Water: 'Agua',
  Lightning: 'Rayo',
  Psychic: 'Psíquico',
  Fighting: 'Lucha',
  Darkness: 'Oscuro',
  Metal: 'Metálico',
  Fairy: 'Hada',
  Dragon: 'Dragón',
  Colorless: 'Incoloro',
};

/** Al revés (la ficha en español ya trae los tipos traducidos): para la inicial de la energía. */
const TYPE_EN: Record<string, string> = {
  ...Object.fromEntries(Object.entries(TYPE_ES).map(([en, es]) => [es, en])),
  Incolora: 'Colorless',
  Metálica: 'Metal',
  Psíquica: 'Psychic',
  Oscura: 'Darkness',
};

/** Navegación por la lista de la que vienes (colección, inventario, resumen del sobre). */
export interface CardNav {
  /** Posición (1..total). */
  index: number;
  total: number;
  prevName?: string;
  nextName?: string;
  /** Imagen de la siguiente, para precargarla. */
  nextImage?: string;
  /** «Vienes de …» (nombre de la expansión, Inventario…). */
  from?: string;
}

/** «4.000» (es-ES no agrupa los números de 4 cifras por defecto). */
const NUM = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);

/** Anterior/siguiente (dando la vuelta) de `list[i]`; null si no está o no hay otra. */
export function cardNavOf<T>(list: readonly T[], i: number, cardOf: (t: T) => Card, from?: string): CardNav | null {
  if (i < 0 || list.length < 2) return null;
  const prev = cardOf(list[(i - 1 + list.length) % list.length]);
  const next = cardOf(list[(i + 1) % list.length]);
  return {
    index: i + 1,
    total: list.length,
    prevName: prev.name,
    nextName: next.name,
    nextImage: next.imageLarge ?? next.imageSmall,
    from,
  };
}

/** El elemento `dir` pasos desde `list[i]` (dando la vuelta). */
export function stepIn<T>(list: readonly T[], i: number, dir: -1 | 1): T | null {
  return i < 0 || !list.length ? null : list[(i + dir + list.length) % list.length];
}

/** Lo que dura la animación de fundir (y cuándo cambia la carta: sale el sello). */
const FUSE_MS = 2300;
const FUSE_SWAP_MS = 1350;
const STAR_TEXT = ['', '★', '★★', '★★★'];

/**
 * Ficha de carta (rediseño fase 12, `docs/rediseno`): «de formulario a vitrina». Ordenador: diálogo a sangre con el
 * escenario (600 px) y la información con scroll propio; flechas anterior/siguiente fuera y teclado ← → F Esc.
 * Móvil: escenario arriba y hoja con dos alturas (media / alta) + barra de acciones con UNA acción principal.
 * Bloques: cabecera → Favorita/Deseo/Top 9 → copias + mercado → fundición → repetidas → ficha técnica → atribuciones.
 * Si te falta (`missing`): comprar con polvo, canjear comodín, deseos y quién la tiene repetida.
 */
@Component({
  selector: 'app-card-detail',
  imports: [MusicLinksComponent, HoloCardComponent, CardBackComponent, DatePipe, RarityLabelPipe, RouterLink, StageTiltDirective, InspeccionComponent, GradingSheetComponent, GradingRevealComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card-detail.component.html',
  styleUrl: './card-detail.component.scss',
  host: {
    '[attr.data-tier]': 'tier()',
    '(document:keydown)': 'onKey($event)',
  },
})
export class CardDetailComponent {
  private readonly info = inject(CardInfoService);
  protected readonly collection = inject(CollectionService);
  private readonly lang = inject(CardLanguageService);
  private readonly auth = inject(AuthService);
  private readonly cardImages = inject(CardImagesService);
  private readonly catalog = inject(CatalogService);
  private readonly social = inject(SocialService);
  private readonly tiltService = inject(TiltService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly extras = inject(SocialExtrasService);
  protected readonly season = inject(SeasonService);

  readonly card = input.required<Card>();
  /** Nombre de la expansión (cabecera y mercadillo). */
  readonly expansionName = input<string>();
  readonly tier = input.required<RarityTier>();
  readonly entry = input<CollectionEntry | undefined>();
  /** Juego de la carta: elige el dorso al darle la vuelta, los precios y la ficha técnica. */
  readonly gameId = input<string>();
  /** Te falta (tu colección): variante para conseguirla. En la colección de un amigo no se pasa. */
  readonly missing = input(false, { transform: booleanAttribute });
  /** Te acaba de salir por primera vez (resumen del sobre). */
  readonly isNew = input(false, { transform: booleanAttribute });
  readonly nav = input<CardNav | null>(null);
  readonly closed = output<void>();
  /** Anterior (-1) / siguiente (+1): el padre cambia la carta. */
  readonly step = output<-1 | 1>();

  protected readonly Math = Math;
  protected readonly backVariant = backVariant;
  protected readonly starText = STAR_TEXT;
  protected readonly levelNames = GOLDEN_LEVEL_NAMES;

  private readonly reduced =
    typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

  // ── Estado de la vista ──
  protected readonly flipped = signal(false);
  protected readonly zoomed = signal(false);
  /** «Inspeccionar» (antes «Ampliar»): el visor 2.5D de las armas, también para cartas (prueba, 06-12-2026). */
  protected readonly inspecting = signal(false);
  protected readonly inspectFacts = computed(() => {
    const e = this.entry();
    const out: { label: string; value: string; gold?: boolean }[] = [{ label: 'Copias', value: String(e?.count ?? 0) }];
    if (e?.reverseCount) out.push({ label: this.revLabel(), value: String(e.reverseCount) });
    // «Vale» confundía: 656 ✦ es lo que da convertirla; conseguirla con polvo cuesta mucho más.
    out.push({ label: 'Al convertirla', value: '✦ ' + this.dustEach().toLocaleString('es-ES'), gold: true });
    out.push({ label: 'Comprarla', value: '✦ ' + this.cost().toLocaleString('es-ES'), gold: true });
    return out;
  });
  protected readonly zoomBig = signal(false);
  /** Hoja del móvil: media (false) o alta (true). */
  protected readonly expanded = signal(false);
  protected readonly error = signal('');

  constructor() {
    if (this.grading.available()) this.grading.ensureLoaded(); // para «Mis tasaciones» bajo las repetidas
    // Al cambiar de carta (anterior/siguiente) se vuelve a la vista normal.
    effect(() => {
      this.card();
      untracked(() => this.resetSpin()); // paint() lee flipped(): sin esto, cada giro volvería a la cara
      // Videojuegos: la ficha se abre directamente en Inspeccionar (la caja en 3D de verdad). Solo la primera carta:
      // al pasar a la anterior/siguiente desde la ficha no se vuelve a abrir sola.
      if (!this.autoInspected) {
        this.autoInspected = true;
        if (untracked(() => this.shownCard()).videogame) this.inspecting.set(true);
      }
      // La hoja se ajusta a lo que tiene esta carta (y otra vez cuando llegan precio y ficha).
      for (const ms of [0, 300, 1200]) setTimeout(() => this.fitSheet(), ms);
      this.reverseView.set(null);
      this.selling.set(false);
      this.convertConfirm.set(false);
      this.error.set('');
      this.preview.set(null);
      this.backPreview.set(null);
    });
    // Precarga la imagen de la siguiente.
    effect(() => {
      const next = this.nav()?.nextImage;
      if (next && typeof Image !== 'undefined') new Image().src = next;
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const previous = document.activeElement as HTMLElement | null;
      this.host.querySelector<HTMLElement>('.dialog')?.focus({ preventScroll: true });
      destroyRef.onDestroy(() => previous?.focus?.({ preventScroll: true }));
    });
    destroyRef.onDestroy(() => {
      clearTimeout(this.fuseTimer);
      clearTimeout(this.swapTimer);
    });
  }

  // ── Datos de la carta ──
  /** Es tuya (no la de un amigo ni una que te falta). */
  protected readonly owned = computed(() => !!this.entry() && (this.entry()?.count ?? 0) > 0);
  protected readonly gid = computed(() => (this.gameId() ?? 'pokemon') as GameId);
  protected readonly gameName = computed(() => this.catalog.game(this.gid())?.name ?? '');
  protected readonly gameAbbr = computed(() => gameAbbr({ id: this.gid(), name: this.gameName() }));
  protected readonly revName = computed(() => reverseName(this.gameId()));
  protected readonly revLabel = computed(() => this.revName()[0].toUpperCase() + this.revName().slice(1));

  protected readonly count = computed(() => this.entry()?.count ?? 0);
  protected readonly reverseCount = computed(() => Math.min(this.entry()?.reverseCount ?? 0, this.count()));
  protected readonly normalCount = computed(() => this.count() - this.reverseCount());
  /** Elección del usuario; si no ha elegido, se ve en inverso solo si todas sus copias lo son. */
  protected readonly reverseView = signal<boolean | null>(null);
  protected readonly showReverse = computed(() => {
    const choice = this.reverseView();
    if (choice !== null) return choice && this.reverseCount() > 0;
    return this.reverseCount() > 0 && this.reverseCount() >= this.count();
  });

  // ── Imagen propia (WWE / Topps NBA: el admin sube la foto) ──
  protected readonly canUpload = computed(() => (this.gameId() === 'wwe' || this.gameId() === 'topps-nba') && this.auth.isAdmin());
  protected readonly uploading = signal(false);
  /** Dorso recién subido en esta ficha (hasta que el catálogo se recargue). */
  protected readonly backPreview = signal<string | null>(null);
  protected readonly isLandscape = isLandscapeUrl;
  private readonly preview = signal<string | null>(null);
  /** Videojuegos y vinilos: al girar se ve el objeto por detrás (caja o funda), no un dorso de carta. */
  protected readonly objectBack = computed(() => !!this.card().videogame || !!vinylOf(this.card()));
  protected readonly shownCard = computed(() => {
    const p = this.preview();
    if (!p) return this.card();
    const { fit: _fit, ...card } = this.card();
    return { ...card, imageSmall: p, imageLarge: p, photo: true, ...(isLandscapeUrl(p) ? { fit: 'contain' as const, landscape: true } : { landscape: false }) };
  });

  protected async upload(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (!file || this.uploading()) return;
    this.uploading.set(true);
    try {
      const card = this.card();
      // Con la carta girada se sube su dorso.
      const back = this.flipped();
      const url = await this.cardImages.upload(this.gameId() as 'wwe' | 'topps-nba', card.expansionId, back ? backId(card.id) : card.id, file);
      (back ? this.backPreview : this.preview).set(url);
      this.catalog.forget(this.gameId() as 'wwe' | 'topps-nba', card.expansionId);
      this.toast.show(back ? 'Dorso guardado. Lo verán todos los que tengan cuenta.' : 'Imagen guardada. La verán todos los que tengan cuenta.');
    } catch {
      this.error.set('No se pudo subir la imagen. Inténtalo otra vez.');
    } finally {
      this.uploading.set(false);
    }
  }

  // ── Ficha técnica (Pokémon, en vivo de TCGdex) ──
  protected readonly details = resource({
    params: () => (this.gid() === 'pokemon' ? { id: this.card().id, lang: this.lang.language() } : undefined),
    loader: ({ params }) => this.info.details('pokemon', params.id, params.lang),
  });

  // ── Mercado: archivos de precios por expansión (Cardmarket en Pokémon y Magic; TCGplayer aprox. en el resto) ──
  private readonly priceFile = resource({
    params: () => ({ game: this.gid(), exp: this.card().expansionId }),
    loader: ({ params }) => this.info.prices(params.game, params.exp),
  });
  /** Juegos sin precio de mercado (cómics y anime): en su lugar, fecha o datos de la carta. */
  protected readonly noMarket = computed(() => this.gid() === 'comics' || this.gid() === 'anime' || this.gid() === 'vinilos' || this.gid() === 'videojuegos' || this.gid() === 'lego');
  protected readonly marketSource = computed(() =>
    this.gid() === 'pokemon' || this.gid() === 'magic' ? 'Cardmarket' : 'Mercado · TCGplayer aprox.',
  );
  protected readonly market = computed(() => {
    const p = this.priceFile.value()?.prices[this.card().id];
    const live = this.details.value()?.price;
    const normal = p?.t ?? live?.trend ?? null;
    const reverse = p?.r ?? live?.reverseTrend ?? null;
    if (normal == null && reverse == null) return null;
    return { normal, reverse, avg30: p?.a ?? live?.avg30 ?? null, low: live?.low ?? null };
  });
  protected readonly marketLoading = computed(() => this.priceFile.isLoading() && !this.priceFile.hasValue());
  protected readonly priceNow = computed(() => {
    const m = this.market();
    if (!m) return null;
    return this.showReverse() && m.reverse ? m.reverse : (m.normal ?? m.reverse);
  });
  /** Lo que valen tus copias (las inversas con su precio). */
  protected readonly ownedValue = computed(() => {
    const m = this.market();
    if (!m || !this.owned()) return null;
    const n = m.normal ?? m.reverse ?? 0;
    return n * this.normalCount() + (m.reverse ?? n) * this.reverseCount();
  });

  protected eur(n: number | null | undefined): string {
    return n == null ? '—' : euros(n);
  }
  protected num(n: number): string {
    return NUM.format(n);
  }

  // ── Favorita, deseo y Top 9 ──
  protected readonly isFav = computed(() => this.collection.favorites().has(this.card().id));
  protected readonly isWish = computed(() => this.collection.wishlist().has(this.card().id));
  protected readonly inBinder = computed(() => this.extras.binder().some((b) => b.cardId === this.card().id));
  protected readonly binderFull = computed(() => !this.inBinder() && this.extras.binder().length >= 9);

  protected async toggle(kind: 'fav' | 'wish'): Promise<void> {
    this.error.set('');
    const c = this.card();
    const was = kind === 'fav' ? this.isFav() : this.isWish();
    try {
      await this.collection.toggleMark({ cardId: c.id, gameId: this.gid(), expansionId: c.expansionId }, kind);
      if (!was) this.toast.show(kind === 'fav' ? 'Guardada en favoritas' : 'Tus amigos verán que la buscas', kind === 'fav' ? 'heart' : 'wish');
    } catch {
      this.error.set('No se pudo guardar. Inténtalo otra vez.');
    }
  }

  protected async toggleBinder(): Promise<void> {
    const card = this.card();
    const list = this.extras.binder();
    const adding = !this.inBinder();
    if (adding && this.binderFull()) {
      this.toast.show('Tu Top 9 está lleno: quita una desde tu perfil', 'grid');
      return;
    }
    const next = adding
      ? [...list, { gameId: this.gid(), expansionId: card.expansionId, cardId: card.id }]
      : list.filter((b) => b.cardId !== card.id);
    try {
      await this.extras.setBinder(next);
      if (adding) this.toast.show(`En tu vitrina · ${next.length} de 9 huecos`, 'grid');
    } catch {
      this.error.set('No se pudo guardar tu Top 9.');
    }
  }

  // ── Fundición: ★ 10 copias, ★★ 16, ★★★ 26 (se gastan todas menos una) ──
  /** Estrellas reales de la versión fundida (0 = normal). */
  protected readonly stars = computed(() => (this.owned() ? (this.collection.golden().get(this.card().id) ?? 0) : 0));
  /** Durante la animación se enseñan las de antes hasta que sale el sello. */
  private readonly heldStars = signal<number | null>(null);
  protected readonly shownStars = computed(() => this.heldStars() ?? this.stars());
  /** Solo se funden las de nivel especial (la rareza «blanca») o hiper (usuario, 02-12-2026; antes ultra o mejor). */
  protected readonly canForge = computed(() => this.owned() && tierScore(this.tier()) >= tierScore(GOLDEN_MIN_TIER));
  protected readonly nextCost = computed(() => nextStarCost(this.stars()));
  protected readonly forgeProgress = computed(() => Math.min(this.count(), this.nextCost() ?? 0));
  protected readonly forgeReady = computed(() => !!this.nextCost() && this.count() >= this.nextCost()!);
  protected readonly ladder = computed(() =>
    GOLDEN_STAR_COSTS.map((cost, i) => {
      const n = i + 1;
      const s = this.stars();
      return {
        n,
        name: GOLDEN_LEVEL_NAMES[n],
        stars: STAR_TEXT[n],
        detail: n <= s ? 'Conseguido' : `${cost} copias`,
        state: n <= s ? 'done' : n === s + 1 ? 'cur' : '',
      };
    }),
  );
  protected readonly forgeTitle = computed(() =>
    this.stars() > 0 ? `${STAR_TEXT[this.stars()]} ${GOLDEN_LEVEL_NAMES[this.stars()]}` : 'Aún sin fundir',
  );
  protected readonly forgeSub = computed(() =>
    this.stars() >= 3
      ? 'Nivel máximo. Brilla así en tu perfil, tu Top 9 y el muro.'
      : this.stars() > 0
        ? 'Marco de filigrana y tinte dorado en toda la app.'
        : 'Junta 10 copias y se vuelve dorada en toda la app.',
  );
  protected readonly fusing = signal(false);
  /** Nivel al que se sube (para el sello de la animación). */
  protected readonly fuseTo = signal(0);
  /** Halo del panel tras fundir. */
  protected readonly justFused = signal(false);
  private fuseTimer: ReturnType<typeof setTimeout> | undefined;
  private swapTimer: ReturnType<typeof setTimeout> | undefined;

  protected async fuse(): Promise<void> {
    if (this.fusing() || !this.forgeReady()) return;
    const from = this.stars();
    const to = from + 1;
    this.error.set('');
    this.resetSpin();
    this.fuseTo.set(to);
    if (!this.reduced) {
      this.heldStars.set(from);
      this.fusing.set(true);
    }
    try {
      await this.collection.fuseGolden(this.card().id);
    } catch (err) {
      clearTimeout(this.fuseTimer);
      this.fusing.set(false);
      this.heldStars.set(null);
      this.error.set(
        isMissingObject(err)
          ? 'Fundir aún no está activado en el servidor. Tus copias siguen intactas.'
          : err instanceof Error && /copias|dorada|nivel/.test(err.message)
            ? err.message
            : 'No se pudo fundir. Prueba otra vez.',
      );
      return;
    }
    this.reverseView.set(false);
    const done = () => {
      this.fusing.set(false);
      this.heldStars.set(null);
      this.justFused.set(true);
      setTimeout(() => this.justFused.set(false), 900);
      this.toast.show(`¡${GOLDEN_LEVEL_NAMES[to]}! Ya brilla en tu perfil`, 'star');
    };
    if (this.reduced) return done();
    this.swapTimer = setTimeout(() => this.heldStars.set(null), FUSE_SWAP_MS);
    this.fuseTimer = setTimeout(done, FUSE_MS);
  }

  // ── Repetidas: vender (mercadillo) y convertir en polvo ──
  protected readonly duplicates = computed(() => Math.max(0, this.count() - 1));
  /** Valor de ESTA carta según lo difícil que es sacarla en su expansión (`CardValuesService`). */
  private readonly values = inject(CardValuesService);
  private readonly valueRef = computed(() => ({ gameId: this.gid(), expansionId: this.card().expansionId, rarity: this.card().rarity, tier: this.tier() }));
  protected readonly dustEach = computed(() => this.values.dust(this.valueRef()));
  protected readonly dustGain = computed(() =>
    dustFor(this.tier(), dustPlan(this.count(), this.reverseCount(), this.duplicates()), this.dustEach()),
  );
  /** Precio sugerido: la mitad de lo que cuesta comprarla con polvo. */
  protected readonly defaultPrice = computed(() => this.values.suggested(this.valueRef()));
  protected readonly selling = signal(false);

  // ── Tasación (Bóveda · Tasación): una repetida va a una funda con nota ──
  protected readonly grading = inject(GradingService);
  protected readonly canGrade = computed(() => this.grading.available(this.gid()));
  protected readonly gradePrice = computed(() => this.grading.price(this.valueRef(), false));
  protected readonly gradingTarget = computed<GradingTarget>(() => ({
    cardId: this.card().id,
    gameId: this.gid(),
    expansionId: this.card().expansionId,
    rarity: this.card().rarity,
    tier: this.tier(),
  }));
  /** Hoja abierta («Tasar carta» o «Mis tasaciones»). */
  protected readonly gradingSheet = signal<GradingSheetMode | null>(null);
  /** Tasación que se está revelando a pantalla completa. */
  protected readonly revealId = signal<string | null>(null);

  protected openGrading(mode: GradingSheetMode): void {
    this.grading.ensureLoaded();
    this.gradingSheet.set(mode);
  }

  protected openReveal(id: string): void {
    this.gradingSheet.set(null);
    this.revealId.set(id);
  }

  protected revealToList(): void {
    this.revealId.set(null);
    this.gradingSheet.set('list');
  }
  protected readonly sellBusy = signal(false);
  protected readonly sellPrice = signal(0);
  protected readonly convertConfirm = signal(false);
  protected readonly converting = signal(false);

  protected openSell(): void {
    this.selling.update((v) => !v);
    if (!this.sellPrice()) this.sellPrice.set(this.defaultPrice());
  }

  protected async sell(): Promise<void> {
    const card = this.card();
    this.sellBusy.set(true);
    this.error.set('');
    try {
      await this.extras.listCard(card.id, this.sellPrice(), {
        name: card.name,
        rarity: card.rarity,
        tier: this.tier(),
        imageSmall: card.imageSmall,
        expansionName: this.expansionName() ?? '',
      });
      await this.collection.refresh();
      this.selling.set(false);
      this.toast.show('En el mercadillo · Social → Mercadillo', 'check');
    } catch (err) {
      this.error.set(extrasErrorMessage(err));
    } finally {
      this.sellBusy.set(false);
    }
  }

  /** Convierte las repetidas de ESTA carta (deja 1). Las de ultra o mejor piden un segundo toque. */
  protected async convert(): Promise<void> {
    if (this.converting() || this.duplicates() < 1) return;
    if (tierScore(this.tier()) >= tierScore('ultra') && !this.convertConfirm()) {
      this.convertConfirm.set(true);
      return;
    }
    const n = this.duplicates();
    this.converting.set(true);
    this.error.set('');
    try {
      const gained = await this.collection.dustDuplicates([
        { cardId: this.card().id, qty: n, tier: this.tier(), rarity: this.card().rarity, value: this.dustEach() },
      ]);
      this.toast.show(`${n} ${n === 1 ? 'repetida convertida' : 'repetidas convertidas'} · ${this.num(gained)} de polvo`, 'dust');
    } catch {
      this.error.set('No se pudo convertir en polvo. Inténtalo otra vez.');
    } finally {
      this.converting.set(false);
      this.convertConfirm.set(false);
    }
  }

  // ── Te falta: comprar con polvo, comodín y quién la tiene ──
  protected readonly cost = computed(() => this.values.craft(this.valueRef()));
  protected readonly dust = computed(() => this.collection.wallet().dust);
  protected readonly enoughDust = computed(() => this.dust() >= this.cost());

  // ── LEGO: bolsas del set de esta bolsa (con todas, se monta) ──
  protected readonly legoBags = computed(() => {
    const b = this.card().bloques;
    if (!b) return null;
    const entries = this.collection.entries();
    return bagProgress(legoBagIds(b), (id) => entries.get(id)?.count ?? 0);
  });

  // ── Premio por completar la expansión: copias a mitad de precio ──
  private readonly expCards = resource({
    params: () => (this.owned() && this.gid() !== 'cs2' && !this.card().exclusive ? { g: this.gid() as GameId, e: this.card().expansionId } : undefined),
    loader: ({ params }) => this.catalog.cards(params.g, params.e),
  });
  protected readonly expComplete = computed(() => {
    if (!this.expCards.hasValue()) return false;
    const entries = this.collection.entries();
    return isExpansionComplete(
      this.expCards.value().map((c) => c.id),
      (id) => entries.get(id)?.count ?? 0,
    );
  });
  protected readonly copyCost = computed(() => completeCost(this.cost()));
  protected readonly buyingCopy = signal(false);

  protected async buyCopy(): Promise<void> {
    if (this.buyingCopy() || this.dust() < this.copyCost()) return;
    this.buyingCopy.set(true);
    this.error.set('');
    try {
      const c = this.card();
      await this.collection.craft({ cardId: c.id, gameId: this.gid(), expansionId: c.expansionId }, this.tier(), {
        rarity: c.rarity,
        cost: this.copyCost(),
      });
      this.toast.show(`Una copia más de ${c.name}`, 'check');
    } catch (err) {
      this.error.set(err instanceof InsufficientDustError ? err.message : this.offline() ? 'Sin conexión. Inténtalo al volver a tener red.' : 'No se pudo comprar. Inténtalo otra vez.');
    } finally {
      this.buyingCopy.set(false);
    }
  }
  protected readonly wildcard = computed(() => wildcardFor(this.tier(), this.season.items()));
  protected wildName(w: keyof typeof WILDCARD_NAME): string {
    return WILDCARD_NAME[w].replace('Comodín', 'comodín');
  }
  protected readonly buying = signal(false);

  protected async buy(): Promise<void> {
    if (this.buying() || !this.enoughDust()) return;
    this.buying.set(true);
    this.error.set('');
    try {
      const c = this.card();
      await this.collection.craft({ cardId: c.id, gameId: this.gid(), expansionId: c.expansionId }, this.tier(), {
        rarity: c.rarity,
        cost: this.cost(),
      });
      this.toast.show(`¡${c.name} ya es tuya!`, 'check');
    } catch (err) {
      this.error.set(
        err instanceof InsufficientDustError
          ? err.message
          : this.offline()
            ? 'Sin conexión. Inténtalo al volver a tener red.'
            : 'No se pudo comprar. Inténtalo otra vez.',
      );
    } finally {
      this.buying.set(false);
    }
  }

  protected async redeem(w: keyof typeof WILDCARD_NAME): Promise<void> {
    if (this.buying()) return;
    this.buying.set(true);
    this.error.set('');
    try {
      const c = this.card();
      await this.season.redeem(w, { cardId: c.id, gameId: this.gid(), expansionId: c.expansionId });
      this.toast.show(`¡${c.name} ya es tuya!`, 'check');
    } catch {
      this.error.set('No se pudo usar el comodín. Inténtalo otra vez.');
    } finally {
      this.buying.set(false);
    }
  }

  /** Amigos que la tienen repetida (solo con cuenta). */
  protected readonly holders = resource({
    params: () => (this.missing() && this.social.enabled ? { id: this.card().id, me: this.auth.user()?.id ?? null } : undefined),
    loader: ({ params }) => this.social.holdersOf(params.id, params.me),
  });
  protected readonly holderNames = computed(() => {
    const list = (this.holders.value() ?? []).map((h) => h.username);
    if (list.length <= 2) return list.join(' y ');
    return `${list.slice(0, 2).join(', ')} y ${list.length - 2} más`;
  });

  // ── Botón principal del móvil (UNA acción según la carta) ──
  protected readonly primary = computed<{ kind: 'fuse' | 'buy' | 'convert' | 'top' | 'none'; text: string; off: boolean }>(() => {
    if (this.missing()) {
      return { kind: 'buy', text: this.enoughDust() ? `Comprar por ${this.num(this.cost())}` : 'Te falta polvo', off: !this.enoughDust() || this.buying() };
    }
    if (!this.owned()) return { kind: 'none', text: '', off: true };
    if (this.canForge() && this.forgeReady()) {
      return { kind: 'fuse', text: `Fundir ${this.nextCost()} para ${STAR_TEXT[this.stars() + 1]}`, off: this.fusing() };
    }
    if (this.duplicates() > 0 && tierScore(this.tier()) < tierScore('ultra')) {
      return { kind: 'convert', text: `Convertir en polvo · ${this.num(this.dustGain())}`, off: this.converting() };
    }
    return { kind: 'top', text: this.inBinder() ? 'Quitar de mi Top 9' : 'Poner en mi Top 9', off: this.binderFull() };
  });

  protected runPrimary(): void {
    switch (this.primary().kind) {
      case 'fuse':
        void this.fuse();
        break;
      case 'buy':
        void this.buy();
        break;
      case 'convert':
        void this.convert();
        break;
      case 'top':
        void this.toggleBinder();
        break;
    }
  }

  // ── Escenario: inclinación con giroscopio (permiso en iOS desde un gesto) y deslizar para cambiar ──
  private swipeX: number | null = null;
  private swipeY = 0;

  // ── Girar la carta arrastrando (ratón o dedo), 360° en los dos ejes y con inercia ──
  private readonly flipEl = viewChild<ElementRef<HTMLElement>>('flipEl');
  private rot = { x: 0, y: 0 };
  private vel = { x: 0, y: 0 };
  private drag: { id: number; x: number; y: number; t: number } | null = null;
  private spinRaf = 0;
  private settleTimer: ReturnType<typeof setTimeout> | undefined;
  /** Girada a mano (fuera de las dos caras planas): sin la inclinación del escenario. */
  protected readonly spun = signal(false);
  private readonly stopOnDestroy = inject(DestroyRef).onDestroy(() => {
    this.stopSpin();
    this.feedback.stopSong();
  });

  /** Vinilos: el fragmento de la canción estrella (30 s). */
  private readonly feedback = inject(FeedbackService);
  protected readonly songOn = signal(false);
  /** Al pasar a otra carta, se corta. */
  private readonly songReset = effect(() => {
    this.card().id;
    untracked(() => {
      if (!this.songOn()) return;
      clearTimeout(this.songTimer);
      this.feedback.stopSong();
      this.songOn.set(false);
    });
  });
  private songTimer: ReturnType<typeof setTimeout> | undefined;
  protected toggleSong(): void {
    clearTimeout(this.songTimer);
    if (this.songOn()) {
      this.feedback.stopSong();
      this.songOn.set(false);
      return;
    }
    this.feedback.song(this.card().vinyl?.preview, 30);
    this.songOn.set(true);
    this.songTimer = setTimeout(() => this.songOn.set(false), 30000);
  }

  /** Escribe el giro en el DOM (sin pasar por la detección de cambios) y decide qué cara se ve. */
  private paint(animate: boolean): void {
    const el = this.flipEl()?.nativeElement;
    if (el) {
      el.classList.toggle('is-free', !animate);
      el.style.transform = `rotateX(${this.rot.x}deg) rotateY(${this.rot.y}deg)`;
    }
    const rad = Math.PI / 180;
    const back = Math.cos(this.rot.x * rad) * Math.cos(this.rot.y * rad) < 0;
    if (back !== this.flipped()) this.flipped.set(back);
  }

  private stopSpin(): void {
    cancelAnimationFrame(this.spinRaf);
    clearTimeout(this.settleTimer);
    this.drag = null;
  }

  /** Vuelve a la cara de delante sin animación (otra carta, fundir). */
  private resetSpin(): void {
    this.stopSpin();
    this.rot = { x: 0, y: 0 };
    this.spun.set(false);
    this.flipped.set(false);
    this.paint(false);
  }

  /** Botón "Girar" y tecla F: media vuelta desde la cara más cercana. */
  protected toggleFace(): void {
    this.stopSpin();
    this.rot = { x: 0, y: Math.round(this.rot.y / 180) * 180 + 180 };
    this.spun.set(false);
    this.paint(true);
  }

  /** Ya se abrió sola la inspección (videojuegos, al abrir la ficha). */
  private autoInspected = false;

  /** Videojuego: tocar la caja abre Inspeccionar (ahí se gira en 3D de verdad; aquí no se arrastra). */
  protected onStageClick(): void {
    if (this.shownCard().videogame) this.inspecting.set(true);
  }

  protected onSpinDown(e: PointerEvent): void {
    if (this.fusing() || e.button > 0 || this.shownCard().videogame) return;
    e.stopPropagation(); // sobre la carta se gira; deslizar para cambiar de carta, fuera de ella
    void this.tiltService.enable();
    this.stopSpin();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    this.vel = { x: 0, y: 0 };
    this.spun.set(true);
  }

  protected onSpinMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const k = 0.55; // grados por píxel
    const dy = (e.clientX - d.x) * k;
    const dx = -(e.clientY - d.y) * k;
    const dt = Math.max(8, e.timeStamp - d.t);
    this.rot.y += dy;
    this.rot.x += dx;
    const max = 2.2; // grados por ms
    const clamp = (v: number) => Math.max(-max, Math.min(max, v));
    this.vel = { x: clamp(0.7 * (dx / dt) + 0.3 * this.vel.x), y: clamp(0.7 * (dy / dt) + 0.3 * this.vel.y) };
    this.drag = { id: d.id, x: e.clientX, y: e.clientY, t: e.timeStamp };
    this.paint(false);
  }

  protected onSpinUp(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    // Si se paró antes de soltar, no hay lanzamiento.
    if (e.timeStamp - d.t > 90 || this.reduced) this.vel = { x: 0, y: 0 };
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(40, now - last);
      last = now;
      this.rot.x += this.vel.x * dt;
      this.rot.y += this.vel.y * dt;
      const f = Math.pow(0.975, dt / 16.7);
      this.vel = { x: this.vel.x * f, y: this.vel.y * f };
      this.paint(false);
      if (Math.hypot(this.vel.x, this.vel.y) > 0.01) this.spinRaf = requestAnimationFrame(step);
      else this.settleTimer = setTimeout(() => this.settle(), 1800);
    };
    this.spinRaf = requestAnimationFrame(step);
  }

  /** Quieta un rato: vuelve sola a la cara (delante o detrás) que más se ve. */
  private settle(): void {
    const near = (a: number) => Math.round(a / 180) * 180;
    const x = near(this.rot.x);
    // Boca abajo (x en 180) equivale a la otra cara con y + 180: se queda de pie.
    const flipX = Math.abs(x / 180) % 2 === 1;
    this.rot = { x: 0, y: near(this.rot.y) + (flipX ? 180 : 0) };
    this.spun.set(false);
    this.paint(true);
  }

  // ── Hoja del móvil: se arrastra con el dedo entre baja (solo el nombre: sitio para girar la carta), media y alta ──
  protected readonly sheetLow = signal(false);
  private readonly infoEl = viewChild<ElementRef<HTMLElement>>('infoEl');
  private readonly headEl = viewChild<ElementRef<HTMLElement>>('headEl');
  private sheetDrag: { id: number; y: number; top: number; moved: boolean; el: HTMLElement } | null = null;
  private sheetDragged = false;
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);

  private isMobile(): boolean {
    return typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches;
  }

  /** Altura de la hoja a su contenido: la media sin hueco debajo de las cifras y la baja con solo el nombre. */
  protected fitSheet(): void {
    const info = this.infoEl()?.nativeElement;
    if (!info || !this.isMobile()) return;
    const scroll = info.querySelector<HTMLElement>('.info__scroll');
    const handle = info.querySelector<HTMLElement>('.handle');
    const bar = info.querySelector<HTMLElement>('.abar');
    const head = this.headEl()?.nativeElement;
    if (!scroll || !handle) return;
    const base = handle.offsetHeight + (bar?.offsetHeight ?? 0);
    // Contenido de la hoja media (lo de `.more` está oculto): lo que mide su hijo más bajo.
    let mid = 0;
    for (const c of Array.from(scroll.children) as HTMLElement[]) {
      if (c.classList.contains('more') || c.offsetParent === null) continue;
      mid = Math.max(mid, c.offsetTop - scroll.offsetTop + c.offsetHeight);
    }
    const host = this.hostEl.nativeElement;
    host.style.setProperty('--sheet-fit', `${Math.ceil(base + mid + 18)}px`);
    host.style.setProperty('--sheet-low', `${Math.ceil(handle.offsetHeight + (head?.offsetHeight ?? 60) + 22)}px`);
  }

  private setSheet(state: 'low' | 'mid' | 'high'): void {
    this.sheetLow.set(state === 'low');
    this.expanded.set(state === 'high');
  }

  protected onHandleClick(): void {
    if (this.sheetDragged) {
      this.sheetDragged = false;
      return;
    }
    this.setSheet(this.expanded() ? 'mid' : this.sheetLow() ? 'mid' : 'high');
  }

  protected onSheetDown(e: PointerEvent): void {
    if (!this.isMobile() || e.button > 0) return;
    const t = e.target as HTMLElement;
    // Se arrastra desde el asa o la cabecera (nombre); el resto de la hoja se desplaza o tiene botones.
    if (!t.closest('.handle, .head') || t.closest('a, input, button:not(.handle)')) return;
    const el = this.infoEl()?.nativeElement;
    if (!el) return;
    this.sheetDrag = { id: e.pointerId, y: e.clientY, top: el.getBoundingClientRect().top, moved: false, el };
  }

  protected onSheetMove(e: PointerEvent): void {
    const d = this.sheetDrag;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return;
      d.moved = true;
      d.el.setPointerCapture?.(e.pointerId);
      d.el.classList.add('is-dragging');
    }
    d.el.style.top = `${Math.max(60, Math.min(window.innerHeight - 70, d.top + dy))}px`;
  }

  protected onSheetUp(e: PointerEvent): void {
    const d = this.sheetDrag;
    if (!d || d.id !== e.pointerId) return;
    this.sheetDrag = null;
    if (!d.moved) return;
    this.sheetDragged = true;
    setTimeout(() => (this.sheetDragged = false), 400);
    d.el.classList.remove('is-dragging');
    d.el.style.top = '';
    const dy = e.clientY - d.y;
    if (Math.abs(dy) < 40) return;
    const order = ['high', 'mid', 'low'] as const;
    const now = this.expanded() ? 0 : this.sheetLow() ? 2 : 1;
    const steps = Math.abs(dy) > window.innerHeight * 0.45 ? 2 : 1;
    this.setSheet(order[Math.max(0, Math.min(2, now + Math.sign(dy) * steps))]);
  }

  protected onStageDown(e: PointerEvent): void {
    void this.tiltService.enable();
    if (e.pointerType !== 'touch') return;
    this.swipeX = e.clientX;
    this.swipeY = e.clientY;
  }

  protected onStageUp(e: PointerEvent): void {
    if (this.swipeX == null) return;
    const dx = e.clientX - this.swipeX;
    const dy = e.clientY - this.swipeY;
    this.swipeX = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.4) this.go(dx < 0 ? 1 : -1);
  }

  protected go(dir: -1 | 1): void {
    if (!this.nav() || this.fusing()) return;
    this.step.emit(dir);
  }

  protected onKey(e: KeyboardEvent): void {
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    // Con la inspección abierta, el teclado es suyo (flechas giran, Esc la cierra).
    if (this.inspecting() || this.gradingSheet() || this.revealId()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (this.zoomed()) {
        this.zoomed.set(false);
        this.zoomBig.set(false);
      } else this.closed.emit();
      return;
    }
    if (e.key === 'Tab') return this.trapFocus(e);
    if (typing || this.zoomed()) return;
    if (e.key === 'ArrowLeft') this.go(-1);
    else if (e.key === 'ArrowRight') this.go(1);
    else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey) this.toggleFace();
  }

  /** Foco atrapado dentro de la ficha. */
  private trapFocus(e: KeyboardEvent): void {
    const items = Array.from(
      this.host.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), summary, [tabindex="0"]'),
    ).filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !this.host.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !this.host.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  protected offline(): boolean {
    return typeof navigator !== 'undefined' && !navigator.onLine;
  }

  // ── Ficha técnica de Pokémon ──
  protected typeName(t: string): string {
    return TYPE_ES[t] ?? t;
  }
  protected energyInitial(t: string): string {
    return (TYPE_ES[TYPE_EN[t] ?? t] ?? t).slice(0, 1);
  }
  protected energyKey(t: string): string {
    return TYPE_EN[t] ?? t;
  }
  protected typeNames(types: readonly string[]): string {
    return types.map((t) => this.typeName(t)).join(', ');
  }
  protected weaknessTypes(d: { weaknesses: { type: string }[] }): string[] {
    return d.weaknesses.map((w) => w.type);
  }
  protected stageName(stage: string): string {
    return { Basic: 'Básico', Stage1: 'Fase 1', Stage2: 'Fase 2', VMAX: 'VMAX', VSTAR: 'VSTAR', MEGA: 'Mega' }[stage] ?? stage;
  }
}
