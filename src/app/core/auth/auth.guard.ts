import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { isDemoTestGames } from '../config/demo-mode';
import { GAMES } from '../data/games';
import { AuthService } from './auth.service';

/** Exige sesión cuando Supabase está activo. En modo local deja pasar siempre. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  if (!auth.enabled) return true;
  const router = inject(Router);
  try {
    await auth.whenReady();
  } catch {
    return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  }
  return auth.user() ? true : router.createUrlTree(['/login'], { queryParams: { next: state.url } });
};

/** Social solo existe con Supabase (en local no hay amigos): si no, al inicio. */
export const socialGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.enabled ? true : inject(Router).createUrlTree(['/']);
};

/** Solo el administrador (con Supabase activo). El resto vuelve al inicio. */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const home = inject(Router).createUrlTree(['/']);
  if (!auth.enabled) return home;
  await auth.whenReady().catch(() => undefined);
  return auth.isAdmin() ? true : home;
};

/** Solo el admin (o la demo de pruebas, que ve los juegos en pruebas); el resto vuelve al inicio. */
async function adminOrTestDemo(): Promise<true | ReturnType<Router['createUrlTree']>> {
  if (isDemoTestGames()) return true;
  const auth = inject(AuthService);
  const home = inject(Router).createUrlTree(['/']);
  if (!auth.enabled) return home;
  await auth.whenReady().catch(() => undefined);
  return auth.isAdmin() ? true : home;
}

/** Juegos en pruebas (`adminOnly`): solo el admin entra; el resto vuelve al inicio. */
export const gameGuard: CanActivateFn = (route) => {
  const game = GAMES.find((g) => g.id === route.paramMap.get('gameId'));
  return game?.adminOnly ? adminOrTestDemo() : true;
};

/** Pantallas de juegos en pruebas o de pruebas (Vitrina, montar LEGO, piezas…): como `gameGuard`. */
export const testGuard: CanActivateFn = () => adminOrTestDemo();

/** La pantalla de login no tiene sentido con sesión iniciada (o sin Supabase). */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  if (!auth.enabled) return inject(Router).createUrlTree(['/']);
  await auth.whenReady().catch(() => undefined);
  return auth.user() ? inject(Router).createUrlTree(['/']) : true;
};
