import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ToastService } from '../../services/toast.service';

/** Pinta el aviso de `ToastService` (abajo en el móvil, sobre las pestañas; abajo en el centro en el ordenador). */
@Component({
  selector: 'app-toast-host',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="live" role="status" aria-live="polite">
      @if (toasts.current(); as t) {
        @for (k of [t.id]; track k) {
          <div class="toast" (click)="toasts.dismiss()">
            <span class="toast__ic" [attr.data-icon]="t.icon" aria-hidden="true">
              @switch (t.icon) {
                @case ('heart') { <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" /></svg> }
                @case ('wish') { <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z" fill="currentColor" /></svg> }
                @case ('grid') { <svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg> }
                @case ('dust') { <svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor" /></svg> }
                @case ('star') { <svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="currentColor" /></svg> }
                @case ('swap') { <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-4-4M20 16H6l4 4" /></svg> }
                @case ('trophy') { <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8" /></svg> }
                @default { <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> }
              }
            </span>
            <span class="toast__text">{{ t.text }}</span>
            @if (t.action; as a) {
              <a class="toast__go" [routerLink]="a.route" [queryParams]="a.queryParams ?? null" (click)="$event.stopPropagation(); toasts.dismiss()">{{ a.label }}</a>
            }
          </div>
        }
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      left: 0;
      right: 0;
      bottom: calc(var(--tabbar-h) + 18px + env(safe-area-inset-bottom));
      z-index: 120;
      display: flex;
      justify-content: center;
      pointer-events: none;
    }
    @media (min-width: 1024px) {
      :host {
        left: var(--rail-w);
        bottom: 28px;
      }
    }
    .toast {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      max-width: min(92vw, 440px);
      min-height: 48px;
      padding: 10px 18px 10px 12px;
      border-radius: 14px;
      background: var(--bg-elev-3);
      box-shadow:
        0 18px 40px rgb(0 0 0 / 0.55),
        inset 0 0 0 1px var(--border),
        var(--lift);
      color: var(--text);
      font-size: 14px;
      font-weight: 500;
      animation: toast-in var(--dur-3) var(--ease-out);
      cursor: default;
    }
    .toast__text {
      min-width: 0;
    }
    .toast__go {
      flex: none;
      margin-left: 4px;
      padding: 7px 12px;
      border-radius: 10px;
      background: var(--accent);
      color: var(--bg);
      font-weight: 700;
      font-size: 13px;
      text-decoration: none;
    }
    .toast__go:focus-visible {
      outline: 2px solid var(--accent-2);
      outline-offset: 2px;
    }
    .toast__ic {
      width: 28px;
      height: 28px;
      flex: none;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: var(--bg-elev);
      color: var(--text);
    }
    .toast__ic svg {
      width: 16px;
      height: 16px;
    }
    .toast__ic[data-icon='dust'],
    .toast__ic[data-icon='star'] {
      color: var(--dust);
    }
    .toast__ic[data-icon='check'] {
      color: var(--success);
    }
    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(14px) scale(0.98);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .toast {
        animation: none;
      }
    }
  `,
})
export class ToastHostComponent {
  protected readonly toasts = inject(ToastService);
}
