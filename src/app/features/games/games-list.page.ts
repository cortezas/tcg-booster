import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';

@Component({
  selector: 'app-games-list-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games-list.page.html',
  styleUrl: './games-list.page.scss',
})
export class GamesListPage {
  protected readonly games = inject(CatalogService).games;
}
