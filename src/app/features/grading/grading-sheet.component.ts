import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  resource,
  signal,
} from '@angular/core';

import { CollectionService } from '../../core/collection/collection.service';
import { InsufficientDustError } from '../../core/collection/collection.repository';
import { CatalogService } from '../../core/data/catalog.service';
import { GRADE_WORDS, Grade, Grading, formatCert, formatCountdown, gradingStatus } from '../../core/grading/grading';
import { GRADING_CONFIG } from '../../core/grading/grading-config';
import { GradingService, GradingTarget } from '../../core/grading/grading.service';
import { Card, GameId } from '../../core/models';
import { GradedSlabThumbComponent } from '../../shared/components/graded-slab/graded-slab-thumb.component';

export type GradingSheetMode = 'form' | 'list';

const GRADES: Grade[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const fmt = (n: number) => n.toLocaleString('es-ES');
const pct = (n: number) => `${String(n).replace('.', ',')} %`;
const factor = (n: number) => `×${String(n).replace('.', ',')}`;

/**
 * Tasar una carta (hoja inferior en el móvil, panel lateral en el ordenador) y «Mis tasaciones».
 * Diseño: Claude Design, tableros «Flujo de tasar» y «Estados del flujo».
 */
@Component({
  selector: 'app-grading-sheet',
  imports: [GradedSlabThumbComponent],
  templateUrl: './grading-sheet.component.html',
  styleUrl: './grading-sheet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class GradingSheetComponent {
  protected readonly grading = inject(GradingService);
  private readonly collection = inject(CollectionService);
  private readonly catalog = inject(CatalogService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** La carta de la ficha (para tasarla); sin ella, solo «Mis tasaciones». */
  readonly card = input<Card | null>(null);
  readonly target = input<GradingTarget | null>(null);
  readonly count = input(0);
  readonly mode = input<GradingSheetMode>('form');
  readonly closed = output<void>();
  /** Abrir la revelación de una tasación lista. */
  readonly reveal = output<string>();

  protected readonly view = signal<GradingSheetMode>('form');
  protected readonly express = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly words = GRADE_WORDS;
  protected readonly fmt = fmt;
  protected readonly cert = formatCert;
  protected readonly minutes = GRADING_CONFIG.minutes;
  protected readonly sharePct = Math.round(GRADING_CONFIG.priceShare * 100);

  constructor() {
    this.grading.ensureLoaded();
    afterNextRender(() => {
      this.view.set(this.mode());
      this.host.nativeElement.querySelector<HTMLElement>('h2')?.focus();
    });
  }

  private readonly ref = computed(() => {
    const t = this.target();
    return t ? { gameId: t.gameId, expansionId: t.expansionId, rarity: t.rarity, tier: t.tier } : null;
  });
  protected readonly value = computed(() => (this.ref() ? this.grading.value(this.ref()!) : 0));
  protected readonly priceNormal = computed(() => (this.ref() ? this.grading.price(this.ref()!, false) : 0));
  protected readonly priceExpress = computed(() => (this.ref() ? this.grading.price(this.ref()!, true) : 0));
  protected readonly price = computed(() => (this.express() ? this.priceExpress() : this.priceNormal()));
  protected readonly dust = computed(() => this.collection.wallet().dust);
  protected readonly left = computed(() => this.dust() - this.price());
  protected readonly block = computed(() => {
    const t = this.target();
    if (!t) return null;
    if (!this.grading.available(t.gameId)) return this.grading.block(t.gameId, this.count()) ?? 'La tasación aún no está disponible con cuenta.';
    return this.grading.block(t.gameId, this.count());
  });

  /** Barras de probabilidad (la más alta llena el alto). */
  protected readonly dist = computed(() => {
    const odds = GRADING_CONFIG.odds;
    const max = Math.max(...Object.values(odds));
    return GRADES.map((n) => ({ n, pct: pct(odds[n]), h: Math.max(4, Math.round((odds[n] / max) * 100)), top: n === 10 }));
  });
  protected readonly oneIn = Math.round(100 / GRADING_CONFIG.odds[10]);
  protected readonly perks = (() => {
    const f = GRADING_CONFIG.marketFactor;
    return [
      { n: '10', t: 'Etiqueta Oro', x: factor(f[10] ?? 1), gold: true },
      { n: '9', t: 'Filo plateado', x: factor(f[9] ?? 1), gold: false },
      { n: '7–8', t: 'Más valor en el mercadillo', x: factor(f[8] ?? 1), gold: false },
      { n: '1–6', t: 'Protegida y lista para tu vitrina', x: factor(GRADING_CONFIG.marketBase), gold: false },
    ];
  })();

  // ── Mis tasaciones ──
  /** La primera en curso (la bandeja grande). */
  protected readonly current = computed(() => this.grading.inProgress()[0] ?? null);
  protected readonly others = computed(() => this.grading.inProgress().slice(1));
  protected readonly remaining = computed(() => {
    const g = this.current();
    return g ? Math.max(0, (g.readyAt - this.grading.now()) / 1000) : 0;
  });
  protected readonly progress = computed(() => {
    const g = this.current();
    if (!g) return 0;
    const total = Math.max(1, g.readyAt - g.createdAt);
    return Math.min(1, Math.max(0, (this.grading.now() - g.createdAt) / total));
  });
  protected readonly steps = computed(() => {
    const p = this.progress();
    return [
      { t: 'Recibida', w: 100, on: true },
      { t: 'Bordes y esquinas', w: Math.round(Math.min(1, p / 0.7) * 100), on: p > 0.05 },
      { t: 'Sellado', w: Math.round(Math.max(0, (p - 0.7) / 0.3) * 100), on: p > 0.7 },
    ];
  });
  protected readonly countdown = computed(() => formatCountdown(this.remaining()));
  protected countdownOf(g: Grading): string {
    return formatCountdown((g.readyAt - this.grading.now()) / 1000);
  }
  protected statusOf(g: Grading): string {
    return gradingStatus(g, this.grading.now());
  }
  protected ago(g: Grading): string {
    const days = Math.floor((this.grading.now() - (g.revealedAt ?? g.readyAt)) / 86_400_000);
    return days <= 0 ? 'Tasada hoy' : days === 1 ? 'Tasada ayer' : `Tasada hace ${days} días`;
  }

  /** Nombre e imagen de cada carta de la lista (del catálogo, por expansión). */
  protected readonly cards = resource({
    params: () => {
      const keys = new Set(this.grading.list().map((g) => `${g.gameId}|${g.expansionId}`));
      return [...keys].sort().join(',');
    },
    loader: async ({ params }) => {
      const map = new Map<string, Card>();
      if (!params) return map;
      await Promise.all(
        params.split(',').map(async (k) => {
          const [gameId, expansionId] = k.split('|');
          const cards = await this.catalog.cards(gameId as GameId, expansionId).catch(() => [] as Card[]);
          for (const c of cards) map.set(c.id, c);
        }),
      );
      return map;
    },
  });
  protected cardOf(g: Grading): Card | undefined {
    return this.cards.hasValue() ? this.cards.value().get(g.cardId) : undefined;
  }

  protected async confirm(): Promise<void> {
    const t = this.target();
    if (!t || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const g = await this.grading.start(t, this.express());
      if (g.grade) this.reveal.emit(g.id);
      else this.view.set('list');
    } catch (err) {
      this.error.set(err instanceof InsufficientDustError ? 'No tienes polvo suficiente.' : err instanceof Error ? err.message : 'No se ha podido tasar.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async rush(g: Grading): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const done = await this.grading.rush(g.id);
      if (done.grade) this.reveal.emit(done.id);
    } catch (err) {
      this.error.set(err instanceof InsufficientDustError ? 'No tienes polvo suficiente.' : err instanceof Error ? err.message : 'No se ha podido acelerar.');
    } finally {
      this.busy.set(false);
    }
  }
}
