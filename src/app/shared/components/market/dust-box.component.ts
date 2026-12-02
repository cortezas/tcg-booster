import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

import { dustText } from './market';

/** Tu polvo bien visible (fase 13): ✦ + cifra en mono 20 px `--dust`, borde dorado suave. `compact` para el móvil. */
@Component({
  selector: 'app-dust-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()', role: 'status', '[attr.aria-label]': "'Tienes ' + text() + ' de polvo'" },
  template: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" /></svg>
    <span class="t" aria-hidden="true">
      <b class="num">{{ text() }}</b>
      @if (!compact()) { <span class="l">tu polvo</span> }
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 16px 8px 12px;
      border-radius: 14px;
      background: var(--bg-elev);
      border: 1px solid rgb(247 215 116 / 0.25);
      color: var(--dust);
    }
    :host(.compact) {
      gap: 7px;
      padding: 6px 12px 6px 10px;
    }
    svg {
      width: 18px;
      height: 18px;
      flex: none;
    }
    .t {
      display: flex;
      flex-direction: column;
    }
    b {
      font: 700 20px/1.1 var(--font-mono);
    }
    :host(.compact) b {
      font-size: 17px;
    }
    .l {
      font-size: 11px;
      color: var(--text-faint);
    }
  `,
})
export class DustBoxComponent {
  readonly amount = input.required<number>();
  readonly compact = input(false, { transform: booleanAttribute });
  protected text(): string {
    return dustText(this.amount());
  }
}
