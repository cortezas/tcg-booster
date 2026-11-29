import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { App } from './app';
import { APP_CONFIG, AppConfig } from './core/config/app-config';

function config(supabase: boolean): AppConfig {
  return {
    collectionBackend: supabase ? 'supabase' : 'indexeddb',
    supabase: supabase ? { url: 'https://x.supabase.co', anonKey: 'k' } : { url: '', anonKey: '' },
    auth: { usernameDomain: 'tcg-booster.app' },
  };
}

describe('App', () => {
  function tabs(supabase: boolean): string[] {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideServiceWorker('ngsw-worker.js', { enabled: false }),
        { provide: APP_CONFIG, useValue: config(supabase) },
      ],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return [...el.querySelectorAll('.tabbar a')].map((a) => a.textContent!.trim());
  }

  it('en local: Juegos, Buscar y Estadísticas', () => {
    expect(tabs(false)).toEqual(['Juegos', 'Buscar', 'Estadísticas']);
  });

  it('con Supabase añade la pestaña Social', () => {
    expect(tabs(true)).toEqual(['Juegos', 'Social', 'Buscar', 'Estadísticas']);
  });
});
