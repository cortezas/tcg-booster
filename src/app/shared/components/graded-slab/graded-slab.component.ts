import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  viewChild,
} from '@angular/core';

import { GRADE_WORDS, SlabLabel, clampGrade, formatCert, gradeLook } from '../../../core/grading/grading';
import { RarityTier } from '../../../core/models';
import { TiltService } from '../../services/tilt.service';
import { CardBackComponent } from '../card-back/card-back.component';
import { HoloCardComponent, HoloCardData } from '../holo-card/holo-card.component';

/** Lleva un ángulo a (-90, 90]: la cara que se ve, para el reflejo. */
function fold(a: number): number {
  let x = (((a % 360) + 540) % 360) - 180;
  if (x > 90) x -= 180;
  if (x < -90) x += 180;
  return x;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Funda tasada («Bóveda · Tasación»): una carta sellada en metacrilato con su etiqueta y nota, en CSS 3D.
 *
 * Capas, de atrás adelante (todas dentro de `.slab` con `preserve-3d`; D = grosor, 7,5 % del ancho): trasera con
 * reflejo, sello grabado y marca; dorso de la etiqueta con holograma; dorso y cara de la carta (`app-holo-card`
 * con `driven`: su brillo lo mueve la funda); soporte interior y pozo de la etiqueta; etiqueta; cristal delantero
 * con franja de reflejo, bisel en anillo y costura; canto (4 planos girados 90° + 8 láminas escalonadas en Z para
 * las esquinas). La sombra va fuera del 3D (un `filter` dentro de `preserve-3d` lo aplanaría).
 *
 * Un bucle `requestAnimationFrame` fuera de Angular escribe en el elemento raíz --srx/--sry (giro), --gp/--gq
 * (franja de reflejo), --la (ángulo del bisel) y --hx/--hy (holo de la carta), sin detección de cambios: arrastre en
 * los dos ejes con inercia, vuelta a la cara más cercana, balanceo en reposo y giroscopio. Con `still` no hay bucle.
 * Diseño: Claude Design, tableros «Funda tasada» y «Cómo está construida».
 */
@Component({
  selector: 'app-graded-slab',
  imports: [HoloCardComponent, CardBackComponent],
  templateUrl: './graded-slab.component.html',
  styleUrl: './graded-slab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-still]': 'still()',
    '[attr.data-tier]': 'tier()',
  },
})
export class GradedSlabComponent {
  private readonly zone = inject(NgZone);
  private readonly tilt = inject(TiltService);

  readonly card = input.required<HoloCardData>();
  readonly tier = input<RarityTier>('common');
  readonly gameId = input<string>();
  readonly grade = input(10, { transform: numberAttribute });
  readonly label = input.required<SlabLabel>();
  /** Ancho de la funda en px (el alto sale de la proporción 3,1 × 5,4). */
  readonly width = input(280, { transform: numberAttribute });
  /** Precinto «Sellado» sobre la nota (revelación); al quitarlo se despega. */
  readonly sealed = input(false, { transform: booleanAttribute });
  /** Sin bucle ni arrastre: queda en `startRx`/`startRy` (rejillas grandes, tableros). */
  readonly still = input(false, { transform: booleanAttribute });
  /** Vista despiezada: 0 = montada, 1 = cada capa separada en Z, con su nombre. */
  readonly exploded = input(0, { transform: numberAttribute });
  /** Botón «Girar» debajo. */
  readonly flipButton = input(true, { transform: booleanAttribute });
  readonly startRx = input(0, { transform: numberAttribute });
  readonly startRy = input(0, { transform: numberAttribute });

  private readonly root = viewChild<ElementRef<HTMLElement>>('root');
  private readonly holo = viewChild(HoloCardComponent, { read: ElementRef });

  protected readonly g = computed(() => clampGrade(this.grade()));
  protected readonly word = computed(() => GRADE_WORDS[this.g()]);
  protected readonly look = computed(() => gradeLook(this.g()));
  protected readonly cert = computed(() => formatCert(this.label().cert));
  protected readonly line1 = computed(() => {
    const l = this.label();
    return [l.year, l.game].filter(Boolean).join(' · ');
  });
  protected readonly ariaLabel = computed(() => {
    const l = this.label();
    return `Funda tasada: ${l.name}, ${l.expansion} ${l.number}. Nota ${this.sealed() ? 'tapada' : `${this.g()}, ${this.word()}`}. Certificado ${this.cert()}.`;
  });
  protected readonly e = computed(() => Math.max(0, Math.min(1, this.exploded())));

  /** Medidas en px (como el tablero: todo sale del ancho). */
  protected readonly geo = computed(() => {
    const W = Math.round(Math.max(60, Math.min(520, this.width())));
    const H = Math.round((W * 5.4) / 3.1);
    const D = Math.max(6, Math.round(W * 0.075));
    const R = Math.round(W * 0.055);
    const cw = Math.round(W * 0.8);
    const ch = Math.round((cw * 88) / 63);
    const cl = Math.round((W - cw) / 2);
    const ct = Math.round(H - H * 0.045 - ch);
    const lx = Math.round(W * 0.07);
    const lt = Math.round(H * 0.045);
    const lw = W - 2 * lx;
    const lh = Math.round(H * 0.195);
    const m = Math.round(W * 0.028);
    const wm = Math.round(W * 0.018);
    const e = this.e();
    const bh = this.flipButton() && !this.still() ? 60 : 0;
    return {
      W, H, D, R, bh,
      rootW: Math.round(W * (1.36 + e * 0.95)),
      rootH: Math.round(H * (1.1 + e * 0.3)) + bh,
      card: { l: cl, t: ct, w: cw, h: ch },
      label: { l: lx, t: lt, w: lw, h: lh },
      holder: { l: cl - m, t: ct - m, w: cw + 2 * m, h: ch + 2 * m },
      well: { l: lx - wm, t: lt - wm, w: lw + 2 * wm, h: lh + 2 * wm },
      ridge: Math.round((lt + lh + ct - m) / 2),
      engrave: Math.round(ct + ch / 2 - W * 0.22),
      brand: Math.round(H * 0.012),
      edgeV: { l: Math.round((W - D) / 2), h: H - 2 * R, off: Math.round(W / 2) },
      edgeH: { t: Math.round((H - D) / 2), w: W - 2 * R, off: Math.round(H / 2) },
      slices: Array.from({ length: 8 }, (_, i) => Math.round((-D / 2 + (D * i) / 7) * 10) / 10),
    };
  });

  /** Nombres de las capas en la vista despiezada. */
  protected readonly tags = computed(() => {
    const { W, H, card, label } = this.geo();
    return [
      { t: '1 · Trasera', l: W - 30, top: H - 40, z: 'calc(var(--D) * -.5 - var(--e) * 90px)' },
      { t: '2 · Dorso etiqueta', l: W - 10, top: label.t + 10, z: 'calc(var(--D) * .12 - .6px + var(--e) * 60px)' },
      { t: '3-4 · Carta', l: W - 20, top: card.t + card.h / 2, z: '1px' },
      { t: '5 · Soporte', l: -60, top: card.t + 40, z: 'calc(1.2px + var(--e) * 30px)' },
      { t: '6 · Etiqueta', l: -70, top: label.t + 8, z: 'calc(var(--D) * .12 + var(--e) * 60px)' },
      { t: '7 · Cristal', l: -50, top: H - 70, z: 'calc(var(--D) * .5 + var(--e) * 100px)' },
    ];
  });

  // Estado del giro (fuera de signals: lo mueve el bucle).
  private rx = 0;
  private ry = 0;
  private vx = 0;
  private vy = 0;
  private gx = 0;
  private gy = 0;
  private amp = 1;
  private last = 0;
  private raf = 0;
  private target: number | null = null;
  private drag: { x: number; y: number; rx: number; ry: number; inv: number } | null = null;
  private calm = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Posición inicial (y la de las fundas quietas) en cuanto cambian las entradas.
    effect(() => {
      this.rx = this.startRx();
      this.ry = this.startRy();
      if (this.still()) this.paint(this.rx, this.ry);
    });
    afterNextRender(() => {
      this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.paint(this.rx, this.ry);
      const unsubscribe = this.tilt.subscribe((t) => {
        this.gx = t.x * 30;
        this.gy = t.y * 30;
      });
      this.zone.runOutsideAngular(() => {
        const step = (t: number) => {
          this.raf = requestAnimationFrame(step);
          if (this.still() || document.hidden) return;
          this.tick(t);
        };
        this.raf = requestAnimationFrame(step);
      });
      destroyRef.onDestroy(() => {
        unsubscribe();
        cancelAnimationFrame(this.raf);
      });
    });
  }

  /** Media vuelta (botón «Girar», tecla Intro). */
  flip(): void {
    this.drag = null;
    this.vy = 0;
    this.target = Math.round(this.ry / 180) * 180 + 180;
  }

  private tick(t: number): void {
    const dt = this.last ? Math.min(3, (t - this.last) / 16.67) : 1;
    this.last = t;
    if (!this.drag) {
      const tRy = this.target ?? Math.round(this.ry / 180) * 180;
      // En vertical siempre vuelve derecha (una funda alta boca abajo queda rara); la trasera, girando de lado.
      const tRx = Math.round(this.rx / 360) * 360;
      // Tras soltar con fuerza, gira libre un momento; luego vuelve a la cara más cercana.
      const free = this.target == null && (Math.abs(this.vx) > 0.7 || Math.abs(this.vy) > 0.7);
      this.vx *= 0.95 ** dt;
      this.vy *= 0.95 ** dt;
      if (!free) {
        this.vx += (tRy - this.ry) * 0.04 * dt;
        this.vy += (tRx - this.rx) * 0.04 * dt;
        this.vx *= 0.84 ** dt;
        this.vy *= 0.84 ** dt;
      }
      this.ry += this.vx * dt;
      this.rx += this.vy * dt;
      if (this.target != null && Math.abs(tRy - this.ry) < 0.4 && Math.abs(this.vx) < 0.08) {
        this.ry = tRy;
        this.vx = 0;
        this.target = null;
      }
      this.amp = Math.min(1, this.amp + 0.01 * dt);
    } else {
      this.amp = 0;
    }
    const s = this.calm ? 0 : this.amp;
    const sec = t / 1000;
    const g = this.drag ? 0 : 1;
    this.paint(
      this.rx + Math.sin(sec * 0.9) * 2.2 * s - this.gy * 0.3 * g,
      this.ry + Math.sin(sec * 0.55) * 7 * s + this.gx * 0.45 * g,
    );
  }

  /** Escribe el giro y las luces en el estilo (sin volver a pintar el componente). */
  private paint(rx: number, ry: number): void {
    const el = this.root()?.nativeElement;
    if (!el) return;
    const lb = fold(ry);
    const lx = fold(rx);
    const gx = this.drag ? 0 : this.gx;
    const gy = this.drag ? 0 : this.gy;
    const hx = 50 + lb * 1.2 + gx * 1.2;
    const hy = 50 - lx * 1.4 + gy;
    const st = el.style;
    st.setProperty('--srx', `${round2(rx)}deg`);
    st.setProperty('--sry', `${round2(ry)}deg`);
    st.setProperty('--gp', `${round2(50 - lb * 1.35 - gx * 1.6)}%`);
    st.setProperty('--gq', `${round2(40 + lx * 1.3 + gy * 1.2)}%`);
    st.setProperty('--la', `${round2(135 + lb * 1.6 - lx * 0.8)}deg`);
    st.setProperty('--hx', `${round2(hx)}%`);
    st.setProperty('--hy', `${round2(hy)}%`);
    // El holo de la carta (sus variables viven en su propio elemento).
    const holo = this.holo()?.nativeElement as HTMLElement | undefined;
    if (holo) {
      const cx = Math.max(0, Math.min(1, hx / 100));
      const cy = Math.max(0, Math.min(1, hy / 100));
      holo.style.setProperty('--px', `${round2(cx * 100)}%`);
      holo.style.setProperty('--py', `${round2(cy * 100)}%`);
      holo.style.setProperty('--bgx', `${round2(37 + cx * 26)}%`);
      holo.style.setProperty('--bgy', `${round2(33 + cy * 34)}%`);
      holo.style.setProperty('--from-center', `${round2(Math.min(1, Math.hypot(cx - 0.5, cy - 0.5) * 2))}`);
      holo.style.setProperty('--strength', `${round2(0.45 + Math.min(0.55, (Math.abs(lb) + Math.abs(lx)) / 40))}`);
    }
  }

  protected onDown(e: PointerEvent): void {
    if (this.still()) return;
    if ((e.target as HTMLElement).closest('button')) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    // En iOS el permiso del giroscopio solo se puede pedir desde un gesto.
    if (!this.tilt.enabled()) void this.tilt.enable();
    this.target = null;
    this.vx = 0;
    this.vy = 0;
    this.drag = { x: e.clientX, y: e.clientY, rx: this.rx, ry: this.ry, inv: Math.cos((this.rx * Math.PI) / 180) < 0 ? -1 : 1 };
  }

  protected onMove(e: PointerEvent): void {
    if (!this.drag) return;
    const nry = this.drag.ry + (e.clientX - this.drag.x) * 0.5 * this.drag.inv;
    const nrx = this.drag.rx - (e.clientY - this.drag.y) * 0.5;
    this.vx = (nry - this.ry) * 0.9;
    this.vy = (nrx - this.rx) * 0.9;
    this.ry = nry;
    this.rx = nrx;
  }

  protected onUp(): void {
    this.drag = null;
  }

  /** Teclado: flechas para girar, Intro o espacio para dar la vuelta. */
  protected onKey(e: KeyboardEvent): void {
    if (this.still()) return;
    const step = 20;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -step],
      ArrowRight: [0, step],
      ArrowUp: [step, 0],
      ArrowDown: [-step, 0],
    };
    const mv = moves[e.key];
    if (mv) {
      e.preventDefault();
      this.target = null;
      this.vy += mv[0] * 0.12;
      this.vx += mv[1] * 0.12;
    } else if (e.key === 'Enter' || e.key === ' ') {
      if ((e.target as HTMLElement).closest('button')) return;
      e.preventDefault();
      this.flip();
    }
  }
}
