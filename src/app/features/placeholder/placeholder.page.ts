import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

/** Datos de una sección que aún no existe (rediseño v2: las fases siguientes la rellenan). */
export interface PlaceholderData {
  heading: string;
  text: string;
  link?: string;
  linkText?: string;
}

@Component({
  selector: 'app-placeholder-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <div class="empty-state">
        <h1>{{ data.heading }}</h1>
        <p>{{ data.text }}</p>
        @if (data.link) {
          <a class="btn" [routerLink]="data.link">{{ data.linkText }}</a>
        }
      </div>
    </section>
  `,
})
export class PlaceholderPage {
  protected readonly data = inject(ActivatedRoute).snapshot.data as PlaceholderData;
}
