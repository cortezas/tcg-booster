import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Barra de progreso: perla en curso, dorada al completar. */
@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.lg]': "size() === 'lg'" },
  template: `
    <div
      class="bar"
      role="progressbar"
      [attr.aria-valuenow]="percent()"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-label]="label()"
    >
      <div class="bar__fill" [style.width.%]="percent()" [class.complete]="percent() >= 100"></div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .bar {
      height: 6px;
      border-radius: 999px;
      background: var(--bg-elev-3);
      overflow: hidden;
    }
    :host(.lg) .bar {
      height: 10px;
    }
    .bar__fill {
      height: 100%;
      border-radius: inherit;
      background: var(--accent);
      transition: width 0.6s var(--ease-out);
    }
    .bar__fill.complete {
      background: var(--complete);
    }
  `,
})
export class ProgressBarComponent {
  readonly value = input.required<number>();
  readonly max = input.required<number>();
  readonly size = input<'md' | 'lg'>('md');
  readonly label = input<string>('Progreso');
  readonly percent = computed(() =>
    this.max() > 0 ? Math.min(100, Math.round((this.value() / this.max()) * 1000) / 10) : 0,
  );
}
