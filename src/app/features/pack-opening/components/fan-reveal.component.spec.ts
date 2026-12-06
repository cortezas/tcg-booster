import { TestBed } from '@angular/core/testing';

import { Card, RarityTier } from '../../../core/models';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { FanRevealComponent } from './fan-reveal.component';
import { RevealItem } from './reveal-item';

function item(n: number, tier: RarityTier): RevealItem {
  const card = { id: `c${n}`, expansionId: 'e', number: String(n), name: `Carta ${n}`, rarity: 'Common', imageSmall: '', imageLarge: '', supertype: 'Pokémon' } as Card;
  return { pulled: { card, tier, reverse: false, slotIndex: 0 }, isNew: false };
}

describe('FanRevealComponent (elegir el orden)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: FeedbackService, useValue: { reveal: () => {}, song: () => {} } }] });
  });

  function render(items: RevealItem[]) {
    const fixture = TestBed.createComponent(FanRevealComponent);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('todas boca abajo e iguales: sin pista de color ni de rareza (sin spoiler)', () => {
    const { el } = render([item(1, 'common'), item(2, 'rare'), item(3, 'hyper')]);
    const cards = [...el.querySelectorAll<HTMLButtonElement>('.fan__card')];
    expect(cards.length).toBe(3);
    expect(cards.map((c) => c.dataset['omen'] ?? c.dataset['tier'])).toEqual([undefined, undefined, undefined]);
    expect(cards[2].getAttribute('aria-label')).toBe('Carta 3, boca abajo. Toca para revelarla');
  });

  it('la tocada se revela en grande; "Revelar el resto" y luego "Ver el resumen" termina', () => {
    const { fixture, el } = render([item(1, 'common'), item(2, 'ultra')]);
    let done = false;
    fixture.componentInstance.finished.subscribe(() => (done = true));
    el.querySelectorAll<HTMLButtonElement>('.fan__card')[1].click();
    fixture.detectChanges();
    expect(el.querySelector('.focus__name')?.textContent).toContain('Carta 2');
    expect(el.querySelector('.count')?.textContent).toContain('1 de 2');
    const next = el.querySelector<HTMLButtonElement>('.next')!;
    expect(next.textContent?.trim()).toBe('Revelar el resto');
    next.click();
    fixture.detectChanges();
    expect(next.textContent?.trim()).toBe('Ver el resumen');
    next.click();
    expect(done).toBeTrue();
  });
});
