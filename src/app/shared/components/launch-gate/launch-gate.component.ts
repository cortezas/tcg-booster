import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, isDevMode, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';

/**
 * Versión 3 (10-12-2026): se reutiliza para un bloqueo corto (~1 h) antes de la presentación; solo hay que cambiar
 * `LAUNCH_FROM` (cuando empieza el bloqueo) y `LAUNCH_AT` (hora de la presentación).
 * Lanzamiento de la versión 2 (04-12-2026): desde las 10:00 (se subió a las 10:30) hasta la presentación, nadie puede
 * usar la app; sale esta pantalla con la cuenta atrás. Los admin la saltan (para probar en producción) y /login queda
 * libre para que puedan entrar. Cambia `LAUNCH_AT` si se mueve la presentación.
 */
export const LAUNCH_FROM = new Date(2026, 11, 10, 20, 30, 0).getTime();
/** Hora de la presentación (solo para el texto). */
export const PRESENT_AT = new Date(2026, 11, 10, 21, 0, 0).getTime();
export const LAUNCH_AT = new Date(2026, 11, 10, 21, 30, 0).getTime();

/** Vista previa en desarrollo: `?bloqueo=1` la enseña ya (se recuerda en la pestaña; `?bloqueo=0` la quita). */
function previewGate(): boolean {
  if (!isDevMode() || typeof location === 'undefined') return false;
  try {
    const q = new URLSearchParams(location.search).get('bloqueo');
    if (q === '1') sessionStorage.setItem('tb-gate-preview', '1');
    if (q === '0') sessionStorage.removeItem('tb-gate-preview');
    return sessionStorage.getItem('tb-gate-preview') === '1';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-launch-gate',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (active()) {
      <div class="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
        <div class="gate__glow" aria-hidden="true"></div>
        <div class="gate__box">
          <img class="gate__logo" src="icons/icon-192x192.png" alt="" width="64" height="64" />
          <p class="eyebrow gate__eyebrow">TCG Booster · versión 3</p>
          <h1 id="gate-title" class="gate__title">Algo grande está a punto de abrirse</h1>
          <p class="gate__lead">
            Estamos preparando la nueva versión. Hoy a las <b class="num">{{ presentHour }}</b> la presentamos y a las
            <b class="num">{{ hour }}</b> abrimos las puertas.
          </p>

          <div class="clock" role="timer" [style.grid-template-columns]="'repeat(' + units().length + ', 1fr)'" [attr.aria-label]="'Faltan ' + left().h + ' horas y ' + left().m + ' minutos'">
            @for (u of units(); track u.l) {
              <div class="clock__unit">
                <span class="clock__n num">{{ u.v }}</span>
                <span class="clock__l">{{ u.l }}</span>
              </div>
            }
          </div>

          <ul class="gate__teasers" aria-label="Lo que llega">
            <li><span class="dot" data-tier="hyper"></span>Colecciones nuevas, más allá de las cartas</li>
            <li><span class="dot" data-tier="special"></span>Inspecciona y tasa tus mejores cartas</li>
            <li><span class="dot" data-tier="illustration"></span>Misiones y avisos en el móvil</li>
            <li><span class="dot" data-tier="ultra"></span>Y dos sorpresas</li>
          </ul>

          <p class="gate__foot muted small">Tu colección está a salvo: todo lo que tienes seguirá ahí.</p>
          <a class="gate__admin" routerLink="/login">Soy admin · entrar</a>
        </div>
      </div>
    }
  `,
  styles: `
    .gate {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: grid;
      place-items: center;
      overflow-y: auto;
      padding: max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom));
      background: radial-gradient(120% 80% at 50% 0%, #1b1730 0%, var(--bg) 60%);
      color: var(--text);
    }
    .gate__glow {
      position: absolute;
      inset: auto 0 0;
      height: 50%;
      background: radial-gradient(60% 60% at 50% 100%, rgb(247 215 116 / 0.12), transparent 70%);
      pointer-events: none;
    }
    .gate__box {
      position: relative;
      width: min(100%, 620px);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 14px;
    }
    .gate__logo {
      border-radius: 16px;
      box-shadow: 0 10px 40px -10px rgb(247 215 116 / 0.5);
    }
    .gate__eyebrow {
      margin: 6px 0 0;
      color: var(--dust);
    }
    .gate__title {
      margin: 0;
      font-family: var(--font-display);
      font-size: clamp(1.5rem, 5.5vw, 2.4rem);
      line-height: 1.15;
    }
    .gate__lead {
      margin: 0;
      max-width: 46ch;
      color: var(--text-dim);
      line-height: 1.5;
    }
    .gate__lead b {
      color: var(--text);
    }
    .clock {
      display: grid;
      gap: 10px;
      width: 100%;
      margin: 10px 0 4px;
    }
    .clock__unit {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 14px 4px 12px;
      border-radius: 16px;
      background: var(--bg-elev);
      box-shadow: inset 0 0 0 1px var(--border);
    }
    .clock__n {
      font-size: clamp(1.7rem, 7vw, 2.8rem);
      font-weight: 700;
      color: var(--dust);
      line-height: 1;
    }
    .clock__l {
      font-size: 0.75rem;
      color: var(--text-dim);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .gate__teasers {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: grid;
      grid-template-columns: 1fr;
      gap: 8px;
      width: 100%;
      text-align: left;
    }
    .gate__teasers li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 12px;
      background: var(--bg-elev);
      font-size: 0.9rem;
    }
    .dot {
      flex: none;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--tier);
      box-shadow: 0 0 10px var(--tier);
    }
    .gate__foot {
      margin: 6px 0 0;
    }
    .gate__admin {
      color: var(--text-dim);
      font-size: 0.8rem;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .gate__admin:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 3px;
      border-radius: 4px;
    }
    @media (min-width: 700px) {
      .gate__teasers {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class LaunchGateComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly preview = previewGate();
  private readonly now = signal(Date.now());
  protected readonly hour = new Date(LAUNCH_AT).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  protected readonly presentHour = new Date(PRESENT_AT).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Fuera del margen no hay nada; dentro, todos salvo los admin (y la pantalla de login, para que entren). */
  protected readonly active = computed(() => {
    const t = this.now();
    if (!this.preview && (t < LAUNCH_FROM || t >= LAUNCH_AT)) return false;
    if (this.url().startsWith('/login')) return false;
    return this.preview || !this.auth.isAdmin();
  });

  protected readonly left = computed(() => {
    const ms = Math.max(0, (this.preview && this.now() >= LAUNCH_AT ? this.now() + 3_600_000 : LAUNCH_AT) - this.now());
    const s = Math.floor(ms / 1000);
    return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  });
  protected readonly units = computed(() => {
    const l = this.left();
    const p = (n: number) => String(n).padStart(2, '0');
    return [
      ...(l.d ? [{ v: String(l.d), l: l.d === 1 ? 'día' : 'días' }] : []),
      { v: p(l.h), l: 'horas' },
      { v: p(l.m), l: 'min' },
      { v: p(l.s), l: 'seg' },
    ];
  });

  constructor() {
    if (Date.now() >= LAUNCH_AT && !this.preview) return;
    const t = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }
}
