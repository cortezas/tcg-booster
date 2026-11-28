import { Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar · TCG Booster',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        title: 'TCG Booster',
        loadComponent: () =>
          import('./features/games/games-list.page').then((m) => m.GamesListPage),
      },
      {
        path: 'stats',
        title: 'Estadísticas · TCG Booster',
        loadComponent: () => import('./features/stats/stats.page').then((m) => m.StatsPage),
      },
      {
        path: 'admin',
        title: 'Usuarios · TCG Booster',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/admin-users.page').then((m) => m.AdminUsersPage),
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
    ],
  },
  { path: '**', redirectTo: '' },
];
