import { TestBed } from '@angular/core/testing';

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
