import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/**
 * Sobre cerrado.
 * - Deslizar por la tira superior (en cualquier sentido) lo rasga.
 * - Un toque le da la vuelta para ver el dorso; otro toque lo devuelve.
 * - Con teclado: Enter/Espacio lo rasga, "Dar la vuelta" lo gira.
 */
@Component({
  selector: 'app-booster-pack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booster-pack.component.html',
  styleUrl: './booster-pack.component.scss',
  host: {
    '[class.is-torn]': 'torn()',
    '[class.is-flipped]': 'flipped()',
    '[class.from-right]': "direction() === 'left'",
    '[style.--tear]': 'progress()',
    '[style.--pack-accent]': 'accent()',
  },
})
export class BoosterPackComponent {
  readonly logoUrl = input.required<string>();
  readonly name = input.required<string>();
  readonly series = input<string>('');
  readonly cardCount = input<number>(10);
  readonly accent = input('#ff8a5b');

  /** Se emite al empezar a rasgar (gesto del usuario: sirve para pedir permisos). */
  readonly interacted = output<void>();
  /** Se emite cuando termina la animación de apertura. */
  readonly opened = output<void>();

  protected readonly progress = signal(0);
  protected readonly torn = signal(false);
  protected readonly flipped = signal(false);
  /** Sentido del rasgado: hacia la derecha o hacia la izquierda. */
  protected readonly direction = signal<'right' | 'left' | null>(null);
  private readonly packEl = viewChild.required<ElementRef<HTMLElement>>('pack');

  private startX: number | null = null;
  private moved = false;
  private notified = false;

  protected onPointerDown(e: PointerEvent): void {
    if (this.torn()) return;
    this.startX = e.clientX;
    this.moved = false;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected onPointerMove(e: PointerEvent): void {
    if (this.startX === null || this.torn()) return;
    const dx = e.clientX - this.startX;
    if (Math.abs(dx) > 6) this.moved = true;
    // Con el sobre girado no se rasga: el gesto solo sirve para darle la vuelta.
    if (this.flipped() || !this.moved) return;
    if (!this.direction()) this.direction.set(dx > 0 ? 'right' : 'left');
    const sign = this.direction() === 'right' ? 1 : -1;
    const width = this.packEl().nativeElement.getBoundingClientRect().width;
    const p = Math.max(0, Math.min(1, (dx * sign) / (width * 0.75)));
    if (p > 0) this.notify();
    this.progress.set(Math.max(this.progress(), p));
    if (p >= 1) this.complete();
  }

  protected onPointerUp(): void {
    if (this.startX === null || this.torn()) return;
    this.startX = null;
    if (!this.moved || this.flipped()) {
      this.toggleFlip();
      return;
    }
    if (this.progress() > 0.55) this.autoTear();
  }

  protected toggleFlip(): void {
    if (this.torn() || this.progress() > 0) return;
    this.flipped.update((f) => !f);
  }

  /** Para teclado / lectores de pantalla. */
  protected onActivate(): void {
    if (this.torn()) return;
    this.flipped.set(false);
    this.direction.set('right');
    this.notify();
    this.autoTear();
  }

  private notify(): void {
    if (this.notified) return;
    this.notified = true;
    this.interacted.emit();
  }

  private autoTear(): void {
    const from = this.progress();
    const start = performance.now();
    const duration = 380 * (1 - from) + 60;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      this.progress.set(from + (1 - from) * t);
      if (t < 1) requestAnimationFrame(step);
      else this.complete();
    };
    requestAnimationFrame(step);
  }

  private complete(): void {
    if (this.torn()) return;
    this.notify();
    this.torn.set(true);
    navigator.vibrate?.(25);
    setTimeout(() => this.opened.emit(), 650);
  }
}
