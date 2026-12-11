import { ToastHostComponent } from './shared/components/toast/toast-host.component';
import { LaunchGateComponent } from './shared/components/launch-gate/launch-gate.component';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  IsActiveMatchOptions,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';

import { SupabaseClientProvider } from './core/auth/supabase-client';
import { ZoomGuardService } from './shared/services/zoom-guard.service';
import { WheelScrollService } from './shared/services/wheel-scroll.service';
import { AppUpdateService } from './shared/services/app-update.service';
import { PullRefreshComponent } from './shared/components/pull-refresh/pull-refresh.component';
import { exitDemoMode, isDemoMode } from './core/config/demo-mode';
import { ImportNotice } from './core/collection/collection.service';
import { AuthService } from './core/auth/auth.service';
import { SeasonService } from './core/economy/season.service';
import { CollectionService } from './core/collection/collection.service';
import { TradeService } from './core/social/trade.service';
import { PushService } from './core/social/push.service';
import { SocialAlertsService } from './core/social/social-alerts.service';
import { GambleService } from './core/economy/gamble.service';
import { GradingService } from './core/grading/grading.service';
import { LegoBuildsService } from './core/data/lego-builds.service';
import { HitBoostsService } from './core/economy/hit-boosts.service';
import { MissionsService } from './core/missions/missions.service';
import { GradingRevealComponent } from './features/grading/grading-reveal.component';

type NavGroupId = 'play' | 'community' | 'progress' | 'more';
type NavAction = 'logout' | 'exit-demo';

interface NavItem {
  label: string;
  /** Trazo del icono (SVG 24×24, sin relleno). */
  icon: string;
  group: NavGroupId;
  path?: string;
  query?: Record<string, string>;
  exact?: boolean;
  /** Pestañas (`?tab=`) que tienen su propia entrada: con ellas esta NO sale marcada (Social con Cambios/Duelos). */
  notTabs?: string[];
  /** Botón en vez de enlace (cerrar sesión, salir de la demo). */
  action?: NavAction;
  /** Va en la barra de abajo del móvil (orden de la pestaña). */
  tab?: number;
  /** Contador en la pestaña del móvil. */
  badge?: number;
  /** Etiqueta en el menú (contador o aviso). */
  tag?: { text: string; sr: string; kind: 'alert' | 'new' };
  /** Punto dorado (algo listo, p. ej. la tirada gratis): texto para el lector de pantalla. */
  dot?: string;
}

interface NavGroup {
  id: NavGroupId;
  label: string;
  items: NavItem[];
}

const GROUP_LABEL: Record<NavGroupId, string> = { play: 'Jugar', community: 'Comunidad', progress: 'Progreso', more: 'Más' };

/** Iconos del rediseño v2 (un trazo por icono). */
const ICONS = {
  games: 'M4 3h11v15H4zM18 6.5l2 .6-3.6 12.6-7.5-2.1',
  inv: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  shelf: 'M4 3h16v18H4zM4 9.5h16M4 15.5h16M8 7.5v2M12 13v2.5M15.5 19v2',
  social: 'M16 11a4 4 0 1 0-8 0M3 21a9 9 0 0 1 18 0M19 8a3 3 0 0 1 0 6',
  pass: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z',
  shop: 'M6 3h12l-1 4H7zM7 7v14h10V7M9 12h6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  contract: 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16c1.5-1.6 2.6-1.6 3.2 0s1.6 1.4 2.8-.2',
  wheel: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 5v6M12 15v6M4 13h6M14 13h6M10 1.5h4L12 4z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  cog: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  trade: 'M7 7h13l-3-3M17 17H4l3 3',
  duel: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2',
  market: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  admin: 'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  mission: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
};

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, ToastHostComponent, LaunchGateComponent, PullRefreshComponent, GradingRevealComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.immersive]': 'immersive()', '(document:keydown.escape)': 'closeMenu()' },
  template: `
    <!-- Cambio de pantalla en marcha (la página nueva aún se descarga): barra fina arriba para no esperar a ciegas. -->
    @if (navigating()) {
      <div class="nav-progress" role="progressbar" aria-label="Cargando la pantalla"><span></span></div>
    }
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
    } @else if (updates.blocked() && online()) {
      <div class="notice notice--update" role="status">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />
        </svg>
        <span><strong>No se pueden buscar versiones nuevas.</strong> Vuelve a entrar para cargar la última.</span>
        <button type="button" class="btn btn--primary notice__action" (click)="updates.reenter()">Volver a entrar</button>
      </div>
    }
    <app-toast-host />
    <app-pull-refresh />
    <app-launch-gate />
    @if (season.notice(); as n) {
      @if (!immersive()) {
        <!-- Aviso de subida de nivel: tarjeta flotante (abajo en el móvil, arriba a la derecha en el ordenador). -->
        <div class="lvl-toast" data-kind="level" role="status">
          <span class="lvl-toast__badge" aria-hidden="true"><small>NIVEL</small><b class="num">{{ n.level }}</b></span>
          <span class="lvl-toast__text">
            <strong>¡Has subido al nivel {{ n.level }}!</strong>
            <span>
              @if (n.claimable > 0) {
                <span class="num">{{ n.claimable }}</span> {{ n.claimable === 1 ? 'premio' : 'premios' }} por recoger en el pase
              } @else {
                Pase de temporada
              }
            </span>
          </span>
          <a class="lvl-toast__go" routerLink="/temporada" (click)="season.dismissNotice()">{{ n.claimable > 0 ? 'Recoger' : 'Ver' }}</a>
          <button type="button" class="lvl-toast__close" aria-label="Cerrar aviso" (click)="season.dismissNotice()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      }
    }
    @if (grading.notice(); as g) {
      @if (!immersive() && !season.notice()) {
        <!-- Aviso de tasación lista: la misma tarjeta flotante que el de nivel, en perla. -->
        <div class="lvl-toast" data-kind="graded" role="status">
          <span class="lvl-toast__badge lvl-toast__badge--slab" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M8 6h8M9 11h6v7H9z" /></svg>
          </span>
          <span class="lvl-toast__text">
            <strong>{{ g.count > 1 ? '¡Ya están tasadas!' : '¡Ya está tasada!' }}</strong>
            <span>{{ g.count > 1 ? g.count + ' fundas listas para revelar' : (g.name ? g.name + ' · ' : '') + 'Ha llegado tu funda' }}</span>
          </span>
          <button type="button" class="lvl-toast__go" (click)="grading.openReveal(g.id)">Revelar</button>
          <button type="button" class="lvl-toast__close" aria-label="Cerrar aviso" (click)="grading.dismissNotice()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      }
    }
    @if (missions.notice(); as m) {
      @if (!immersive() && !season.notice() && !grading.notice() && !onMissions()) {
        <!-- Aviso de misión completada: la misma tarjeta flotante, en verde. -->
        <div class="lvl-toast" data-kind="mission" role="status">
          <span class="lvl-toast__badge lvl-toast__badge--icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <span class="lvl-toast__text">
            <strong>{{ m.count > 1 ? '¡' + m.count + ' misiones completadas!' : '¡Misión completada!' }}</strong>
            <span>{{ m.count > 1 ? 'Tienes premios por reclamar' : m.title }}</span>
          </span>
          <a class="lvl-toast__go" routerLink="/misiones" (click)="missions.dismissNotice()">Reclamar</a>
          <button type="button" class="lvl-toast__close" aria-label="Cerrar aviso" (click)="missions.dismissNotice()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      }
    }
    @if (grading.revealing(); as id) {
      @defer {
        <app-grading-reveal [gradingId]="id" (closed)="grading.closeReveal()" (showList)="gradingList()" />
      }
    } @else if (grading.viewing(); as v) {
      @defer {
        <app-grading-reveal [grading]="v.grading" [owner]="v.owner" (closed)="grading.closeReveal()" />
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
    <!-- Grupos de secciones (menú lateral del móvil y carril del ordenador). -->
    <ng-template #groupsTpl let-inDrawer="inDrawer">
      @for (g of groups(); track g.id) {
        <nav class="nav-group" [attr.aria-label]="g.label">
          <span class="nav-group__title" aria-hidden="true">{{ g.label }}</span>
          @for (item of g.items; track item.label) {
            @if (item.action) {
              <button type="button" class="nav-link" (click)="run(item.action)">
                <svg class="nav-link__icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
                <span class="nav-link__label">{{ item.label }}</span>
              </button>
            } @else {
              <a
                class="nav-link"
                [routerLink]="item.path"
                [queryParams]="item.query ?? null"
                [routerLinkActive]="item.notTabs ? '' : 'active'"
                [class.active]="!!item.notTabs && activeExcept(item)"
                [routerLinkActiveOptions]="item.query ? exactWithQuery : item.exact ? exactPath : subsetPath"
                ariaCurrentWhenActive="page"
                (click)="inDrawer && closeMenu()"
              >
                <svg class="nav-link__icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
                <span class="nav-link__label">{{ item.label }}</span>
                @if (item.tag; as t) {
                  <span class="nav-tag" [class.nav-tag--new]="t.kind === 'new'">{{ t.text }}<span class="sr-only">{{ t.sr }}</span></span>
                }
                @if (item.dot) { <i class="gold-dot nav-dot" aria-hidden="true"></i><span class="sr-only">{{ item.dot }}</span> }
              </a>
            }
          }
        </nav>
      }
    </ng-template>

    <!-- Móvil: barra de arriba en las pantallas principales (menú, sección y polvo). -->
    @if (mainTitle(); as title) {
      <header class="topbar">
        <button type="button" class="topbar__menu" aria-label="Abrir menú" aria-controls="app-drawer" [attr.aria-expanded]="menuOpen()" (click)="openMenu()">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
        </button>
        <span class="topbar__title">{{ title }}</span>
        <span class="dust-pill">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" /></svg>
          <span class="num">{{ dust() }}</span><span class="sr-only"> de polvo</span>
        </span>
      </header>
    }

    <!-- Móvil: 4 pestañas abajo. -->
    <nav class="tabbar" aria-label="Principal">
      @for (item of tabs(); track item.label) {
        <a
          [routerLink]="item.path"
          routerLinkActive="active"
          [routerLinkActiveOptions]="item.exact ? exactPath : subsetPath"
          ariaCurrentWhenActive="page"
        >
          <span class="tabbar__icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="item.icon" /></svg>
            @if (item.badge) { <span class="tabbar__badge num">{{ item.badge }}<span class="sr-only"> pendientes</span></span> }
            @else if (item.dot) { <i class="gold-dot tabbar__dot" aria-hidden="true"></i><span class="sr-only">{{ item.dot }}</span> }
          </span>
          <span>{{ item.label }}</span>
        </a>
      }
    </nav>

    <!-- Ordenador: carril lateral con todos los grupos y tu usuario abajo. -->
    <aside class="rail" aria-label="Navegación">
      <a class="rail__brand" routerLink="/" aria-label="TCG Booster, inicio">
        <img class="brand-logo" src="icons/icon-96x96.png" alt="" width="34" height="34" /><span class="brand-name" aria-hidden="true">TCG Booster</span>
      </a>
      <ng-container *ngTemplateOutlet="groupsTpl; context: { inDrawer: false }" />
      <a class="rail__user" routerLink="/perfil">
        <span class="avatar avatar--s" [style.--p.%]="seasonPct()" aria-hidden="true"><span>{{ initial() }}</span></span>
        <span class="rail__user-text">
          <strong>{{ userName() }}</strong>
          <span class="num">{{ dust() }} polvo</span>
        </span>
      </a>
    </aside>

    <!-- Menú lateral (móvil): sale de la izquierda por encima de la pantalla. -->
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
        <span class="avatar" [style.--p.%]="seasonPct()" aria-hidden="true"><span>{{ initial() }}</span></span>
        <div class="drawer__who">
          <strong>{{ userName() }}</strong>
          <span class="drawer__title">{{ seasonTitle() }} · nv {{ season.info().level }}</span>
        </div>
        <button type="button" class="drawer__close" aria-label="Cerrar menú" (click)="closeMenu()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div class="drawer__stats">
        <div><span class="num">{{ dust() }}</span><span>polvo</span></div>
        <div><span class="num">{{ streak() }} {{ streak() === 1 ? 'día' : 'días' }}</span><span>racha</span></div>
      </div>
      <ng-container *ngTemplateOutlet="groupsTpl; context: { inDrawer: true }" />
    </aside>
    <main class="app-main" [class.has-topbar]="!!mainTitle()">
      <router-outlet />
    </main>
  `,
  styles: `
    .nav-progress {
      position: fixed;
      top: env(safe-area-inset-top, 0px);
      left: 0;
      right: 0;
      height: 3px;
      z-index: 10000;
      overflow: hidden;
      pointer-events: none;
      background: color-mix(in srgb, var(--accent) 18%, transparent);
    }
    .nav-progress span {
      position: absolute;
      inset: 0 auto 0 0;
      width: 40%;
      background: var(--accent);
      border-radius: 0 2px 2px 0;
      animation: nav-progress 1.1s ease-in-out infinite;
    }
    @keyframes nav-progress {
      from { transform: translateX(-100%); }
      to { transform: translateX(260%); }
    }
    @media (prefers-reduced-motion: reduce) {
      .nav-progress span { animation: none; width: 100%; opacity: 0.6; }
    }
    /* Color de cada aviso: nivel = polvo, tasada = perla, misión = verde. */
    .lvl-toast {
      --toast-c: var(--dust);
      --toast-ink: #2a1e00;
    }
    .lvl-toast[data-kind='graded'] {
      --toast-c: var(--accent);
      --toast-ink: var(--accent-ink);
    }
    .lvl-toast[data-kind='mission'] {
      --toast-c: var(--success);
      --toast-ink: #062615;
    }
    .lvl-toast {
      position: fixed;
      z-index: 90;
      left: 12px;
      right: 12px;
      bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 12px);
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 8px 10px 10px;
      border-radius: 18px;
      background: var(--bg-elev);
      box-shadow:
        inset 0 0 0 1px color-mix(in srgb, var(--toast-c) 35%, var(--border)),
        0 18px 40px rgb(0 0 0 / 0.55);
      animation: lvl-in 0.45s var(--ease-out);
    }
    .lvl-toast__badge {
      flex: none;
      width: 48px;
      height: 48px;
      border-radius: 14px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: var(--bg);
      box-shadow:
        inset 0 0 0 1.5px var(--toast-c),
        0 0 18px color-mix(in srgb, var(--toast-c) 30%, transparent);
    }
    .lvl-toast__badge--slab,
    .lvl-toast__badge--icon {
      color: var(--toast-c);
    }
    .lvl-toast__go {
      border: 0;
      cursor: pointer;
    }
    .lvl-toast__badge small {
      font-size: 0.5rem;
      letter-spacing: 0.12em;
      font-weight: 700;
      color: var(--toast-c);
    }
    .lvl-toast__badge b {
      font-family: var(--font-display);
      font-size: 1.1rem;
      line-height: 1.1;
    }
    .lvl-toast__text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.75rem;
      color: var(--text-dim);
    }
    .lvl-toast__text strong {
      font-size: 0.875rem;
      color: var(--text);
    }
    .lvl-toast__go {
      flex: none;
      height: 36px;
      padding: 0 14px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      background: var(--toast-c);
      color: var(--toast-ink);
      font-size: 0.8rem;
      font-weight: 700;
      text-decoration: none;
    }
    .lvl-toast__go:focus-visible,
    .lvl-toast__close:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 2px;
    }
    .lvl-toast__close {
      flex: none;
      width: 36px;
      height: 36px;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: var(--text-dim);
      display: grid;
      place-items: center;
      cursor: pointer;
    }
    .lvl-toast__close:hover {
      background: var(--bg-elev-2);
      color: var(--text);
    }
    @media (min-width: 1024px) {
      .lvl-toast {
        left: auto;
        right: 24px;
        top: 20px;
        bottom: auto;
        width: 380px;
      }
    }
    @keyframes lvl-in {
      from {
        transform: translateY(16px);
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lvl-toast {
        animation: none;
      }
    }

    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    /* Con la barra de arriba, ella ya deja el hueco de la barra de estado: las páginas no lo suman otra vez. */
    .app-main.has-topbar {
      --safe-top: 0px;
    }
    @media (min-width: 1024px) {
      .app-main.has-topbar {
        --safe-top: env(safe-area-inset-top);
      }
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
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    .topbar button:focus-visible,
    .tabbar a:focus-visible,
    .nav-link:focus-visible,
    .drawer__close:focus-visible,
    .rail a:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 2px;
    }

    /* ── Barra de arriba (móvil, pantallas principales) ── */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: calc(8px + env(safe-area-inset-top)) var(--page-pad) 8px;
      background: color-mix(in srgb, var(--bg) 94%, transparent);
      backdrop-filter: blur(12px);
      box-shadow: 0 1px 0 var(--bg-elev-2);
    }
    .topbar__menu {
      flex: none;
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 12px;
      background: var(--bg-elev);
      color: var(--text);
      cursor: pointer;
    }
    .topbar__title {
      flex: 1;
      min-width: 0;
      font-family: var(--font-display);
      font-size: 1.25rem;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dust-pill {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 34px;
      padding: 0 12px;
      border-radius: 999px;
      background: var(--bg-elev);
      box-shadow: inset 0 0 0 1px var(--border);
      font-size: 0.82rem;
    }
    .dust-pill svg {
      color: var(--accent-2);
    }

    /* ── Barra de abajo (móvil): 4 pestañas ── */
    .tabbar {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 50;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
      padding: 8px 12px env(safe-area-inset-bottom);
      background: color-mix(in srgb, #0e1118 96%, transparent);
      backdrop-filter: blur(12px);
      box-shadow: inset 0 1px 0 var(--border-soft);
      transition: transform var(--dur-3) var(--ease-out);
    }
    .tabbar a {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: 0.6875rem;
      font-weight: 500;
      color: var(--text-dim);
      text-decoration: none;
    }
    .tabbar__icon {
      position: relative;
      width: 56px;
      height: 30px;
      border-radius: 999px;
      display: grid;
      place-items: center;
      transition: background var(--dur-2);
    }
    .tabbar a.active {
      color: var(--text);
      font-weight: 700;
    }
    .tabbar a.active .tabbar__icon {
      background: var(--bg-elev-3);
    }
    .tabbar__badge {
      position: absolute;
      top: 0;
      right: 8px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background: var(--danger);
      color: #1a0707;
      font-size: 0.625rem;
      font-weight: 700;
      display: grid;
      place-items: center;
    }

    /* ── Grupos de secciones (menú y carril) ── */
    .nav-group {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .nav-group__title {
      padding: 6px 12px;
      font-size: 0.656rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--text-faint);
      font-weight: 700;
    }
    .nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 46px;
      padding: 0 12px;
      border: 0;
      border-radius: 12px;
      background: transparent;
      color: #c9cedb;
      font: 500 0.906rem var(--font-body);
      text-align: left;
      text-decoration: none;
      cursor: pointer;
    }
    .nav-link:hover {
      background: var(--bg-elev);
    }
    .nav-link.active {
      background: var(--bg-elev-2);
      color: var(--text);
      font-weight: 600;
    }
    .nav-link__icon {
      flex: none;
    }
    .nav-link__label {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .nav-tag {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.6875rem;
      font-weight: 700;
      background: rgb(255 122 122 / 0.15);
      color: #ff9c9c;
    }
    .gold-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--dust);
      box-shadow:
        0 0 0 3px rgb(247 215 116 / 0.18),
        0 0 10px var(--dust);
      flex: none;
    }
    .nav-dot {
      margin-left: auto;
    }
    .tabbar__dot {
      position: absolute;
      top: 2px;
      right: 10px;
    }
    .nav-tag--new {
      background: color-mix(in srgb, var(--dust) 15%, transparent);
      color: var(--dust);
    }

    /* Avatar con el anillo del progreso del pase. */
    .avatar {
      --p: 0%;
      position: relative;
      flex: none;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: conic-gradient(var(--dust) 0 var(--p), var(--bg-elev-3) var(--p) 100%);
    }
    .avatar > span {
      position: absolute;
      inset: 3px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: linear-gradient(150deg, #4a2e6e, #1a1230);
      font-family: var(--font-display);
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--text);
    }
    .avatar--s {
      width: 36px;
      height: 36px;
    }
    .avatar--s > span {
      inset: 2px;
      font-size: 0.85rem;
    }
    /* El icono de la app (el mismo de la PWA instalada). */
    .brand-logo {
      width: 34px;
      height: 34px;
      flex: none;
      border-radius: 10px;
      object-fit: cover;
    }
    .brand-name {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: 1rem;
      color: var(--text);
    }

    /* ── Menú lateral (móvil) ── */
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 90;
      background: rgb(4 5 8 / 0.62);
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 0.25s var(--ease-out),
        visibility 0s 0.25s;
    }
    .drawer-backdrop.open {
      opacity: 1;
      visibility: visible;
      transition: opacity 0.25s var(--ease-out);
    }
    .drawer {
      position: fixed;
      inset: 0 auto 0 0;
      z-index: 91;
      width: min(86vw, 304px);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: calc(14px + env(safe-area-inset-top)) 14px calc(24px + env(safe-area-inset-bottom));
      background: #0f121a;
      box-shadow:
        1px 0 0 var(--border-soft),
        24px 0 60px rgb(0 0 0 / 0.6);
      transform: translateX(-105%);
      visibility: hidden;
      transition:
        transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1),
        visibility 0s 0.32s;
      overflow-y: auto;
    }
    .drawer.open {
      transform: none;
      visibility: visible;
      transition: transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .drawer__head {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 6px 4px;
    }
    .drawer__who {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .drawer__who strong {
      font-size: 1rem;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .drawer__title {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--dust);
    }
    .drawer__close {
      flex: none;
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 12px;
      background: var(--bg-elev-2);
      color: var(--text);
      cursor: pointer;
    }
    .drawer__stats {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .drawer__stats > div {
      display: flex;
      flex-direction: column;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--bg-elev);
    }
    .drawer__stats .num {
      font-size: 0.875rem;
    }
    .drawer__stats span:last-child {
      font-size: 0.6875rem;
      color: var(--text-dim);
    }

    /* ── Carril (ordenador) ── */
    .rail {
      display: none;
    }

    @media (prefers-reduced-motion: reduce) {
      .drawer,
      .drawer-backdrop,
      .tabbar {
        transition: none;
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

    /* Escritorio: carril fijo de 240 px a la izquierda con los grupos y el usuario abajo. */
    @media (min-width: 1024px) {
      .offline,
      .notice,
      .app-main {
        margin-left: var(--rail-w);
      }
      .topbar,
      .tabbar,
      .drawer,
      .drawer-backdrop {
        display: none;
      }
      .rail {
        position: fixed;
        inset: 0 auto 0 0;
        z-index: 50;
        width: var(--rail-w);
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 28px 14px;
        background: #0d1017;
        box-shadow: inset -1px 0 0 var(--border-soft);
        overflow-y: auto;
      }
      .rail .nav-link {
        min-height: 40px;
        font-size: 0.875rem;
        color: var(--text-dim);
      }
      .rail .nav-link.active {
        color: var(--text);
      }
      .rail .nav-group__title {
        padding: 4px 12px;
      }
      .rail__brand {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 10px;
        margin-bottom: 14px;
        text-decoration: none;
      }
      .rail__user {
        margin-top: auto;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px;
        border-radius: 14px;
        background: var(--bg-elev);
        color: var(--text);
        text-decoration: none;
      }
      .rail__user-text {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .rail__user-text strong {
        font-size: 0.8125rem;
      }
      .rail__user-text .num {
        font-size: 0.6875rem;
        color: var(--text-dim);
      }
      .app-main {
        padding-bottom: 0;
      }
      /* Apertura y login: sin carril, a pantalla completa. */
      :host(.immersive) .rail {
        display: none;
      }
      :host(.immersive) .app-main,
      :host(.immersive) .notice,
      :host(.immersive) .offline {
        margin-left: 0;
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
  protected readonly grading = inject(GradingService);
  private readonly hitBoosts = inject(HitBoostsService);
  private readonly legoBuilds = inject(LegoBuildsService);
  protected readonly missions = inject(MissionsService);

  /** «Ver mis tasaciones» desde el revelado global: inventario → Tasadas. */
  protected gradingList(): void {
    this.grading.closeReveal();
    void this.router.navigate(['/inventario'], { queryParams: { ver: 'tasadas' } });
  }
  private readonly auth = inject(AuthService);

  private readonly collection = inject(CollectionService);
  private readonly trades = inject(TradeService);

  /**
   * Secciones de la app (rediseño v2). Cada una dice en qué grupo del menú va y si es pestaña del móvil (`tab`).
   * Para añadir una sección, añádela aquí: sale en el menú, en el carril y (si tiene `tab`) en la barra.
   */
  protected readonly navItems = computed((): NavItem[] => {
    const social = this.socialEnabled;
    const pending = social ? this.trades.incomingPending() : 0;
    const claimable = this.season.claimable().length;
    const missionsReady = this.missions.claimableCount();
    const spinReady = this.gamble.freeReady();
    const items: NavItem[] = [
      { label: 'Juegos', icon: ICONS.games, group: 'play', path: '/', exact: true, tab: 1, ...(spinReady ? { dot: ', tirada gratis lista' } : {}) },
      { label: 'Inventario', icon: ICONS.inv, group: 'play', path: '/inventario', tab: 2 },
      { label: 'Buscar cartas', icon: ICONS.search, group: 'play', path: '/buscar' },
      { label: 'Contratos', icon: ICONS.contract, group: 'play', path: '/contratos' },
      { label: 'Gambling', icon: ICONS.wheel, group: 'play', path: '/gambling', ...(spinReady ? { dot: ': tirada gratis lista' } : {}) },
    ];
    // Vitrina (08-12-2026): sets de LEGO montados y lo que vaya entrando; para todos desde la v3 (10-12-2026).
    items.splice(2, 0, { label: 'Vitrina', icon: ICONS.shelf, group: 'play', path: '/vitrina' });
    if (social) {
      items.push(
        { label: 'Social', icon: ICONS.social, group: 'community', path: '/social', tab: 3, badge: pending, notTabs: ['cambios', 'duelos', 'mercadillo'] },
        {
          label: 'Cambios',
          icon: ICONS.trade,
          group: 'community',
          path: '/social',
          query: { tab: 'cambios' },
          ...(pending ? { tag: { text: String(pending), sr: ' por responder', kind: 'alert' as const } } : {}),
        },
        { label: 'Duelos', icon: ICONS.duel, group: 'community', path: '/social', query: { tab: 'duelos' } },
        { label: 'Mercadillo', icon: ICONS.market, group: 'community', path: '/social', query: { tab: 'mercadillo' } },
      );
    }
    items.push(
      {
        label: 'Pase de temporada',
        icon: ICONS.pass,
        group: 'progress',
        path: '/temporada',
        // Sin Social (demo), el pase ocupa su pestaña.
        ...(social ? {} : { tab: 3 }),
        ...(claimable ? { tag: { text: 'Nivel', sr: `: ${claimable === 1 ? '1 premio' : claimable + ' premios'} por reclamar`, kind: 'new' as const } } : {}),
      },
      {
        label: 'Misiones',
        icon: ICONS.mission,
        group: 'progress',
        path: '/misiones',
        ...(missionsReady ? { tag: { text: String(missionsReady), sr: ' premios de misiones por reclamar', kind: 'alert' as const } } : {}),
      },
      { label: 'Tienda', icon: ICONS.shop, group: 'progress', path: '/tienda' },
      { label: 'Perfil', icon: ICONS.user, group: 'progress', path: '/perfil', tab: 4 },
      { label: 'Ajustes', icon: ICONS.cog, group: 'more', path: '/ajustes' },
    );
    if (this.auth.isAdmin()) items.push({ label: 'Admin', icon: ICONS.admin, group: 'more', path: '/admin' });
    if (this.demo) items.push({ label: 'Salir de la demo', icon: ICONS.out, group: 'more', action: 'exit-demo' });
    else if (this.auth.enabled) items.push({ label: 'Cerrar sesión', icon: ICONS.out, group: 'more', action: 'logout' });
    return items;
  });

  protected readonly groups = computed((): NavGroup[] =>
    (['play', 'community', 'progress', 'more'] as const)
      .map((id) => ({ id, label: GROUP_LABEL[id], items: this.navItems().filter((i) => i.group === id) }))
      .filter((g) => g.items.length > 0),
  );

  /** Pestañas del móvil (Juegos · Inventario · Social, o Pase sin cuenta · Perfil). */
  protected readonly tabs = computed(() =>
    this.navItems()
      .filter((i) => i.tab)
      .sort((a, b) => a.tab! - b.tab!)
      .map((i) => (i.path === '/temporada' ? { ...i, label: 'Pase' } : i)),
  );

  /** URL actual (para las entradas con `notTabs`). */
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** En Misiones no hace falta el aviso flotante de misión completada. */
  protected readonly onMissions = computed(() => this.currentUrl().startsWith('/misiones'));
  /** Social: marcada en /social salvo con una pestaña que tiene su propia entrada (Cambios, Duelos, Mercadillo). */
  protected activeExcept(item: NavItem): boolean {
    const url = new URL(this.currentUrl(), 'http://x');
    if (url.pathname !== item.path) return false;
    return !item.notTabs?.includes(url.searchParams.get('tab') ?? '');
  }

  /** Enlaces con query (Cambios, Duelos): activos solo con esa misma query. */
  protected readonly exactWithQuery: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'exact',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  /** Inicio: activo solo en "/", sin mirar la query (p. ej. `?demo=1`). */
  protected readonly exactPath: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };
  protected readonly subsetPath: IsActiveMatchOptions = { paths: 'subset', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };

  // ── Datos del jugador (cabecera del menú y carril) ──
  protected readonly dust = computed(() => this.collection.wallet().dust.toLocaleString('es-ES'));
  protected readonly userName = computed(() => this.auth.username() ?? (this.demo ? 'Invitado' : 'Tú'));
  protected readonly initial = computed(() => this.userName().charAt(0).toUpperCase());
  protected readonly seasonTitle = computed(() => this.season.title() ?? 'Coleccionista');
  /** Progreso del nivel del pase (anillo del avatar). */
  protected readonly seasonPct = computed(() => {
    const i = this.season.info();
    return i.need ? Math.min(100, Math.round((i.into / i.need) * 100)) : 0;
  });
  protected readonly streak = this.season.streak;

  /** Nombre de la sección si es una pantalla principal (`data.main` de la ruta): ahí sale la barra de arriba. */
  protected readonly mainTitle = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => {
        let r: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
        let title: string | null = null;
        while (r) {
          title = (r.data['main'] as string | undefined) ?? title;
          r = r.firstChild;
        }
        return title;
      }),
    ),
    { initialValue: null },
  );

  // ── Menú lateral ──
  protected readonly menuOpen = signal(false);

  protected openMenu(): void {
    this.menuOpen.set(true);
    // El foco entra en el menú (teclado y lectores de pantalla).
    setTimeout(() => this.doc.querySelector<HTMLElement>('#app-drawer .drawer__close')?.focus(), 50);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected async run(action: NavAction): Promise<void> {
    this.closeMenu();
    if (action === 'exit-demo') return this.exitDemo();
    await this.auth.signOut();
    // Recarga completa para vaciar la colección en memoria.
    this.doc.defaultView?.location.assign('/login');
  }

  /** Hay un cambio de pantalla que tarda (>150 ms: descargar la página o esperar a un guard). */
  protected readonly navigating = signal(false);

  private readonly socialAlerts = inject(SocialAlertsService);
  private readonly push = inject(PushService);
  private readonly gamble = inject(GambleService);

  /** Los avisos grandes (nivel, tasación lista, misión, colección subida) se van solos: así no se quedan fijos ni se tapan. */
  private autoDismiss<T>(notice: () => T | null | undefined, dismiss: () => void, ms = 7000): void {
    effect((onCleanup) => {
      if (!notice()) return;
      const t = setTimeout(dismiss, ms);
      onCleanup(() => clearTimeout(t));
    });
  }

  constructor() {
    // Solo cuentan mientras se ven (en un sobre se esconden y salen al terminar).
    this.autoDismiss(() => !this.immersive() && this.season.notice(), () => this.season.dismissNotice());
    this.autoDismiss(() => !this.immersive() && !this.season.notice() && this.grading.notice(), () => this.grading.dismissNotice());
    this.autoDismiss(
      () => !this.immersive() && !this.season.notice() && !this.grading.notice() && !this.onMissions() && this.missions.notice(),
      () => this.missions.dismissNotice(),
      5000, // Las misiones saltan a menudo: este aviso dura menos.
    );
    this.autoDismiss(() => this.importNotice.result(), () => this.importNotice.result.set(null));
    let navTimer: ReturnType<typeof setTimeout> | null = null;
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) {
        if (navTimer) clearTimeout(navTimer);
        navTimer = setTimeout(() => this.navigating.set(true), 150);
      } else if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) {
        if (navTimer) clearTimeout(navTimer);
        navTimer = null;
        this.navigating.set(false);
      }
    });
    // El pase se carga en cuanto hay sesión (o en local): así el aviso de nivel sale estés donde estés.
    void this.auth
      .whenReady()
      .then(() => {
        if (this.auth.enabled && !this.auth.user()) return;
        void this.season.load();
        // Tasaciones: para avisar de las que quedan listas estés donde estés.
        if (this.grading.available()) this.grading.ensureLoaded();
        this.hitBoosts.start();
        // Montajes de LEGO: junta lo del dispositivo con la cuenta.
        this.legoBuilds.start();
        // Misiones: el catálogo de lo empezado se carga sin prisa (está en caché del service worker), para el contador
        // del menú y el aviso de «¡Misión completada!» al abrir sobres.
        setTimeout(() => void this.missions.ensureLoaded(), 8000);
        // Ruleta: para el punto dorado de la tirada gratis (menú y pestaña Juegos).
        setTimeout(() => void this.gamble.ensureLoaded().catch(() => undefined), 3000);
        // Contador de cambios por responder (pestaña Social y "Cambios" del menú).
        if (this.socialEnabled) void this.trades.load().catch(() => undefined);
        // Avisos de Social en tiempo real (cambios, duelos, ventas del mercadillo) estés donde estés.
        if (this.socialEnabled) void this.socialAlerts.start().catch(() => undefined);
        // Avisos al móvil: vuelve a guardar la suscripción de este dispositivo (si el permiso está dado).
        setTimeout(() => void this.push.sync(), 4000);
      })
      .catch(() => undefined);
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.menuOpen.set(false));
    this.updates.start();
    inject(ZoomGuardService).start();
    inject(WheelScrollService).start();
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
