import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar" role="progressbar" [attr.aria-valuenow]="percent()" aria-valuemin="0" aria-valuemax="100">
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
      background: var(--bg-elev-2);
      overflow: hidden;
    }
    .bar__fill {
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, var(--accent-2), #ff7ad9);
      transition: width 0.6s ease;
    }
    .bar__fill.complete {
      background: linear-gradient(90deg, #ffe27a, var(--accent));
    }
  `,
})
export class ProgressBarComponent {
  readonly value = input.required<number>();
  readonly max = input.required<number>();
  readonly percent = computed(() =>
    this.max() > 0 ? Math.min(100, Math.round((this.value() / this.max()) * 1000) / 10) : 0,
  );
}
