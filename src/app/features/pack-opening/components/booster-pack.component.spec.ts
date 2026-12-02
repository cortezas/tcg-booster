import { TestBed } from '@angular/core/testing';

import { FeedbackService } from '../../../shared/services/feedback.service';
import { BoosterPackComponent } from './booster-pack.component';

describe('BoosterPackComponent (firma al rasgar)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: FeedbackService, useValue: { tearStep: () => {}, tear: () => {} } }],
    });
  });

  function render(hint: string, hintTier: string | null = null) {
    const fixture = TestBed.createComponent(BoosterPackComponent);
    fixture.componentRef.setInput('name', '151');
    fixture.componentRef.setInput('hint', hint);
    fixture.componentRef.setInput('hintTier', hintTier);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as { progress: { set(n: number): void }; torn: { set(v: boolean): void } };
    return { fixture, el: fixture.nativeElement as HTMLElement, tearTo: (p: number) => (cmp.progress.set(p), p >= 1 && cmp.torn.set(true), fixture.detectChanges()) };
  }

  it('sin spoiler: ni cerrado ni rasgando hay firma; al abrirlo sale la de su rareza', () => {
    const { el, tearTo } = render('hyper');
    expect(el.querySelector('app-rarity-fx')).toBeNull();
    tearTo(0.3);
    expect(el.querySelector('app-rarity-fx')).toBeNull();
    tearTo(1);
    expect(el.querySelectorAll('app-rarity-fx').length).toBe(2);
    expect(el.classList).toContain('is-fx');
  });

  it('sin nada bueno no hay firma ni al rasgar', () => {
    const { el, tearTo } = render('none');
    tearTo(0.3);
    expect(el.querySelector('app-rarity-fx')).toBeNull();
  });

  it('la numerada lleva su sello y el sobre dios oscurece la pantalla', () => {
    const serial = render('serial', 'special');
    serial.tearTo(1);
    expect(serial.el.querySelector('.pack__serial')?.textContent).toContain('/10');
    const god = render('god');
    god.tearTo(1);
    expect(god.el.querySelector('.pack__god-dim')).not.toBeNull();
  });
});
