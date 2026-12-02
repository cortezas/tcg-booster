import { DestroyRef, Directive, ElementRef, NgZone, afterNextRender, booleanAttribute, inject, input } from '@angular/core';

import { TiltService } from '../services/tilt.service';

/**
 * Inclinación de la carta en el escenario de la ficha (rediseño fase 12): sigue al puntero (rotateX ±9°, rotateY ±12°,
 * 140 ms lineal) o al giroscopio si ya hay permiso (`TiltService`, β/γ ±20°). Escribe `--px`/`--py` (0–100 %) para el
 * brillo y el holo. En reposo, clase `is-idle` → balanceo lento (`sway`, en el CSS de quien la usa).
 * Con «reducir movimiento» no hace nada. Todo fuera de Angular (sin change detection).
 */
@Directive({
  selector: '[appStageTilt]',
  host: { class: 'stage-tilt is-idle' },
})
export class StageTiltDirective {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly tilt = inject(TiltService);

  /** Desactivarla (p. ej. mientras se gira la carta o se funde). */
  readonly appStageTiltOff = input(false, { transform: booleanAttribute });

  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  private reduced = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      if (this.reduced) {
        this.el.classList.remove('is-idle');
        return;
      }
      const target = this.el.parentElement ?? this.el;
      const move = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return; // en el móvil, deslizar cambia de carta
        const r = target.getBoundingClientRect();
        this.apply((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      };
      const leave = () => this.rest();
      this.zone.runOutsideAngular(() => {
        target.addEventListener('pointermove', move);
        target.addEventListener('pointerleave', leave);
      });
      // Giroscopio: x/y de -1 a 1 sobre ±25°; lo llevamos a ±20° como en el diseño.
      const unsubscribe = this.tilt.subscribe((t) => this.apply(0.5 + t.x * 0.62, 0.5 + t.y * 0.62));
      destroyRef.onDestroy(() => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerleave', leave);
        unsubscribe();
        clearTimeout(this.idleTimer);
      });
    });
  }

  private apply(px: number, py: number): void {
    if (this.appStageTiltOff()) return this.rest();
    const x = Math.max(0, Math.min(1, px));
    const y = Math.max(0, Math.min(1, py));
    const s = this.el.style;
    this.el.classList.remove('is-idle');
    s.transform = `rotateX(${((0.5 - y) * 18).toFixed(1)}deg) rotateY(${((x - 0.5) * 24).toFixed(1)}deg)`;
    s.setProperty('--px', `${(x * 100).toFixed(0)}%`);
    s.setProperty('--py', `${(y * 100).toFixed(0)}%`);
    s.setProperty('--glare', '1');
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.rest(), 2500);
  }

  private rest(): void {
    const s = this.el.style;
    s.transform = '';
    s.setProperty('--glare', '0');
    if (!this.reduced) this.el.classList.add('is-idle');
  }
}
