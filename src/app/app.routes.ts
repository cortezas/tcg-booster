import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'TCG Booster',
    loadComponent: () => import('./features/games/games-list.page').then((m) => m.GamesListPage),
  },
  {
    path: ':gameId',
    title: 'Expansiones · TCG Booster',
    loadComponent: () =>
      import('./features/expansions/expansions-list.page').then((m) => m.ExpansionsListPage),
  },
  { path: '**', redirectTo: '' },
];
