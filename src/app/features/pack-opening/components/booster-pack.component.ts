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
 * Sobre cerrado. Se abre deslizando el dedo por la tira superior
 * (o con un toque, que lo rasga automáticamente).
 */
@Component({
  selector: 'app-booster-pack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booster-pack.component.html',
  styleUrl: './booster-pack.component.scss',
  host: {
    '[class.is-torn]': 'torn()',
    '[style.--tear]': 'progress()',
    '[style.--pack-accent]': 'accent()',
  },
})
export class BoosterPackComponent {
  readonly logoUrl = input.required<string>();
  readonly name = input.required<string>();
  readonly accent = input('#ff8a5b');

  /** Se emite al empezar a interactuar (gesto del usuario: sirve para pedir permisos). */
  readonly interacted = output<void>();
  /** Se emite cuando termina la animación de apertura. */
  readonly opened = output<void>();

  protected readonly progress = signal(0);
  protected readonly torn = signal(false);
  private readonly packEl = viewChild.required<ElementRef<HTMLElement>>('pack');

  private startX: number | null = null;
  private moved = false;

  protected onPointerDown(e: PointerEvent): void {
    if (this.torn()) return;
    this.startX = e.clientX;
    this.moved = false;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected onPointerMove(e: PointerEvent): void {
    if (this.startX === null || this.torn()) return;
    const width = this.packEl().nativeElement.getBoundingClientRect().width;
    const p = Math.max(0, Math.min(1, (e.clientX - this.startX) / (width * 0.75)));
    if (Math.abs(e.clientX - this.startX) > 6) this.moved = true;
    this.progress.set(Math.max(this.progress(), p));
    if (p >= 1) this.complete();
  }

  protected onPointerUp(): void {
    if (this.startX === null || this.torn()) return;
    this.startX = null;
    this.interacted.emit();
    if (!this.moved || this.progress() > 0.55) this.autoTear();
  }

  /** Para teclado / lectores de pantalla. */
  protected onActivate(): void {
    if (this.torn()) return;
    this.interacted.emit();
    this.autoTear();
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
    this.torn.set(true);
    navigator.vibrate?.(25);
    setTimeout(() => this.opened.emit(), 650);
  }
}
