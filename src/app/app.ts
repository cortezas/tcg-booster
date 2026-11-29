import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { SupabaseClientProvider } from './core/auth/supabase-client';
import { ZoomGuardService } from './shared/services/zoom-guard.service';
import { AppUpdateService } from './shared/services/app-update.service';
import { exitDemoMode, isDemoMode } from './core/config/demo-mode';
import { ImportNotice } from './core/collection/collection.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.immersive]': 'immersive()' },
  template: `
    @if (!online()) {
      <div class="offline" role="status">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M12 19h.01M3 3l18 18" />
        </svg>
        <span><strong>Sin conexión.</strong> Tu colección sigue aquí; las imágenes nuevas cargarán al volver.</span>
      </div>
    }
    @if (demo) {
      <div class="notice notice--demo" role="status">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
        </svg>
        <span><strong>Modo demo.</strong> Colección de prueba en este dispositivo; no toca tu cuenta.</span>
        <button type="button" class="btn btn--ghost notice__action" (click)="exitDemo()">Salir</button>
      </div>
    }
    @if (updates.ready()) {
      <div class="notice notice--update" role="status">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />
        </svg>
        <span><strong>Nueva versión disponible.</strong></span>
        <button type="button" class="btn btn--primary notice__action" (click)="updates.apply()">Actualizar</button>
      </div>
    }
    @if (imported(); as done) {
      <div class="notice" role="status">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
        </svg>
        <span>
          <strong>Colección guardada en tu cuenta.</strong>
          Hemos subido {{ done.cards }} {{ done.cards === 1 ? 'carta' : 'cartas' }} y
          {{ done.openings }} {{ done.openings === 1 ? 'sobre' : 'sobres' }} de este dispositivo.
        </span>
        <button type="button" class="notice__close" aria-label="Cerrar aviso" (click)="importNotice.result.set(null)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    }
    <nav class="tabbar" aria-label="Navegación principal">
      <div class="tabbar__brand" aria-hidden="true">
        <span class="tabbar__logo">TB</span><span class="tabbar__brand-name">TCG Booster</span>
      </div>
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
        <span class="tabbar__icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
            <rect x="4" y="3" width="11" height="15" rx="2" /><path d="M18 6.5l2 .6-3.6 12.6-7.5-2.1" />
          </svg>
        </span>
        <span>Juegos</span>
      </a>
      @if (socialEnabled) {
        <a routerLink="/social" routerLinkActive="active" ariaCurrentWhenActive="page">
          <span class="tabbar__icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
            </svg>
          </span>
          <span>Social</span>
        </a>
      }
      <a routerLink="/buscar" routerLinkActive="active" ariaCurrentWhenActive="page">
        <span class="tabbar__icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" />
          </svg>
        </span>
        <span>Buscar</span>
      </a>
      <a routerLink="/stats" routerLinkActive="active" ariaCurrentWhenActive="page">
        <span class="tabbar__icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M5 20V11M12 20V4M19 20v-6" />
          </svg>
        </span>
        <span>Estadísticas</span>
      </a>
    </nav>
    <main class="app-main">
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    .app-main {
      flex: 1;
      min-width: 0;
      padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
    }
    .offline {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: calc(10px + env(safe-area-inset-top)) var(--page-pad) 10px;
      font-size: 0.85rem;
      color: #ffc9c9;
      background: rgb(255 122 122 / 0.1);
      box-shadow: inset 0 -1px 0 rgb(255 122 122 / 0.25);
    }
    .notice {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: calc(8px + env(safe-area-inset-top)) 8px 8px var(--page-pad);
      font-size: 0.85rem;
      color: var(--text);
      background: color-mix(in srgb, var(--complete) 12%, var(--bg));
      box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--complete) 35%, transparent);
    }
    .notice > svg {
      flex: none;
      color: var(--complete);
    }
    .notice span {
      flex: 1;
    }
    .notice--demo > svg {
      color: var(--accent-2);
    }
    .notice--update > svg {
      color: var(--accent-2);
    }
    .notice__action {
      flex: none;
      min-height: 36px;
      padding: 0 14px;
      margin-right: 8px;
      font-size: 0.82rem;
    }
    .notice__close {
      flex: none;
      width: 44px;
      height: 44px;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: var(--text-dim);
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .tabbar {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 50;
      display: flex;
      justify-content: space-around;
      height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
      padding: 8px 24px env(safe-area-inset-bottom);
      background: color-mix(in srgb, #0e1118 94%, transparent);
      backdrop-filter: blur(12px);
      box-shadow: inset 0 1px 0 var(--border-soft);
      transition: transform var(--dur-3) var(--ease-out);
    }
    .tabbar a {
      flex: 0 1 120px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: 0.75rem;
      font-weight: 500;
      color: var(--text-dim);
      text-decoration: none;
    }
    .tabbar__icon {
      width: 56px;
      height: 30px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      transition: background var(--dur-2);
    }
    .tabbar a.active {
      color: var(--text);
      font-weight: 600;
    }
    .tabbar a.active .tabbar__icon {
      background: var(--bg-elev-3);
    }
    .tabbar .tabbar__brand {
      display: none;
    }
    .tabbar__logo {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      display: grid;
      place-items: center;
      background: var(--accent);
      color: var(--accent-ink);
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 0.75rem;
    }
    .tabbar__brand-name {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: 1rem;
      color: var(--text);
    }

    /* Apertura de sobre: toda la pantalla para el momento. */
    :host(.immersive) .tabbar {
      transform: translateY(110%);
      visibility: hidden;
      transition:
        transform var(--dur-3) var(--ease-out),
        visibility 0s var(--dur-3);
    }
    :host(.immersive) .app-main {
      padding-bottom: 0;
    }

    /* Escritorio: carril lateral. */
    @media (min-width: 1024px) {
      :host {
        flex-direction: row;
        flex-wrap: wrap;
      }
      .offline,
      .notice {
        flex-basis: 100%;
        padding-left: calc(var(--rail-w) + 48px);
      }
      .tabbar {
        position: sticky;
        top: 0;
        inset: auto;
        flex-direction: column;
        justify-content: flex-start;
        gap: 4px;
        width: var(--rail-w);
        height: 100dvh;
        padding: 28px 16px;
        background: #0d1017;
        box-shadow: inset -1px 0 0 var(--border-soft);
        backdrop-filter: none;
      }
      .tabbar a {
        flex: none;
        flex-direction: row;
        gap: 12px;
        height: 44px;
        padding: 0 12px 0 4px;
        border-radius: 12px;
        font-size: 0.9rem;
      }
      .tabbar a.active {
        background: var(--bg-elev-2);
      }
      .tabbar a.active .tabbar__icon {
        background: none;
      }
      .tabbar__icon {
        width: 32px;
      }
      .tabbar .tabbar__brand {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 8px;
        margin-bottom: 24px;
      }
      .app-main {
        padding-bottom: 0;
      }
      :host(.immersive) .tabbar {
        transform: none;
        visibility: visible;
      }
    }
  `,
})
export class App {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);

  /** Oculta la navegación durante la apertura de sobre y en el login. */
  protected readonly immersive = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => /\/open(\?|$)|^\/login/.test((e as NavigationEnd).urlAfterRedirects)),
    ),
    { initialValue: false },
  );

  protected readonly updates = inject(AppUpdateService);
  protected readonly importNotice = inject(ImportNotice);
  /** La pestaña Social solo existe con Supabase (login). */
  protected readonly socialEnabled = inject(SupabaseClientProvider).enabled;
  protected readonly imported = this.importNotice.result;
  protected readonly demo = isDemoMode();
  protected readonly exitDemo = exitDemoMode;

  protected readonly online = signal(this.doc.defaultView?.navigator.onLine ?? true);

  constructor() {
    this.updates.start();
    inject(ZoomGuardService).start();
    const win = this.doc.defaultView;
    if (!win) return;
    const update = () => this.online.set(win.navigator.onLine);
    win.addEventListener('online', update);
    win.addEventListener('offline', update);
    inject(DestroyRef).onDestroy(() => {
      win.removeEventListener('online', update);
      win.removeEventListener('offline', update);
    });
  }
}
