import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { backVariant, CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { CHARGE_MS, isBigHit, RevealItem, startsFaceDown } from './reveal-item';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';
import { FeedbackService } from '../../../shared/services/feedback.service';

type Phase = 'idle' | 'charging' | 'burst';

/**
 * Pila de cartas que se revelan una a una.
 * - Toque o swipe lateral: pasa a la siguiente.
 * - Las cartas raras salen boca abajo: el primer toque "carga" (más tiempo y
 *   más intensidad cuanto más rara) y les da la vuelta con un destello.
 */
@Component({
  selector: 'app-reveal-stack',
  imports: [HoloCardComponent, CardBackComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reveal-stack.component.html',
  styleUrl: './reveal-stack.component.scss',
  host: {
    '[class.flash]': 'flash()',
  },
})
export class RevealStackComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly feedback = inject(FeedbackService);

  readonly items = input.required<RevealItem[]>();
  /** Juego del sobre: elige el dorso de las cartas boca abajo. */
  readonly gameId = input<string>();
  readonly finished = output<void>();

  protected readonly index = signal(0);
  protected readonly faceUp = signal<ReadonlySet<number>>(new Set());
  protected readonly phase = signal<Phase>('idle');
  protected readonly flash = signal(false);
  protected readonly leaving = signal<{ index: number; dir: 'left' | 'right' | 'up' } | null>(null);

  protected readonly current = computed(() => this.items()[this.index()]);

  /** Tier que tiñe el fondo: solo mientras carga o estalla una carta buena (ultra o mejor). */
  protected readonly tintTier = computed(() => {
    const item = this.current();
    if (!item || this.phase() === 'idle' || !isBigHit(item.pulled.tier)) return null;
    return item.pulled.tier;
  });

  /** Partículas del estallido: posiciones pseudoaleatorias fijas (deterministas). */
  protected readonly particles = Array.from({ length: 22 }, (_, i) => {
    const r = (n: number) => ((Math.sin((i + 1) * n) * 10000) % 1 + 1) % 1;
    return { i, a: Math.round(r(12.9898) * 360), d: Math.round(55 + r(78.233) * 75), s: Math.round(3 + r(39.346) * 6), t: Math.round(r(11.135) * 180) };
  });
  protected readonly currentFaceUp = computed(() => this.isFaceUp(this.index()));

  private drag: { x: number; y: number; dx: number; el: HTMLElement } | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearTimeout));
  }

  protected backVariant(card: { supertype: string }): string | null {
    return backVariant(card);
  }

  protected isFaceUp(i: number): boolean {
    const item = this.items()[i];
    return !!item && (!startsFaceDown(item) || this.faceUp().has(i));
  }

  /** Cartas visibles: la que sale volando, la actual y dos por debajo. */
  protected visible(i: number): boolean {
    const idx = this.index();
    return i >= idx - 1 && i <= idx + 2;
  }

  protected onPointerDown(e: PointerEvent, i: number): void {
    if (i !== this.index() || this.phase() !== 'idle') return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    this.drag = { x: e.clientX, y: e.clientY, dx: 0, el };
  }

  protected onPointerMove(e: PointerEvent): void {
    if (!this.drag || !this.currentFaceUp()) return;
    const dx = e.clientX - this.drag.x;
    this.drag.dx = dx;
    this.drag.el.style.transition = 'none';
    this.drag.el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
  }

  protected onPointerUp(): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    drag.el.style.transition = '';
    drag.el.style.transform = '';
    if (Math.abs(drag.dx) > 70) {
      this.next(drag.dx > 0 ? 'right' : 'left');
    } else if (Math.abs(drag.dx) < 10) {
      this.tap();
    }
  }

  protected tap(): void {
    if (this.phase() !== 'idle') return;
    if (this.currentFaceUp()) this.next('up');
    else this.reveal();
  }

  private reveal(): void {
    const i = this.index();
    const item = this.items()[i];
    const tier = item.pulled.tier;
    this.phase.set('charging');
    this.feedback.charge(tier, CHARGE_MS[tier]);
    this.later(() => {
      this.faceUp.update((s) => new Set(s).add(i));
      this.feedback.reveal(tier);
      if (isBigHit(tier) || tier === 'holo') {
        this.phase.set('burst');
        if (tier === 'special' || tier === 'hyper') {
          this.flash.set(true);
          this.later(() => this.flash.set(false), 500);
        }
        this.later(() => this.phase.set('idle'), 700);
      } else {
        this.phase.set('idle');
      }
    }, CHARGE_MS[tier]);
  }

  /** Salta al resumen (las cartas ya están guardadas). */
  protected skip(): void {
    this.timers.forEach(clearTimeout);
    this.finished.emit();
  }

  private next(dir: 'left' | 'right' | 'up'): void {
    const i = this.index();
    this.feedback.tick();
    this.leaving.set({ index: i, dir });
    if (i + 1 >= this.items().length) {
      this.later(() => this.finished.emit(), 280);
    }
    this.index.set(i + 1);
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(setTimeout(fn, ms));
  }

  protected leavingDir(i: number): string | null {
    const l = this.leaving();
    return l && l.index === i ? l.dir : null;
  }
}
