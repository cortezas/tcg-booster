import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { SupabaseClientProvider } from './core/auth/supabase-client';
import { ZoomGuardService } from './shared/services/zoom-guard.service';
import { AppUpdateService } from './shared/services/app-update.service';
import { exitDemoMode, isDemoMode } from './core/config/demo-mode';
import { ImportNotice } from './core/collection/collection.service';
import { AuthService } from './core/auth/auth.service';
import { SeasonService } from './core/economy/season.service';

interface NavItem {
  path: string;
  label: string;
  /** Una línea en el menú lateral. */
  desc: string;
  exact?: boolean;
  /** Va en la barra de abajo del móvil (las demás, solo en el menú). */
  primary: boolean;
  /** Trazos del icono (SVG 24×24, sin relleno). */
  icon: string[];
}

const ICONS = {
  games: ['M6 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M18 6.5l2 .6-3.6 12.6-7.5-2.1'],
  social: ['M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z', 'M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5'],
  pass: ['M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z'],
  shop: ['M4 9h16l-1.5 11h-13z', 'M8.5 9V7a3.5 3.5 0 0 1 7 0v2'],
  search: ['M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z', 'M16 16l4.5 4.5'],
  stats: ['M5 20V11M12 20V4M19 20v-6'],
  admin: ['M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z', 'M9 12l2 2 4-4'],
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.immersive]': 'immersive()', '(document:keydown.escape)': 'closeMenu()' },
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
    @if (season.notice(); as n) {
      @if (!immersive()) {
        <div class="notice notice--season" role="status">
          <span class="season-badge num" aria-hidden="true">{{ n.level }}</span>
          <span>
            <strong>¡Has subido al nivel {{ n.level }} del pase!</strong>
            @if (n.claimable > 0) { Tienes {{ n.claimable }} {{ n.claimable === 1 ? 'premio' : 'premios' }} por reclamar. }
          </span>
          <a class="btn btn--primary notice__action" routerLink="/temporada" (click)="season.dismissNotice()">Ver pase</a>
          <button type="button" class="notice__close" aria-label="Cerrar aviso" (click)="season.dismissNotice()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      }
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
      <!-- Móvil: el menú (todas las secciones) a la izquierda y solo las principales en la barra. -->
      <button type="button" class="tabbar__menu" aria-label="Abrir el menú" aria-controls="app-drawer" [attr.aria-expanded]="menuOpen()" (click)="openMenu()">
        <span class="tabbar__icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </span>
        <span>Menú</span>
      </button>
      @for (item of navItems(); track item.path) {
        <a
          [routerLink]="item.path"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: !!item.exact }"
          ariaCurrentWhenActive="page"
          [class.tabbar__extra]="!item.primary"
        >
          <span class="tabbar__icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              @for (d of item.icon; track $index) { <path [attr.d]="d" /> }
            </svg>
            @if (item.path === '/temporada' && season.claimable().length) { <span class="tabbar__dot" aria-hidden="true"></span> }
          </span>
          <span>{{ item.label }}</span>
        </a>
      }
    </nav>

    <!-- Menú lateral (móvil): se despliega desde la izquierda por encima de la pantalla. -->
    <div class="drawer-backdrop" [class.open]="menuOpen()" aria-hidden="true" (click)="closeMenu()"></div>
    <aside
      id="app-drawer"
      class="drawer"
      [class.open]="menuOpen()"
      role="dialog"
      aria-modal="true"
      aria-label="Menú"
      [attr.inert]="menuOpen() ? null : ''"
    >
      <div class="drawer__head">
        <span class="tabbar__logo" aria-hidden="true">TB</span>
        <span class="tabbar__brand-name">TCG Booster</span>
        <button type="button" class="drawer__close" aria-label="Cerrar el menú" (click)="closeMenu()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <ul class="drawer__list">
        @for (item of navItems(); track item.path) {
          <li>
            <a
              class="drawer__link"
              [routerLink]="item.path"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: !!item.exact }"
              ariaCurrentWhenActive="page"
              (click)="closeMenu()"
            >
              <span class="drawer__icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  @for (d of item.icon; track $index) { <path [attr.d]="d" /> }
                </svg>
              </span>
              <span class="drawer__text">
                <span class="drawer__label">{{ item.label }}</span>
                <span class="drawer__desc">{{ item.desc }}</span>
              </span>
              @if (item.path === '/temporada' && season.claimable().length) { <span class="tabbar__dot drawer__dot" aria-hidden="true"></span> }
            </a>
          </li>
        }
      </ul>
    </aside>
    <main class="app-main">
      <router-outlet />
    </main>
  `,
  styles: `
    .notice--season {
      background: linear-gradient(90deg, color-mix(in srgb, #7c5cff 30%, var(--bg-elev)), color-mix(in srgb, #22d3ee 22%, var(--bg-elev)));
      box-shadow: inset 0 0 0 1px color-mix(in srgb, #22d3ee 50%, transparent);
      animation: season-in 0.5s cubic-bezier(0.2, 1.3, 0.4, 1);
    }
    .season-badge {
      flex: none;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-weight: 800;
      color: #04121a;
      background: #22d3ee;
      box-shadow: 0 0 16px #22d3ee;
    }
    .tabbar__icon {
      position: relative;
    }
    .tabbar__dot {
      position: absolute;
      top: -2px;
      right: -4px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #22d3ee;
      box-shadow: 0 0 8px #22d3ee;
    }
    @keyframes season-in {
      from {
        transform: translateY(-12px);
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .notice--season {
        animation: none;
      }
    }
  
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


    /* ── Menú lateral (móvil) ── */
    .tabbar__menu {
      flex: 0 1 120px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      padding: 0;
      border: 0;
      background: none;
      font: 500 0.75rem var(--font-body);
      color: var(--text-dim);
      cursor: pointer;
    }
    .tabbar__menu:focus-visible,
    .drawer__link:focus-visible,
    .drawer__close:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 2px;
    }
    .tabbar__extra {
      display: none !important;
    }
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 90;
      background: rgb(4 6 10 / 0.6);
      backdrop-filter: blur(2px);
      opacity: 0;
      visibility: hidden;
      transition:
        opacity var(--dur-3) var(--ease-out),
        visibility 0s var(--dur-3);
    }
    .drawer-backdrop.open {
      opacity: 1;
      visibility: visible;
      transition: opacity var(--dur-3) var(--ease-out);
    }
    .drawer {
      position: fixed;
      inset: 0 auto 0 0;
      z-index: 91;
      width: min(84vw, 320px);
      display: flex;
      flex-direction: column;
      padding: calc(16px + env(safe-area-inset-top)) 12px calc(16px + env(safe-area-inset-bottom));
      background: #0d1017;
      box-shadow:
        inset -1px 0 0 var(--border-soft),
        24px 0 60px -20px rgb(0 0 0 / 0.8);
      transform: translateX(-102%);
      visibility: hidden;
      transition:
        transform var(--dur-3) var(--ease-out),
        visibility 0s var(--dur-3);
      overflow-y: auto;
    }
    .drawer.open {
      transform: none;
      visibility: visible;
      transition: transform var(--dur-3) var(--ease-out);
    }
    .drawer__head {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 4px 4px 4px 8px;
      margin-bottom: 18px;
    }
    .drawer__head .tabbar__brand-name {
      flex: 1;
    }
    .drawer__close {
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 12px;
      background: var(--bg-elev-2);
      color: var(--text-dim);
      cursor: pointer;
    }
    .drawer__list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 4px;
    }
    .drawer__link {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 8px 12px;
      border-radius: 14px;
      color: var(--text-dim);
      text-decoration: none;
    }
    .drawer__link.active {
      background: var(--bg-elev-2);
      color: var(--text);
    }
    .drawer__icon {
      flex: none;
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      border-radius: 12px;
      background: var(--bg-elev);
    }
    .drawer__link.active .drawer__icon {
      background: var(--bg-elev-3);
    }
    .drawer__text {
      display: grid;
      min-width: 0;
    }
    .drawer__label {
      color: var(--text);
      font-weight: 600;
      font-size: 0.95rem;
    }
    .drawer__desc {
      font-size: 0.78rem;
      color: var(--text-faint);
    }
    .drawer__dot {
      position: static;
      margin-left: auto;
    }
    @media (prefers-reduced-motion: reduce) {
      .drawer,
      .drawer-backdrop {
        transition: none;
      }
    }
    @media (min-width: 1024px) {
      .tabbar__menu,
      .drawer,
      .drawer-backdrop {
        display: none;
      }
      .tabbar__extra {
        display: flex !important;
      }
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
  protected readonly season = inject(SeasonService);
  private readonly auth = inject(AuthService);

  /**
   * Secciones de la app. En el móvil la barra de abajo solo lleva las principales (`primary`) y el resto va en el menú
   * lateral (que las tiene todas); en el ordenador el carril las enseña todas. Para añadir una sección, añádela aquí.
   */
  protected readonly navItems = computed((): NavItem[] => {
    const social = this.socialEnabled;
    const items: NavItem[] = [
      { path: '/', label: 'Juegos', desc: 'Abre sobres y mira tus colecciones', exact: true, primary: true, icon: ICONS.games },
      ...(social ? [{ path: '/social', label: 'Social', desc: 'Muro, ranking, cambios y duelos', primary: true, icon: ICONS.social }] : []),
      { path: '/temporada', label: 'Pase', desc: 'Niveles y premios de la temporada', primary: true, icon: ICONS.pass },
      { path: '/tienda', label: 'Tienda', desc: 'Sobres especiales con polvo', primary: true, icon: ICONS.shop },
      { path: '/buscar', label: 'Buscar', desc: 'Busca cartas en todas las expansiones', primary: !social, icon: ICONS.search },
      { path: '/stats', label: 'Estadísticas', desc: 'Logros, puntos, retos y ajustes', primary: false, icon: ICONS.stats },
    ];
    if (this.auth.isAdmin()) items.push({ path: '/admin', label: 'Admin', desc: 'Usuarios e imágenes', primary: false, icon: ICONS.admin });
    return items;
  });

  // ── Menú lateral ──
  protected readonly menuOpen = signal(false);

  protected openMenu(): void {
    this.menuOpen.set(true);
    // El foco entra en el menú (teclado y lectores de pantalla).
    setTimeout(() => this.doc.querySelector<HTMLElement>('#app-drawer .drawer__link')?.focus(), 50);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  constructor() {
    // El pase se carga en cuanto hay sesión (o en local): así el aviso de nivel sale estés donde estés.
    void this.auth
      .whenReady()
      .then(() => (!this.auth.enabled || this.auth.user() ? this.season.load() : undefined))
      .catch(() => undefined);
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.menuOpen.set(false));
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
