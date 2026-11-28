import { TestBed } from '@angular/core/testing';

import { HoloCardComponent } from './holo-card.component';

describe('HoloCardComponent', () => {
  it('pinta la placa (nombre y club) en las cartas hechas a partir de una foto', () => {
    const fixture = TestBed.createComponent(HoloCardComponent);
    fixture.componentRef.setInput('card', {
      name: 'Lamine Yamal',
      imageSmall: '',
      plate: { title: 'Lamine Yamal', sub: 'Fútbol Club Barcelona · extremo', color: '#0000FF', color2: '#FF0000' },
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.holo__plate-title')?.textContent).toContain('Lamine Yamal');
    expect(el.querySelector('.holo__plate-sub')?.textContent).toContain('Barcelona');
  });

  it('sin placa no pinta nada encima de la imagen', () => {
    const fixture = TestBed.createComponent(HoloCardComponent);
    fixture.componentRef.setInput('card', { name: 'Pikachu', imageSmall: '' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.holo__plate')).toBeNull();
  });
});
