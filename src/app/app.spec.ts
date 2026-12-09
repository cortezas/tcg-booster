import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { App } from './app';
import { APP_CONFIG, AppConfig } from './core/config/app-config';
import { SeasonService } from './core/economy/season.service';
import { CollectionService } from './core/collection/collection.service';
import { TradeService } from './core/social/trade.service';
import { EMPTY_WALLET } from './core/economy/dust';
import { MissionsService } from './core/missions/missions.service';
import { GambleService } from './core/economy/gamble.service';

function config(supabase: boolean): AppConfig {
  return {
    collectionBackend: supabase ? 'supabase' : 'indexeddb',
    supabase: supabase ? { url: 'https://x.supabase.co', anonKey: 'k' } : { url: '', anonKey: '' },
    auth: { usernameDomain: 'tcg-booster.app' },
  };
}

@Component({ template: '' })
class Blank {}

describe('App (navegación v2)', () => {
  async function render(supabase: boolean) {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: '', component: Blank, data: { main: 'Juegos' } }]),
        provideServiceWorker('ngsw-worker.js', { enabled: false }),
        { provide: APP_CONFIG, useValue: config(supabase) },
        { provide: CollectionService, useValue: { wallet: signal({ ...EMPTY_WALLET, dust: 12450 }) } },
        { provide: TradeService, useValue: { incomingPending: signal(0), load: () => Promise.resolve([]) } },
        { provide: GambleService, useValue: { freeReady: signal(false), ensureLoaded: () => Promise.resolve() } },
        { provide: MissionsService, useValue: { notice: signal(null), claimableCount: signal(0), ensureLoaded: () => Promise.resolve(), dismissNotice: () => undefined } },
        // El pase depende de la colección: en este test basta con su cara pública.
        {
          provide: SeasonService,
          useValue: {
            notice: signal(null),
            claimable: signal([]),
            info: signal({ level: 3, into: 50, need: 100, total: 1300 }),
            title: signal(null),
            streak: signal(0),
            load: () => Promise.resolve(),
            dismissNotice: () => undefined,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const text = (sel: string) => [...el.querySelectorAll(sel)].map((n) => n.textContent!.trim());
    return { fixture, el, text };
  }

  it('móvil sin cuenta: 4 pestañas, con el pase en lugar de Social', async () => {
    const { text } = await render(false);
    expect(text('.tabbar a')).toEqual(['Juegos', 'Inventario', 'Pase', 'Perfil']);
  });

  it('con cuenta: Juegos · Inventario · Social · Perfil', async () => {
    const { text } = await render(true);
    expect(text('.tabbar a')).toEqual(['Juegos', 'Inventario', 'Social', 'Perfil']);
  });

  it('el menú se abre desde la barra de arriba y agrupa las secciones', async () => {
    const { el, fixture, text } = await render(true);
    expect(text('.topbar__title')).toEqual(['Juegos']);
    const drawer = el.querySelector('.drawer')!;
    expect(drawer.classList).not.toContain('open');
    (el.querySelector('.topbar__menu') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(drawer.classList).toContain('open');
    expect(text('.drawer .nav-group__title')).toEqual(['Jugar', 'Comunidad', 'Progreso', 'Más']);
    expect(text('.drawer .nav-link__label')).toEqual([
      'Juegos', 'Inventario', 'Vitrina', 'Buscar cartas', 'Contratos', 'Gambling',
      'Social', 'Cambios', 'Duelos', 'Mercadillo',
      'Pase de temporada', 'Misiones', 'Tienda', 'Perfil',
      'Ajustes', 'Cerrar sesión',
    ]);
  });
});
