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
      providers: [{ provide: FeedbackService, useValue: { tick: () => {}, charge: () => {}, reveal: () => {} } }],
    });
  });

  function render(items: RevealItem[]) {
    const fixture = TestBed.createComponent(RevealStackComponent);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('avisa de que la carta de debajo es buena (anticipación)', () => {
    const { el } = render([item(1, 'common'), item(2, 'special', 'Special Illustration Rare')]);
    expect(el.querySelector('.slot.is-next-hit')).not.toBeNull();
    expect(el.querySelector('.caption__hint')?.textContent).toContain('Algo brilla debajo');
  });

  it('al revelar una carta buena muestra su rótulo en español y hace temblar la pila', fakeAsync(() => {
    const { fixture, el } = render([item(1, 'hyper', 'Hyper Rare')]);
    (fixture.componentInstance as unknown as { tap(): void }).tap();
    tick(CHARGE_MS.hyper);
    fixture.detectChanges();
    expect(el.querySelector('.hit-banner')?.textContent).toContain('¡');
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
