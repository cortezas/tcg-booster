import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { APP_CONFIG, AppConfig } from '../config/app-config';
import { adminGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('adminGuard', () => {
  const local: AppConfig = {
    collectionBackend: 'indexeddb',
    supabase: { url: '', anonKey: '' },
    auth: { usernameDomain: 'tcg-booster.app' },
  };

  function run(): Promise<boolean | UrlTree> {
    return TestBed.runInInjectionContext(
      () =>
        adminGuard({} as ActivatedRouteSnapshot, { url: '/admin' } as RouterStateSnapshot) as Promise<
          boolean | UrlTree
        >,
    );
  }

  it('sin Supabase redirige al inicio', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: APP_CONFIG, useValue: local }] });
    const result = await run();
    expect(result instanceof UrlTree).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  function withUser(role: string | undefined): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: APP_CONFIG, useValue: local },
        {
          provide: AuthService,
          useValue: {
            enabled: true,
            whenReady: () => Promise.resolve(),
            isAdmin: () => role === 'admin',
          },
        },
      ],
    });
  }

  it('deja pasar al admin', async () => {
    withUser('admin');
    expect(await run()).toBeTrue();
  });

  it('echa a quien no es admin', async () => {
    withUser(undefined);
    expect((await run()) instanceof UrlTree).toBeTrue();
  });
});
