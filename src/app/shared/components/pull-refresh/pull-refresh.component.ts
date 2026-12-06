import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AppUpdateService } from '../../services/app-update.service';

/** Distancia (px, ya amortiguada) a partir de la cual soltar actualiza. */
const TRIGGER = 64;
const MAX_PULL = 110;
/** Elementos donde el gesto es de otra cosa (diálogos, visores, campos de texto…). */
const SKIP = 'input, textarea, select, [contenteditable], dialog, [role="dialog"], app-inspeccion, [data-no-pull]';

/**
 * «Deslizar hacia abajo para actualizar» en el móvil (como Twitter o Instagram): con la página arriba del todo,
 * tirar hacia abajo y soltar busca una versión nueva de la app y la recarga. No actúa en la apertura de sobres,
 * con un diálogo abierto, con el scroll bloqueado ni dentro de una zona que se desplaza por su cuenta.
 */
@Component({
  selector: 'app-pull-refresh',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pull() > 4 || busy()) {
      <div
        class="ptr"
        [class.ptr--ready]="ready()"
        [class.ptr--busy]="busy()"
        [style.--pull.px]="busy() ? TRIGGER : pull()"
        role="status"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" [style.transform]="busy() ? null : 'rotate(' + pull() * 3 + 'deg)'">
          <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
        </svg>
        <span class="sr">{{ busy() ? 'Actualizando…' : ready() ? 'Suelta para actualizar' : 'Desliza para actualizar' }}</span>
      </div>
    }
  `,
  styles: `
    .ptr {
      position: fixed;
      left: 50%;
      top: calc(env(safe-area-inset-top) + 4px);
      z-index: 1000;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      margin-left: -20px;
      border-radius: 50%;
      color: var(--text-muted);
      background: var(--bg-elev-2);
      border: 1px solid var(--border, rgb(255 255 255 / 0.08));
      box-shadow: 0 6px 18px rgb(0 0 0 / 0.45);
      transform: translateY(calc(var(--pull) - 20px));
      opacity: min(1, calc(var(--pull) / 40px));
      pointer-events: none;
      transition: color var(--dur-fast, 0.15s);
    }
    .ptr--ready,
    .ptr--busy {
      color: var(--accent);
    }
    .ptr--busy svg {
      animation: ptr-spin 0.8s linear infinite;
    }
    @keyframes ptr-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ptr--busy svg {
        animation-duration: 2.4s;
      }
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
  `,
})
export class PullRefreshComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly updates = inject(AppUpdateService);

  protected readonly TRIGGER = TRIGGER;
  protected readonly pull = signal(0);
  protected readonly busy = signal(false);
  protected readonly ready = computed(() => this.pull() >= TRIGGER);

  private startX = 0;
  private startY = 0;
  private tracking = false;

  constructor() {
    const win = this.doc.defaultView;
    if (!win || !('ontouchstart' in win)) return;
    const opts = { passive: true } as const;
    const start = (e: TouchEvent) => this.start(e);
    const move = (e: TouchEvent) => this.move(e);
    const end = () => void this.end();
    this.doc.addEventListener('touchstart', start, opts);
    this.doc.addEventListener('touchmove', move, opts);
    this.doc.addEventListener('touchend', end, opts);
    this.doc.addEventListener('touchcancel', end, opts);
    inject(DestroyRef).onDestroy(() => {
      this.doc.removeEventListener('touchstart', start);
      this.doc.removeEventListener('touchmove', move);
      this.doc.removeEventListener('touchend', end);
      this.doc.removeEventListener('touchcancel', end);
    });
  }

  private start(e: TouchEvent): void {
    this.tracking = false;
    if (this.busy() || e.touches.length !== 1 || !this.canPull(e.target)) return;
    this.startX = e.touches[0].clientX;
    this.startY = e.touches[0].clientY;
    this.tracking = true;
  }

  private move(e: TouchEvent): void {
    if (!this.tracking) return;
    const t = e.touches[0];
    const dy = t.clientY - this.startY;
    const dx = Math.abs(t.clientX - this.startX);
    // Gesto horizontal (filas de chips, carruseles) o hacia arriba: no es para actualizar.
    if ((this.pull() === 0 && dx > 12 && dx > dy) || (this.doc.defaultView?.scrollY ?? 0) > 0) {
      this.tracking = false;
      this.pull.set(0);
      return;
    }
    this.pull.set(dy <= 0 ? 0 : Math.min(MAX_PULL, dy * 0.5));
  }

  private async end(): Promise<void> {
    if (!this.tracking) return;
    this.tracking = false;
    const go = this.ready();
    this.pull.set(0);
    if (!go) return;
    this.busy.set(true);
    try {
      await this.updates.refresh(); // Si llega al servidor, recarga la página.
    } finally {
      this.busy.set(false);
    }
  }

  private canPull(target: EventTarget | null): boolean {
    const win = this.doc.defaultView;
    if (!win || win.scrollY > 0) return false;
    if (/\/open(\?|$)/.test(this.router.url)) return false;
    const body = win.getComputedStyle(this.doc.body);
    const root = win.getComputedStyle(this.doc.documentElement);
    // Hoja o menú abierto (bloquean el scroll de la página).
    if (body.overflowY === 'hidden' || body.position === 'fixed' || root.overflowY === 'hidden') return false;
    let el = target instanceof Element ? target : null;
    if (el?.closest(SKIP)) return false;
    // Dentro de una zona con scroll propio que no está arriba del todo: ese gesto es para ella.
    for (; el && el !== this.doc.body; el = el.parentElement) {
      if (el.scrollTop > 0) return false;
    }
    return true;
  }
}
