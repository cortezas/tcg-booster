import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="app-main">
      <router-outlet />
    </main>
    <nav class="tabbar" aria-label="Navegación principal">
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
        <span class="tabbar__icon" aria-hidden="true">🃏</span>
        <span>Juegos</span>
      </a>
      <a routerLink="/stats" routerLinkActive="active">
        <span class="tabbar__icon" aria-hidden="true">📊</span>
        <span>Estadísticas</span>
      </a>
    </nav>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    .app-main {
      flex: 1;
      padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
    }
    .tabbar {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 50;
      display: flex;
      justify-content: space-around;
      height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
      padding-bottom: env(safe-area-inset-bottom);
      background: color-mix(in srgb, var(--bg) 85%, transparent);
      backdrop-filter: blur(12px);
      border-top: 1px solid var(--border);
    }
    .tabbar a {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      font-size: 0.72rem;
      color: var(--text-dim);
      text-decoration: none;
    }
    .tabbar a.active {
      color: var(--accent);
    }
    .tabbar__icon {
      font-size: 1.25rem;
    }
  `,
})
export class App {}
