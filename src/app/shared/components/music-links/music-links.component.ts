import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { musicLinks } from '../../../core/data/vinyl';
import type { Card } from '../../../core/models';

/** Botones «Escúchalo en Spotify / YouTube / Apple Music» de un vinilo (ficha e Inspeccionar). */
@Component({
  selector: 'app-music-links',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="ml__t">Escúchalo en</span>
    <div class="ml__row">
      @for (l of links(); track l.id) {
        <a class="ml__a" [attr.data-app]="l.id" [href]="l.url" target="_blank" rel="noopener noreferrer" [attr.aria-label]="'Escuchar ' + card().name + ' en ' + l.label + ' (se abre fuera)'">
          @switch (l.id) {
            @case ('spotify') {
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="M7 9.5c3.5-1 7.5-.6 10.5 1M7.6 12.6c2.9-.8 6-.4 8.5 1M8.2 15.5c2.3-.6 4.6-.3 6.6.8" fill="none" stroke="var(--bg)" stroke-width="1.6" stroke-linecap="round" /></svg>
            }
            @case ('youtube') {
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor" /><path d="M10 9v6l5-3z" fill="var(--bg)" /></svg>
            }
            @default {
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><circle cx="6.5" cy="18" r="2.5" fill="currentColor" /><circle cx="17.5" cy="16" r="2.5" fill="currentColor" /></svg>
            }
          }
          {{ l.label }}
        </a>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .ml__t {
      color: var(--text-faint);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .ml__row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ml__a {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 0 12px;
      border: 1px solid var(--line, rgba(255, 255, 255, 0.12));
      border-radius: 999px;
      color: var(--text);
      font-size: 0.82rem;
      text-decoration: none;
      transition: border-color var(--dur-fast, 0.15s), background var(--dur-fast, 0.15s);
      svg {
        width: 16px;
        height: 16px;
        flex: none;
      }
      &[data-app='spotify'] svg { color: #1ed760; }
      &[data-app='youtube'] svg { color: #ff3b3b; }
      &[data-app='apple'] svg { color: #fa5a73; }
      &:hover {
        border-color: var(--text-dim);
        background: rgba(255, 255, 255, 0.04);
      }
      &:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 2px;
      }
    }
  `,
})
export class MusicLinksComponent {
  readonly card = input.required<Pick<Card, 'name' | 'typeLine' | 'vinyl'>>();
  protected readonly links = computed(() => musicLinks(this.card()));
}
