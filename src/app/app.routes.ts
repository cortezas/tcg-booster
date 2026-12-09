import { Routes } from '@angular/router';

import { adminGuard, authGuard, gameGuard, guestGuard, socialGuard, testGuard } from './core/auth/auth.guard';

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
        data: { main: 'Inventario' },
        loadComponent: () => import('./features/inventory/inventory.page').then((m) => m.InventoryPage),
      },
      {
        // Ajustes = el perfil colocado en su bloque de ajustes (idioma, sonido, vibración, avisos…).
        path: 'ajustes',
        title: 'Ajustes · TCG Booster',
        data: { main: 'Ajustes', section: 'ajustes' },
        loadComponent: () => import('./features/stats/stats.page').then((m) => m.StatsPage),
      },
      {
        path: 'doradas',
        title: 'Diseños de la dorada · TCG Booster',
        loadComponent: () => import('./features/golden-preview/golden-preview.page').then((m) => m.GoldenPreviewPage),
      },
      {
        path: 'piezas',
        canActivate: [testGuard],
        title: 'Piezas del rediseño · TCG Booster',
        loadComponent: () => import('./features/pieces-preview/pieces-preview.page').then((m) => m.PiecesPreviewPage),
      },
      {
        path: 'armas',
        canActivate: [testGuard],
        title: 'Piezas de las cajas de armas · TCG Booster',
        loadComponent: () => import('./features/cs2-preview/cs2-preview.page').then((m) => m.Cs2PreviewPage),
      },
      // LEGO: montar un set en 3D (con todas sus bolsas) y la vitrina (sets montados; luego más cosas).
      { path: 'bloques', redirectTo: 'vitrina' },
      {
        path: 'montar/:set',
        canActivate: [testGuard],
        title: 'Montar · TCG Booster',
        loadComponent: () => import('./features/bloques/bloques.page').then((m) => m.BloquesPage),
      },
      {
        path: 'vitrina',
        canActivate: [testGuard],
        title: 'Vitrina · TCG Booster',
        data: { main: 'Vitrina' },
        loadComponent: () => import('./features/vitrina/vitrina.page').then((m) => m.VitrinaPage),
      },
      {
        path: 'tasacion',
        canActivate: [testGuard],
        title: 'Funda tasada · TCG Booster',
        loadComponent: () => import('./features/grading-preview/grading-preview.page').then((m) => m.GradingPreviewPage),
      },
      {
        path: 'efectos',
        canActivate: [testGuard],
        title: 'Efectos por rareza · TCG Booster',
        loadComponent: () => import('./features/pack-opening/fx-preview.page').then((m) => m.FxPreviewPage),
      },
      {
        path: 'tienda',
        data: { main: 'Tienda' },
        title: 'Tienda · TCG Booster',
        loadComponent: () => import('./features/shop/shop.page').then((m) => m.ShopPage),
      },
      {
        path: 'contratos',
        data: { main: 'Contratos' },
        title: 'Contratos · TCG Booster',
        loadComponent: () => import('./features/contracts/contracts.page').then((m) => m.ContractsPage),
      },
      {
        path: 'gambling',
        data: { main: 'Gambling' },
        title: 'Gambling · TCG Booster',
        loadComponent: () => import('./features/gamble/gamble.page').then((m) => m.GamblePage),
      },
      {
        path: 'temporada',
        data: { main: 'Pase' },
        title: 'Pase de temporada · TCG Booster',
        loadComponent: () => import('./features/season/season.page').then((m) => m.SeasonPage),
      },
      {
        path: 'misiones',
        data: { main: 'Misiones' },
        title: 'Misiones · TCG Booster',
        loadComponent: () => import('./features/missions/missions.page').then((m) => m.MissionsPage),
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
