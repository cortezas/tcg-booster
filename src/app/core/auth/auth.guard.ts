import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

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

/** La pantalla de login no tiene sentido con sesión iniciada (o sin Supabase). */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  if (!auth.enabled) return inject(Router).createUrlTree(['/']);
  await auth.whenReady().catch(() => undefined);
  return auth.user() ? inject(Router).createUrlTree(['/']) : true;
};
