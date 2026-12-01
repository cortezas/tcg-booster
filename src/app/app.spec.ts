import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { App } from './app';
import { APP_CONFIG, AppConfig } from './core/config/app-config';
import { signal } from '@angular/core';
import { SeasonService } from './core/economy/season.service';

function config(supabase: boolean): AppConfig {
  return {
    collectionBackend: supabase ? 'supabase' : 'indexeddb',
    supabase: supabase ? { url: 'https://x.supabase.co', anonKey: 'k' } : { url: '', anonKey: '' },
    auth: { usernameDomain: 'tcg-booster.app' },
  };
}

describe('App', () => {
  let lastEl: HTMLElement | null = null;
  let lastFixture: { detectChanges(): void } | null = null;
  function tabs(supabase: boolean): string[] {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideServiceWorker('ngsw-worker.js', { enabled: false }),
        { provide: APP_CONFIG, useValue: config(supabase) },
        // El pase depende de la colección: en este test basta con su cara pública.
        { provide: SeasonService, useValue: { notice: signal(null), claimable: signal([]), load: () => Promise.resolve(), dismissNotice: () => undefined } },
      ],
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    lastEl = el;
    lastFixture = fixture;
    return [...el.querySelectorAll('.tabbar a')].map((a) => a.textContent!.trim());
  }

  it('en local: Juegos, Pase, Tienda, Buscar y Estadísticas', () => {
    expect(tabs(false)).toEqual(['Juegos', 'Pase', 'Tienda', 'Buscar', 'Estadísticas']);
  });

  it('el menú lateral se abre con el botón y tiene todas las secciones', () => {
    const names = tabs(false);
    const el = lastEl!;
    const drawer = el.querySelector('.drawer')!;
    expect(drawer.classList).not.toContain('open');
    (el.querySelector('.tabbar__menu') as HTMLButtonElement).click();
    lastFixture!.detectChanges();
    expect(drawer.classList).toContain('open');
    expect([...el.querySelectorAll('.drawer__label')].map((n) => n.textContent!.trim())).toEqual(names);
  });

  it('con Supabase añade la pestaña Social', () => {
    expect(tabs(true)).toEqual(['Juegos', 'Social', 'Pase', 'Tienda', 'Buscar', 'Estadísticas']);
  });
});
