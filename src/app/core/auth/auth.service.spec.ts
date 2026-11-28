import { TestBed } from '@angular/core/testing';

import { APP_CONFIG, AppConfig } from '../config/app-config';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const config: AppConfig = {
    collectionBackend: 'indexeddb',
    supabase: { url: '', anonKey: '' },
    auth: { usernameDomain: 'tcg-booster.app' },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: APP_CONFIG, useValue: config }] });
  });

  it('sin Supabase no exige login', async () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.enabled).toBeFalse();
    expect(auth.ready()).toBeTrue();
    await expectAsync(auth.whenReady()).toBeResolved();
  });

  it('convierte el usuario en email (sin tildes ni espacios)', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.toEmail(' Raúl ')).toBe('raul@tcg-booster.app');
    expect(auth.toEmail('pepe@gmail.com')).toBe('pepe@gmail.com');
  });
});
