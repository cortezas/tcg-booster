import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Cabecera plegable de un grupo (fase 13), 44 px: chevron, nombre, nº y a la derecha un dato (juego · tu %). */
@Component({
  selector: 'app-group-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="grp-h" [attr.aria-expanded]="open()" (click)="toggle.emit()">
      <svg class="chev" [class.on]="open()" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      <b class="t">{{ title() }}</b>
      <span class="n num">{{ count() }}</span>
      @if (meta()) { <span class="m">{{ meta() }}</span> }
    </button>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .grp-h {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-height: 44px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--text);
      text-align: left;
      cursor: pointer;

      &:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 2px;
        border-radius: 8px;
      }
    }
    .chev {
      flex: none;
      color: var(--text-faint);
      transition: transform var(--dur-2) var(--ease-out);

      &.on {
        transform: rotate(90deg);
      }
    }
    .t {
      font-size: 15px;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;

      @media (max-width: 1023px) {
        font-size: 14px;
      }
    }
    .n {
      font-size: 12px;
      color: var(--text-faint);
    }
    .m {
      margin-left: auto;
      font-size: 12px;
      color: var(--text-faint);
      white-space: nowrap;
    }
  `,
})
export class GroupHeaderComponent {
  readonly title = input.required<string>();
  readonly count = input<number | string>('');
  readonly meta = input<string | null>(null);
  readonly open = input(true);
  readonly toggle = output<void>();
}
