import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'TCG Booster',
    loadComponent: () => import('./features/games/games-list.page').then((m) => m.GamesListPage),
  },
  { path: '**', redirectTo: '' },
];
