import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { GAMES } from '../../core/data/games';
import { GRADING_CONFIG } from '../../core/grading/grading-config';
import { GRADE_WORDS, Grade, Grading, SlabLabel, formatCert, shortGameName, slabName } from '../../core/grading/grading';
import { GradingService } from '../../core/grading/grading.service';
import { CardValuesService } from '../../core/economy/card-values.service';
import { SocialExtrasService, extrasErrorMessage } from '../../core/social/extras.service';
import { GameId } from '../../core/models';
import { GradedSlabComponent } from '../../shared/components/graded-slab/graded-slab.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';

type Phase = 'llega' | 'tension' | 'abriendo' | 'resultado';
type Fx = 'oro' | 'plata' | 'perla' | 'calma';

const HOLD_MS = 1500;
const DECAY_MS = 400;
const OPEN_MS = 1350;

const MESSAGES: Record<Fx, string> = {
  oro: 'Solo 1 de cada 200 tasaciones llega aquí. Saldrá en el muro para que lo vea todo el mundo.',
  plata: 'Casi perfecta. Sale en el muro.',
  perla: 'Bien conservada, ya sellada y protegida. Vale más en el mercadillo.',
  calma: 'Sellada y protegida para siempre. Cada funda cuenta la historia de su carta.',
};

/** 28 chispas en corona (las mismas siempre: sin aleatorio en la plantilla). */
const SPARKS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.13;
  const r = 130 + ((i * 37) % 90);
  const s = 4 + (i % 4) * 1.5;
  return { dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r), s, d: (i % 5) * 70 };
});

/**
 * Revelado de una tasación a pantalla completa: llega la funda precintada, se mantiene pulsado 1,5 s (la tensión se
 * pierde si se suelta), se retira el precinto y sale la nota con efectos según lo alta que sea. Si la tasación ya
 * estaba revelada, enseña directamente el resultado (sin repetir la ceremonia).
 */
@Component({
  selector: 'app-grading-reveal',
  imports: [GradedSlabComponent],
  templateUrl: './grading-reveal.component.html',
  styleUrl: './grading-reveal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'close()' },
})
export class GradingRevealComponent implements OnInit {
  private readonly catalog = inject(CatalogService);
  private readonly service = inject(GradingService);
  private readonly zone = inject(NgZone);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly rarityLabel = new RarityLabelPipe();

  /** Tasación propia (se busca en `GradingService`). */
  readonly gradingId = input('');
  /** O una funda ya revelada de otro (vitrina, muro): solo se mira. */
  readonly grading = input<Grading | null>(null);
  /** Quién la tiene (para la cabecera si es de otro). */
  readonly owner = input<string | null>(null);
  readonly closed = output<void>();
  readonly showList = output<void>();

  protected readonly sparks = SPARKS;
  protected readonly phase = signal<Phase>('llega');
  protected readonly k = signal(0);
  protected readonly error = signal<string | null>(null);
  protected readonly reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  protected readonly wide = typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches;

  protected readonly item = computed(() => this.grading() ?? this.service.byId(this.gradingId()));
  /** Funda de otro: sin «Ver mis tasaciones». */
  protected readonly foreign = computed(() => !!this.grading());
  protected readonly grade = computed<Grade>(() => this.item()?.grade ?? 1);
  protected readonly fx = computed<Fx>(() => {
    const n = this.grade();
    return n === 10 ? 'oro' : n === 9 ? 'plata' : n >= 5 ? 'perla' : 'calma';
  });
  protected readonly title = computed(() => `${GRADE_WORDS[this.grade()].toUpperCase()} ${this.grade()}`);
  protected readonly message = computed(() => MESSAGES[this.fx()]);
  protected readonly mult = computed(() => {
    const x = GRADING_CONFIG.marketFactor[this.grade()] ?? GRADING_CONFIG.marketBase;
    return '×' + String(x).replace('.', ',');
  });
  protected readonly cert = computed(() => formatCert(this.item()?.cert ?? ''));
  protected readonly eyebrow = computed(() => {
    switch (this.phase()) {
      case 'tension':
        return 'No sueltes…';
      case 'abriendo':
        return 'Retirando el precinto…';
      case 'resultado':
        return `${this.owner() ? 'De ' + this.owner() + ' · ' : ''}${this.data.hasValue() ? this.data.value().label.name : 'Tu carta'} · Bóveda · Tasación`;
      default:
        return 'Ha llegado tu funda';
    }
  });

  protected readonly data = resource({
    params: () => {
      const g = this.item();
      return g ? { cardId: g.cardId, gameId: g.gameId as GameId, expansionId: g.expansionId, cert: g.cert } : undefined;
    },
    loader: async ({ params }) => {
      const [cards, expansion] = await Promise.all([
        this.catalog.cards(params.gameId, params.expansionId),
        this.catalog.expansion(params.gameId, params.expansionId),
      ]);
      const card = cards.find((c) => c.id === params.cardId);
      if (!card) throw new Error('Carta no encontrada');
      const game = GAMES.find((x) => x.id === params.gameId);
      const label: SlabLabel = {
        name: slabName(card.name),
        game: shortGameName(game?.name ?? ''),
        year: expansion?.releaseDate?.slice(0, 4),
        expansion: expansion?.name ?? params.expansionId,
        number: card.number,
        rarity: this.rarityLabel.transform(card.rarity),
        cert: params.cert,
      };
      return { card, label, gameId: params.gameId, tier: this.catalog.adapter(params.gameId).rarityTier(card.rarity) };
    },
  });

  // ── Vender la funda (mercadillo; solo con cuenta y la migración aplicada) ──
  private readonly extras = inject(SocialExtrasService);
  private readonly values = inject(CardValuesService);
  protected readonly wallFrom = GRADING_CONFIG.wallFrom;
  protected readonly selling = signal(false);
  protected readonly sellBusy = signal(false);
  protected readonly sellError = signal<string | null>(null);
  protected readonly sellPrice = signal(0);
  protected readonly sold = signal(false);
  protected readonly fmt = (n: number) => n.toLocaleString('es-ES');
  private readonly factor = computed(() => GRADING_CONFIG.marketFactor[this.grade()] ?? GRADING_CONFIG.marketBase);
  protected readonly multText = computed(() => String(this.factor()).replace('.', ','));
  protected readonly suggested = computed(() => {
    if (!this.data.hasValue()) return 0;
    const d = this.data.value();
    const base = this.values.suggested({ gameId: d.gameId, expansionId: d.card.expansionId, rarity: d.card.rarity, tier: d.tier });
    return Math.min(5_000_000, Math.max(1, Math.round(base * this.factor())));
  });
  protected readonly canSell = computed(
    () => !this.foreign() && !!this.item()?.revealedAt && !this.item()?.listingId && !this.sold() && this.extras.canListGraded(),
  );

  protected openSell(): void {
    this.sellPrice.set(this.suggested());
    this.sellError.set(null);
    this.selling.set(true);
  }

  protected async sell(): Promise<void> {
    const g = this.item();
    if (!g || !this.data.hasValue() || this.sellBusy()) return;
    const d = this.data.value();
    this.sellBusy.set(true);
    this.sellError.set(null);
    try {
      await this.extras.listGraded(g.id, this.sellPrice(), {
        name: d.card.name,
        rarity: d.card.rarity,
        tier: d.tier,
        imageSmall: d.card.imageSmall,
        expansionName: d.label.expansion,
      });
      this.selling.set(false);
      this.sold.set(true);
      void this.service.load().catch(() => undefined);
    } catch (err) {
      this.sellError.set(extrasErrorMessage(err));
    } finally {
      this.sellBusy.set(false);
    }
  }

  private holding = false;
  private raf = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private revealing = false;

  ngOnInit(): void {
    if (this.item()?.revealedAt) this.phase.set('resultado');
  }

  constructor() {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.hold, .fin .btn')?.focus());
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.raf);
      clearTimeout(this.timer);
    });
  }

  protected close(): void {
    this.closed.emit();
  }

  protected holdStart(e: PointerEvent): void {
    if (!this.canHold()) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* sin captura: da igual */
    }
    this.holding = true;
    this.run();
  }

  protected holdEnd(): void {
    this.holding = false;
  }

  protected keyDown(e: KeyboardEvent): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (e.repeat || !this.canHold()) return;
    this.holding = true;
    this.run();
  }

  protected keyUp(e: KeyboardEvent): void {
    if (e.key === ' ' || e.key === 'Enter') this.holding = false;
  }

  private canHold(): boolean {
    const p = this.phase();
    return p === 'llega' || p === 'tension';
  }

  /** La tensión sube mientras se mantiene y cae al soltar (fuera de la zona: un frame por paso). */
  private run(): void {
    cancelAnimationFrame(this.raf);
    this.zone.runOutsideAngular(() => {
      let last = performance.now();
      const step = (t: number) => {
        const dt = Math.min(60, t - last);
        last = t;
        let k = this.k();
        k = this.holding ? Math.min(1, k + dt / (this.reduced ? 600 : HOLD_MS)) : Math.max(0, k - dt / DECAY_MS);
        if (k >= 1) {
          this.holding = false;
          this.zone.run(() => this.open());
          return;
        }
        this.zone.run(() => {
          this.k.set(k);
          this.phase.set(k > 0 ? 'tension' : 'llega');
        });
        if (k > 0 || this.holding) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });
  }

  private async open(): Promise<void> {
    if (this.revealing) return;
    this.revealing = true;
    this.k.set(1);
    this.phase.set('abriendo');
    const wait = new Promise((r) => (this.timer = setTimeout(r, this.reduced ? 200 : OPEN_MS)));
    try {
      await Promise.all([this.service.reveal(this.gradingId()), wait]);
      this.k.set(0);
      this.phase.set('resultado');
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.fin .btn')?.focus());
    } catch {
      this.error.set('No se ha podido revelar. Prueba otra vez.');
      this.k.set(0);
      this.phase.set('llega');
    } finally {
      this.revealing = false;
    }
  }
}
