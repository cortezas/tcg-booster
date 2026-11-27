import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'TCG Booster',
    loadComponent: () => import('./features/games/games-list.page').then((m) => m.GamesListPage),
  },
  {
    path: 'stats',
    title: 'Estadísticas · TCG Booster',
    loadComponent: () => import('./features/stats/stats.page').then((m) => m.StatsPage),
  },
  {
    path: ':gameId',
    title: 'Expansiones · TCG Booster',
    loadComponent: () =>
      import('./features/expansions/expansions-list.page').then((m) => m.ExpansionsListPage),
  },
  {
    path: ':gameId/:expansionId',
    title: 'Colección · TCG Booster',
    loadComponent: () =>
      import('./features/collection/collection.page').then((m) => m.CollectionPage),
  },
  {
    path: ':gameId/:expansionId/open',
    title: 'Abrir sobre · TCG Booster',
    loadComponent: () =>
      import('./features/pack-opening/pack-opening.page').then((m) => m.PackOpeningPage),
  },
  { path: '**', redirectTo: '' },
];
