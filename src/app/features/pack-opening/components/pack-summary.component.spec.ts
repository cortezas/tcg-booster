import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CollectionService } from '../../../core/collection/collection.service';
import { APP_CONFIG } from '../../../core/config/app-config';
import { CatalogService } from '../../../core/data/catalog.service';
import { CardInfoService } from '../../../core/data/card-info.service';
import { SeasonService } from '../../../core/economy/season.service';
import { SocialExtrasService } from '../../../core/social/extras.service';
import { SocialService } from '../../../core/social/social.service';

import { Card, RarityTier } from '../../../core/models';
import { PackSummaryComponent } from './pack-summary.component';
import { RevealItem } from './reveal-item';

function item(n: number, tier: RarityTier, isNew = false, reverse = false): RevealItem {
  const card: Card = {
    id: `c${n}`,
    expansionId: 'e',
    number: String(n),
    name: `Carta ${n}`,
    rarity: 'Common',
    imageSmall: '',
    imageLarge: '',
    supertype: 'Pokémon',
  };
  return { pulled: { card, tier, reverse, slotIndex: 0 }, isNew };
}

describe('PackSummaryComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: CollectionService, useValue: { entries: signal(new Map()), favorites: signal(new Set()), wishlist: signal(new Set()), golden: signal(new Map()), wallet: signal({ dust: 0, crafted: 0, dusted: 0 }), gradingAvailable: () => false } },
        { provide: CardInfoService, useValue: { details: () => Promise.resolve(null), prices: () => Promise.resolve(null) } },
        { provide: SeasonService, useValue: { items: signal([]) } },
        { provide: SocialExtrasService, useValue: { enabled: false, binder: signal([]) } },
        { provide: SocialService, useValue: { enabled: false } },
        { provide: CatalogService, useValue: { forget: () => undefined, game: () => undefined } },
        // El detalle de carta usa AuthService (subir imagen solo admin): sin Supabase en el test.
        { provide: APP_CONFIG, useValue: { collectionBackend: 'indexeddb', supabase: { url: '', anonKey: '' }, auth: { usernameDomain: 'x' } } },
      ],
    });
  });

  function render(items: RevealItem[], packs: number) {
    const fixture = TestBed.createComponent(PackSummaryComponent);
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('packs', packs);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('un sobre: muestra todas y "Abrir otro sobre"', () => {
    const el = render([item(1, 'common'), item(2, 'holo', true, true)], 1);
    expect(el.querySelectorAll('.cell').length).toBe(2);
    expect(el.querySelector('.reverse-tag')).not.toBeNull();
    expect(el.querySelector('.btn--primary')!.textContent!.trim()).toBe('Abrir otro sobre');
  });

  it('al tocar una carta se abre en grande y se cierra con la X', () => {
    const fixture = TestBed.createComponent(PackSummaryComponent);
    fixture.componentRef.setInput('items', [item(1, 'common'), item(2, 'special', true)]);
    fixture.componentRef.setInput('gameId', 'pokemon');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('.cell') as HTMLElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-card-detail h1')?.textContent?.trim()).toBe('Carta 2');
    (el.querySelector('app-card-detail .close-x') as HTMLElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-card-detail')).toBeNull();
  });

  it('tanda: 15 mejores, el resto contado y la mejor primero', () => {
    const items = Array.from({ length: 50 }, (_, i) => item(i, i === 37 ? 'hyper' : 'common', i % 7 === 0));
    const el = render(items, 5);
    expect(el.querySelectorAll('.cell').length).toBe(15);
    expect(el.querySelector('.more')!.textContent).toContain('35');
    expect(el.querySelector('.cell.is-best .cell__name')!.textContent).toBe('Carta 37');
    expect(el.querySelector('.eyebrow')!.textContent).toContain('5 sobres');
    expect(el.querySelector('.btn--primary')!.textContent!.trim()).toBe('Abrir otros 5');
  });
});
