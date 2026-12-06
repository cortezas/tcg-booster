import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { Card, RarityTier } from '../../../core/models';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { CHARGE_MS, RevealItem } from './reveal-item';
import { RevealStackComponent } from './reveal-stack.component';

function item(n: number, tier: RarityTier, rarity = 'Common'): RevealItem {
  const card: Card = {
    id: `c${n}`,
    expansionId: 'e',
    number: String(n),
    name: `Carta ${n}`,
    rarity,
    imageSmall: '',
    imageLarge: '',
    supertype: 'Pokémon',
  };
  return { pulled: { card, tier, reverse: false, slotIndex: 0 }, isNew: false };
}

describe('RevealStackComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: FeedbackService, useValue: { tick: () => {}, charge: () => {}, reveal: () => {}, song: () => {}, stopSong: () => {} } }],
    });
  });

  function render(items: RevealItem[]) {
    const fixture = TestBed.createComponent(RevealStackComponent);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('avisa de que la carta de debajo es buena, escalonado y sin decir la rareza', () => {
    const special = render([item(1, 'common'), item(2, 'special', 'Special Illustration Rare')]);
    expect(special.el.querySelector('.slot.is-next-hit')).not.toBeNull();
    expect(special.el.querySelector('.caption__hint')?.textContent).toContain('Algo brilla mucho debajo');
    const ultra = render([item(1, 'common'), item(2, 'ultra', 'Ultra Rare')]);
    expect(ultra.el.querySelector('.caption__hint')?.textContent?.trim()).toBe('Algo brilla debajo…');
    // La de debajo lleva su capa de preaviso (detrás de la carta).
    expect(ultra.el.querySelector('.slot.is-next-hit app-rarity-fx[data-layer="back"]')).not.toBeNull();
  });

  it('la carta boca abajo lleva su preaviso y al cargar su animación', fakeAsync(() => {
    const { fixture, el } = render([item(1, 'ultra', 'Ultra Rare')]);
    expect(el.querySelector('.slot.is-current app-rarity-fx[data-layer="back"]')).not.toBeNull();
    (fixture.componentInstance as unknown as { tap(): void }).tap();
    fixture.detectChanges();
    expect((el.querySelector('.slot.is-current') as HTMLElement).dataset['charge']).toBe('beat');
    tick(CHARGE_MS.ultra);
    fixture.detectChanges();
    expect((el.querySelector('.entry') as HTMLElement).dataset['entry']).toBe('slam');
    tick(5000);
  }));

  it('al revelar una carta buena muestra su rótulo en español y hace temblar la pila', fakeAsync(() => {
    const { fixture, el } = render([item(1, 'hyper', 'Hyper Rare')]);
    (fixture.componentInstance as unknown as { tap(): void }).tap();
    tick(CHARGE_MS.hyper);
    fixture.detectChanges();
    const text = el.querySelector('.hit-banner')?.textContent?.trim() ?? '';
    expect(text.length).toBeGreaterThan(0);
    expect(text).toBe(text.toUpperCase());
    expect(text).not.toContain('¡');
    expect(el.querySelector('.stack.is-shaking')).not.toBeNull();
    tick(3000);
    fixture.detectChanges();
    expect(el.querySelector('.hit-banner')).toBeNull();
  }));

  it('las comunes no muestran rótulo', fakeAsync(() => {
    const { fixture, el } = render([item(1, 'common'), item(2, 'common')]);
    (fixture.componentInstance as unknown as { tap(): void }).tap();
    tick(500);
    fixture.detectChanges();
    expect(el.querySelector('.hit-banner')).toBeNull();
  }));

  it('al saltar a la buena no deja la carta anterior pintada encima de ella', () => {
    const { fixture, el } = render([
      item(1, 'common'),
      item(2, 'common'),
      item(3, 'common'),
      item(4, 'common'),
      item(5, 'special', 'Special Illustration Rare'),
    ]);
    (fixture.componentInstance as unknown as { skip(): void }).skip();
    fixture.detectChanges();
    const slots = [...el.querySelectorAll<HTMLElement>('.slot')];
    expect(slots.length).toBe(1);
    expect(slots[0].classList).toContain('is-current');
    expect(slots[0].dataset['tier']).toBe('special');
  });
});
