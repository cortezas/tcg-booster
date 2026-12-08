import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';

import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { GameCardComponent } from '../../../shared/components/game-card/game-card.component';
import { RarityFxComponent } from './rarity-fx.component';
import { FX_CHARGE_ANIM, FX_ENTRY, FX_REVEAL_MS, FX_TRAIL_MS, FxPhase, omenHint } from './rarity-fx';
import { backVariant, CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { RarityTier } from '../../../core/models';
import { LEGO_CLOSED_BAG } from '../../../core/pack/pack-art';
import { CHARGE_MS, isBigHit, JACKPOT_FX, RevealItem, startsFaceDown } from './reveal-item';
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
  imports: [RarityFxComponent, HoloCardComponent, GameCardComponent, CardBackComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reveal-stack.component.html',
  styleUrl: './reveal-stack.component.scss',
  host: {
    '[class.flash]': 'flash()',
    '[class.is-holding]': 'holding()',
    '(document:keydown)': 'onKey($event)',
  },
})
export class RevealStackComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly feedback = inject(FeedbackService);

  readonly items = input.required<RevealItem[]>();
  /** Juego del sobre: elige el dorso de las cartas boca abajo. */
  readonly gameId = input<string>();
  /** Bolsa de LEGO boca abajo: la genérica («Sorpresa»), para no destripar qué set es. */
  protected readonly closedBag = LEGO_CLOSED_BAG;
  readonly finished = output<void>();
  /** Carta por la que va y si ya está boca arriba (la usa la apertura de escritorio: anterior, ficha y tira). */
  readonly position = output<{ index: number; faceUp: boolean }>();

  protected readonly index = signal(0);
  protected readonly faceUp = signal<ReadonlySet<number>>(new Set());
  protected readonly phase = signal<Phase>('idle');
  protected readonly flash = signal(false);
  protected readonly leaving = signal<{ index: number; dir: 'left' | 'right' | 'up' } | null>(null);
  /** Rótulo grande al revelar una carta buena (ultra o mejor). */
  protected readonly banner = signal<{ tier: RarityTier; text: string; key: number } | null>(null);
  /** Temblor de la pila al revelar una especial o mejor. */
  protected readonly shake = signal(false);
  private readonly rarityLabel = new RarityLabelPipe();

  protected readonly current = computed(() => this.items()[this.index()]);

  // ── Firmas por rareza (fase 7): preaviso, carga, revelado y estela con `app-rarity-fx` ──
  /** Carta recién revelada (o que acaba de quedar arriba boca arriba): capa de revelado y entrada de la cara. */
  protected readonly revealFx = signal<{ index: number; key: number } | null>(null);
  /** Estela de la carta que se va. */
  protected readonly trailFx = signal<{ tier: RarityTier; dir: 'left' | 'right' | 'up'; key: number } | null>(null);
  private readonly reduceMotion =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Fase de efecto de la carta i (solo la actual): preaviso boca abajo, carga, o revelado. */
  protected fxPhase(i: number): FxPhase | null {
    if (i !== this.index()) return null;
    const item = this.items()[i];
    if (!item) return null;
    if (!this.isFaceUp(i)) return this.phase() === 'charging' ? 'charge' : startsFaceDown(item) ? 'omen' : null;
    return this.revealFx()?.index === i ? 'reveal' : null;
  }
  /** Clave para recrear las capas al cambiar de fase (las animaciones de una sola vez vuelven a empezar). */
  protected fxKey(i: number): string {
    return `${i}-${this.fxPhase(i)}-${this.revealFx()?.key ?? 0}`;
  }
  /** Entrada de la cara al revelarse (pop, giro, golpe, se pinta, sube, corona). El giro ya lo hace el flipper. */
  protected entryOf(i: number): string | null {
    if (this.revealFx()?.index !== i) return null;
    const entry = FX_ENTRY[this.items()[i].pulled.tier];
    return entry === 'flip' ? null : entry;
  }
  /** Animación de la carta mientras carga (pulso, latido, temblor). */
  protected chargeOf(i: number): string | null {
    if (i !== this.index() || this.phase() !== 'charging') return null;
    return FX_CHARGE_ANIM[this.items()[i].pulled.tier];
  }
  /** Texto escalonado bajo la pila cuando la de debajo es buena; nunca dice la rareza. */
  protected readonly nextHint = computed(() => {
    const next = this.items()[this.index() + 1];
    return next && this.nextIsHit() ? omenHint(next.pulled.tier) : null;
  });

  private markRevealed(i: number): void {
    const key = Date.now() + i;
    this.revealFx.set({ index: i, key });
    const tier = this.items()[i]?.pulled.tier ?? 'common';
    this.later(() => this.revealFx()?.key === key && this.revealFx.set(null), FX_REVEAL_MS[tier]);
  }

  private markTrail(i: number, dir: 'left' | 'right' | 'up'): void {
    const item = this.items()[i];
    if (!item || this.reduceMotion) return;
    const key = Date.now() + i;
    this.trailFx.set({ tier: item.pulled.tier, dir, key });
    this.later(() => this.trailFx()?.key === key && this.trailFx.set(null), FX_TRAIL_MS);
  }

  /** Lluvia del jackpot: oro y perla en la hiper, nácar, azul y rosa en la especial (nada de colores al azar). */
  protected confettiColor(tier: RarityTier, i: number): string {
    if (tier === 'hyper') return i % 4 ? 'var(--tier-hyper)' : 'var(--accent)';
    return `var(--tier-special-aurora-${(i % 3) + 1})`;
  }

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
  /** Vinilos: suena la canción estrella del disco que queda delante boca arriba (las comunes ya salen así). */
  private readonly songFx = effect(() => {
    const item = this.items()[this.index()];
    const up = this.currentFaceUp();
    untracked(() => (up && item ? this.feedback.song(item.pulled.card.vinyl?.preview) : this.feedback.stopSong()));
  });
  /** La carta de arriba es apaisada y ya está boca arriba: se apartan las de debajo (asomaban por arriba y abajo). */
  /** Videojuego delante: la caja no tapa todo el hueco y asomaban las de debajo; se ocultan hasta que les toca. */
  protected readonly boxUp = computed(() => !!this.current()?.pulled.card.videogame);
  protected readonly wideUp = computed(() => !!this.current()?.pulled.card.landscape && this.currentFaceUp());

  /** ¿La carta de debajo es buena y aún está boca abajo? Su borde asoma brillando (anticipación). */
  protected readonly nextIsHit = computed(() => {
    const next = this.items()[this.index() + 1];
    return !!next && isBigHit(next.pulled.tier) && startsFaceDown(next);
  });

  protected isNextHit(i: number): boolean {
    return i === this.index() + 1 && this.nextIsHit();
  }

  private drag: {
    x: number;
    y: number;
    dx: number;
    dy: number;
    el: HTMLElement;
    /** Últimas posiciones para calcular la velocidad al soltar (lanzar la carta). */
    trail: { x: number; y: number; t: number }[];
  } | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    effect(() => {
      const pos = { index: this.index(), faceUp: this.currentFaceUp() };
      untracked(() => this.position.emit(pos));
    });
    // La que queda arriba ya boca arriba (comunes y poco comunes): su revelado empieza al llegar.
    effect(() => {
      const i = this.index();
      untracked(() => {
        const item = this.items()[i];
        if (item && !startsFaceDown(item)) this.markRevealed(i);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.timers.forEach(clearTimeout);
      this.stopHold();
    });
  }

  protected backVariant(card: { supertype: string }): string | null {
    return backVariant(card);
  }

  protected isFaceUp(i: number): boolean {
    const item = this.items()[i];
    return !!item && (!startsFaceDown(item) || this.faceUp().has(i));
  }

  /**
   * Tras "Saltar" no hay carta saliendo: la de justo antes no se pinta. Si se pintaba, quedaba ENCIMA de la actual
   * (más z-index) y tapaba la buena: se revelaba debajo y solo se veía un dorso.
   */
  private readonly skipped = signal(false);

  /** Cartas visibles: la que sale volando (si la hay), la actual y dos por debajo. */
  protected visible(i: number): boolean {
    const idx = this.index();
    if (i === idx - 1) return !this.skipped();
    return i >= idx && i <= idx + 2;
  }

  // ── Mantener pulsado: las cartas van pasando solas hasta soltar ──
  protected readonly holding = signal(false);
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  /** Espera antes de empezar a pasar solas y ritmo entre cartas. */
  private static readonly HOLD_DELAY = 380;
  private static readonly HOLD_STEP = 430;

  private startHoldTimer(): void {
    this.stopHold();
    this.holdTimer = setTimeout(() => {
      this.holding.set(true);
      this.holdStep();
    }, RevealStackComponent.HOLD_DELAY);
  }

  private holdStep(): void {
    if (!this.holding()) return;
    // Espera a que termine la carga/estallido de una carta buena antes de pasar a la siguiente.
    if (this.phase() === 'idle' && this.index() < this.items().length) this.tap();
    this.holdTimer = setTimeout(() => this.holdStep(), RevealStackComponent.HOLD_STEP);
  }

  private stopHold(): void {
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.holdTimer = null;
    this.holding.set(false);
  }

  /** Teclado (ordenador): Espacio, Intro o → pasan la carta (manteniendo la tecla, van seguidas); Esc salta. */
  protected onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (this.index() < this.items().length) this.tap();
    } else if (e.key === 'Escape') {
      this.skip();
    }
  }

  protected onPointerDown(e: PointerEvent, i: number): void {
    if (i !== this.index() || this.phase() !== 'idle') return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    this.drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, el, trail: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
    this.startHoldTimer();
  }

  protected onPointerMove(e: PointerEvent): void {
    if (!this.drag) return;
    // Manteniendo pulsado no se arrastra; si el dedo se mueve antes, es un arrastre normal.
    if (this.holding()) return;
    if (Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > 10) {
      if (this.holdTimer) clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (!this.currentFaceUp()) return;
    const dx = e.clientX - this.drag.x;
    const dy = e.clientY - this.drag.y;
    this.drag.dx = dx;
    this.drag.dy = dy;
    this.drag.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (this.drag.trail.length > 5) this.drag.trail.shift();
    // La carta sigue al dedo y se inclina en 3D hacia donde va.
    this.drag.el.style.transition = 'none';
    this.drag.el.style.transform =
      `translate(${dx}px, ${dy * 0.35}px) rotate(${dx / 16}deg) ` +
      `perspective(900px) rotateY(${Math.max(-25, Math.min(25, dx / 6))}deg)`;
  }

  protected onPointerUp(): void {
    const drag = this.drag;
    const wasHolding = this.holding();
    this.stopHold();
    if (!drag) return;
    this.drag = null;
    if (wasHolding) {
      drag.el.style.transition = '';
      drag.el.style.transform = '';
      return;
    }
    const first = drag.trail[0];
    const last = drag.trail[drag.trail.length - 1];
    const dt = Math.max(1, last.t - first.t);
    const vx = (last.x - first.x) / dt; // px/ms
    const vy = (last.y - first.y) / dt;
    const flung = Math.abs(vx) > 0.55 || Math.abs(vy) > 0.55;
    const far = Math.abs(drag.dx) > 70 || Math.abs(drag.dy) > 90;
    if (this.currentFaceUp() && (far || (flung && Math.hypot(drag.dx, drag.dy) > 20))) {
      this.fling(drag.el, drag.dx, drag.dy, vx, vy);
      return;
    }
    drag.el.style.transition = '';
    drag.el.style.transform = '';
    if (Math.hypot(drag.dx, drag.dy) < 10) this.tap();
  }

  /** Lanza la carta en la dirección y con la velocidad del gesto, y pasa a la siguiente. */
  private fling(el: HTMLElement, dx: number, dy: number, vx: number, vy: number): void {
    const speed = Math.max(1.2, Math.hypot(vx, vy));
    const bx = vx || dx;
    const by = vy || dy;
    const len = Math.hypot(bx, by) || 1;
    const ux = bx / len;
    const uy = by / len;
    const dist = 900;
    const ms = Math.round(Math.max(180, Math.min(420, dist / speed)));
    el.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.6, 0.4, 1), opacity ${ms}ms ease-in`;
    el.style.transform = `translate(${dx + ux * dist}px, ${dy + uy * dist}px) rotate(${ux * 45}deg)`;
    el.style.opacity = '0';
    const i = this.index();
    this.banner.set(null);
    this.feedback.tick();
    this.markTrail(i, Math.abs(ux) > Math.abs(uy) ? (ux < 0 ? 'left' : 'right') : 'up');
    // No se restauran los estilos: esa carta ya no vuelve a ser la actual y sale del DOM en el siguiente paso.
    if (i + 1 >= this.items().length) this.later(() => this.finished.emit(), Math.min(ms, 300));
    this.skipped.set(false);
    this.index.set(i + 1);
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
    // Reducir movimiento: sin carga animada (se revela al momento).
    const charge = this.reduceMotion ? 0 : CHARGE_MS[tier];
    this.phase.set('charging');
    this.feedback.charge(tier, charge);
    this.later(() => {
      this.faceUp.update((s) => new Set(s).add(i));
      this.markRevealed(i);
      this.feedback.reveal(tier);
      if (isBigHit(tier)) this.showBanner(tier, item.pulled.card.rarity, item.pulled.serial);
      if (JACKPOT_FX && (tier === 'special' || tier === 'hyper')) this.showJackpot(tier);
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
    }, charge);
  }

  // ── Jackpot: secretas y especiales tienen su propio momento (rayos, confeti y sonido distinto) ──
  protected readonly jackpot = signal<{ tier: RarityTier; key: number } | null>(null);
  /** Confeti: posiciones y tiempos pseudoaleatorios fijos. */
  protected readonly confetti = Array.from({ length: 46 }, (_, i) => {
    const r = (n: number) => ((Math.sin((i + 11) * n) * 10000) % 1 + 1) % 1;
    return {
      i,
      x: Math.round(r(12.9898) * 100),
      d: Math.round(r(78.233) * 700),
      t: Math.round(1800 + r(39.346) * 1400),
      rot: Math.round(r(11.135) * 720 - 360),
      drift: Math.round((r(5.71) - 0.5) * 120),
      w: Math.round(6 + r(3.3) * 7),
      hue: Math.round(r(7.7) * 360),
    };
  });

  private showJackpot(tier: RarityTier): void {
    const key = Date.now();
    this.jackpot.set({ tier, key });
    this.later(() => this.jackpot()?.key === key && this.jackpot.set(null), 3200);
  }

  private showBanner(tier: RarityTier, rarity: string, serial?: number): void {
    // Rótulo del rediseño: pastilla oscura con el nombre de la rareza (sin exclamaciones).
    const text = serial ? `NUMERADA ${String(serial).padStart(2, '0')}/10` : this.rarityLabel.transform(rarity).toUpperCase();
    const key = Date.now();
    this.banner.set({ tier, text, key });
    if (tier === 'special' || tier === 'hyper') {
      this.shake.set(true);
      this.later(() => this.shake.set(false), 600);
    }
    this.later(() => this.banner()?.key === key && this.banner.set(null), tier === 'hyper' ? 2200 : 1700);
  }

  /**
   * Siguiente carta en la que "Saltar" se para: una NUEVA o una buena (ultra o mejor). -1 = ninguna (al resumen).
   * Así quien salta porque el sobre no brilla no se pierde las cartas nuevas.
   */
  protected readonly nextStop = computed(() => {
    const items = this.items();
    for (let j = this.index() + 1; j < items.length; j++) {
      if (items[j].isNew || isBigHit(items[j].pulled.tier)) return j;
    }
    return -1;
  });

  /** Siempre "Saltar": decir "Ir a la buena" o "Ir al resumen" destripaba si queda algo bueno en el sobre. */
  protected readonly skipLabel = computed(() => 'Saltar');

  /** Salta hasta la siguiente carta nueva o buena; si no queda ninguna, al resumen (las cartas ya están guardadas). */
  protected skip(): void {
    this.stopHold();
    const j = this.nextStop();
    if (j >= 0 && this.phase() === 'idle') {
      this.timers.forEach(clearTimeout);
      this.timers = [];
      this.banner.set(null);
      this.leaving.set(null);
      this.revealFx.set(null);
      this.trailFx.set(null);
      this.feedback.tick();
      this.skipped.set(true);
      this.index.set(j);
      return;
    }
    if (j >= 0) return; // mientras carga una carta buena no se salta: que se vea.
    this.timers.forEach(clearTimeout);
    this.finished.emit();
  }

  private next(dir: 'left' | 'right' | 'up'): void {
    const i = this.index();
    this.banner.set(null);
    this.feedback.tick();
    this.leaving.set({ index: i, dir });
    this.markTrail(i, dir);
    if (i + 1 >= this.items().length) {
      this.later(() => this.finished.emit(), 280);
    }
    this.skipped.set(false);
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
