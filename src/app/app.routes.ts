import { Routes } from '@angular/router';

import { adminGuard, authGuard, gameGuard, guestGuard, socialGuard } from './core/auth/auth.guard';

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
        data: { main: 'Juegos' },
        loadComponent: () =>
          import('./features/games/games-list.page').then((m) => m.GamesListPage),
      },
      {
        path: 'perfil',
        title: 'Perfil · TCG Booster',
        data: { main: 'Perfil' },
        loadComponent: () => import('./features/stats/stats.page').then((m) => m.StatsPage),
      },
      { path: 'stats', redirectTo: 'perfil' },
      {
        path: 'inventario',
        title: 'Inventario · TCG Booster',
        data: {
          main: 'Inventario',
          heading: 'Inventario',
          text: 'Pronto: todas tus cartas de todos los juegos en un sitio, sin entrar en cada expansión.',
          link: '/',
          linkText: 'Ir a los juegos',
        },
        loadComponent: () => import('./features/placeholder/placeholder.page').then((m) => m.PlaceholderPage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes · TCG Booster',
        data: {
          main: 'Ajustes',
          heading: 'Ajustes',
          text: 'De momento los ajustes (idioma, sonido, vibración…) están al final de tu perfil.',
          link: '/perfil',
          linkText: 'Ir al perfil',
        },
        loadComponent: () => import('./features/placeholder/placeholder.page').then((m) => m.PlaceholderPage),
      },
      {
        path: 'doradas',
        title: 'Diseños de la dorada · TCG Booster',
        loadComponent: () => import('./features/golden-preview/golden-preview.page').then((m) => m.GoldenPreviewPage),
      },
      {
        path: 'tienda',
        data: { main: 'Tienda' },
        title: 'Tienda · TCG Booster',
        loadComponent: () => import('./features/shop/shop.page').then((m) => m.ShopPage),
      },
      {
        path: 'temporada',
        data: { main: 'Pase' },
        title: 'Pase de temporada · TCG Booster',
        loadComponent: () => import('./features/season/season.page').then((m) => m.SeasonPage),
      },
      {
        path: 'buscar',
        data: { main: 'Buscar' },
        title: 'Buscar · TCG Booster',
        loadComponent: () => import('./features/search/search.page').then((m) => m.SearchPage),
      },
      {
        path: 'social',
        data: { main: 'Social' },
        title: 'Social · TCG Booster',
        canActivate: [socialGuard],
        loadComponent: () => import('./features/social/social.page').then((m) => m.SocialPage),
      },
      {
        path: 'social/:username',
        title: 'Amigo · TCG Booster',
        canActivate: [socialGuard],
        loadComponent: () => import('./features/social/friend.page').then((m) => m.FriendPage),
      },
      {
        path: 'admin',
        data: { main: 'Admin' },
        title: 'Usuarios · TCG Booster',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/admin-users.page').then((m) => m.AdminUsersPage),
      },
      {
        path: 'admin/imagenes',
        title: 'Imágenes · TCG Booster',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/admin-images.page').then((m) => m.AdminImagesPage),
      },
      {
        path: ':gameId',
        canActivate: [gameGuard],
        title: 'Expansiones · TCG Booster',
        loadComponent: () =>
          import('./features/expansions/expansions-list.page').then((m) => m.ExpansionsListPage),
      },
      {
        path: ':gameId/:expansionId',
        canActivate: [gameGuard],
        title: 'Colección · TCG Booster',
        loadComponent: () =>
          import('./features/collection/collection.page').then((m) => m.CollectionPage),
      },
      {
        path: ':gameId/:expansionId/open',
        canActivate: [gameGuard],
        title: 'Abrir sobre · TCG Booster',
        loadComponent: () =>
          import('./features/pack-opening/pack-opening.page').then((m) => m.PackOpeningPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
