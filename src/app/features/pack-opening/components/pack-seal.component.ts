import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, inject, input, output, signal } from '@angular/core';

import { FeedbackService } from '../../../shared/services/feedback.service';

/** Cuánto hay que mantener pulsado el sello (ms). */
export const SEAL_HOLD_MS = 1200;

/**
 * Sello de lacre de los sobres premium (fase 8, `AperturaSellado.dc.html`). Va encima del sobre: se mantiene pulsado
 * ~1,2 s (o Espacio/Intro), el sello tiembla cada vez más rápido y se agrieta; si se suelta antes, se recompone. Al
 * romperse, el sobre se parte en dos mitades y sale una onda dorada. Con "reducir movimiento" basta un toque.
 */
@Component({
  selector: 'app-pack-seal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-holding]': 'hold() > 0 && !broken()',
    '[class.is-broken]': 'broken()',
    '[style.--hold]': 'hold()',
    '[style.--pack-color]': 'color()',
  },
  template: `
    @if (broken()) {
      <!-- El sobre se parte en dos mitades y sale una onda dorada. -->
      <span class="half half--l" [style.background-image]="artUrl() ? 'url(' + artUrl() + ')' : null"></span>
      <span class="half half--r" [style.background-image]="artUrl() ? 'url(' + artUrl() + ')' : null"></span>
      <span class="wave" aria-hidden="true"></span>
    } @else {
      <button
        type="button"
        class="seal"
        aria-label="Sello del sobre premium. Mantén pulsado para romperlo (o pulsa Espacio)."
        (pointerdown)="start($event)"
        (pointerup)="stop()"
        (pointercancel)="stop()"
        (pointerleave)="stop()"
        (keydown.space)="$event.preventDefault()"
        (keydown.enter)="$event.preventDefault()"
      >
        <svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle class="ring__track" cx="50" cy="50" r="46" />
          <circle class="ring__fill" cx="50" cy="50" r="46" pathLength="100" />
        </svg>
        <span class="wax" aria-hidden="true">
          <svg class="cracks" viewBox="0 0 100 100">
            <path d="M50 50 L38 30 L42 18" />
            <path d="M50 50 L66 40 L80 44" />
            <path d="M50 50 L56 70 L50 84" />
            <path d="M50 50 L30 58 L18 54" />
          </svg>
          <span class="wax__mark">TB</span>
        </span>
      </button>
    }
  `,
  styleUrl: './pack-seal.component.scss',
})
export class PackSealComponent {
  private readonly feedback = inject(FeedbackService);
  readonly artUrl = input<string | null>(null);
  readonly color = input('#f2c14e');
  /** Primer gesto (para guardar el sobre al empezar, como al rasgar). */
  readonly started = output<void>();
  /** El sello se ha roto: el sobre se abre. */
  readonly opened = output<void>();

  protected readonly hold = signal(0);
  protected readonly broken = signal(false);
  private raf = 0;
  private holding = false;
  private last = 0;
  private notified = false;
  private readonly reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.raf));
  }

  protected start(e?: PointerEvent): void {
    if (this.broken()) return;
    if (e) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (!this.notified) {
      this.notified = true;
      this.started.emit();
    }
    if (this.reduce) return this.break();
    this.holding = true;
    this.loop();
  }

  protected stop(): void {
    this.holding = false;
    this.loop();
  }

  /** Sube mientras se mantiene; si se suelta, se recompone (baja más despacio). */
  private loop(): void {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const step = (now: number) => {
      const dt = now - this.last;
      this.last = now;
      const h = this.hold() + (this.holding ? dt / SEAL_HOLD_MS : -dt / (SEAL_HOLD_MS * 0.6));
      if (h >= 1) return this.break();
      this.hold.set(Math.max(0, h));
      if (this.holding || h > 0) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private break(): void {
    cancelAnimationFrame(this.raf);
    this.holding = false;
    this.hold.set(1);
    this.broken.set(true);
    this.feedback.tear();
    setTimeout(() => this.opened.emit(), this.reduce ? 200 : 750);
  }

  /** Teclado (sin foco en otro control): mantener Espacio o Intro. */
  @HostListener('document:keydown', ['$event'])
  protected onKeyDown(e: KeyboardEvent): void {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || this.broken()) return;
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT|A)$/.test(t.tagName)) return;
    if (t?.tagName === 'BUTTON' && !t.classList.contains('seal')) return;
    e.preventDefault();
    this.start();
  }

  @HostListener('document:keyup', ['$event'])
  protected onKeyUp(e: KeyboardEvent): void {
    if (e.key === ' ' || e.key === 'Enter') this.stop();
  }
}
