import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-games-list-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <header class="page-header"><h1>TCG Booster</h1></header>
      <p class="muted">Elige un juego para empezar.</p>
    </section>
  `,
})
export class GamesListPage {}
