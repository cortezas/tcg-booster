import { TestBed } from '@angular/core/testing';

import { RARITY_TIER_ORDER } from '../../core/models';
import { FeedbackService, VIBRATION } from './feedback.service';

describe('FeedbackService', () => {
  beforeEach(() => localStorage.removeItem('tb-feedback'));
  afterEach(() => localStorage.removeItem('tb-feedback'));

  it('guarda las preferencias del dispositivo', () => {
    const a = TestBed.inject(FeedbackService);
    a.setSound(false);
    a.setVibration(false);
    expect(JSON.parse(localStorage.getItem('tb-feedback')!)).toEqual({ sound: false, vibration: false });

    TestBed.resetTestingModule();
    const b = TestBed.inject(FeedbackService);
    expect(b.sound()).toBeFalse();
    expect(b.vibration()).toBeFalse();
  });

  it('la vibración es más larga cuanto más rara es la carta', () => {
    const total = (p: number | number[]) => (Array.isArray(p) ? p.reduce((s, v) => s + v, 0) : p);
    const totals = RARITY_TIER_ORDER.map((t) => total(VIBRATION[t]));
    for (let i = 1; i < totals.length; i++) expect(totals[i]).toBeGreaterThanOrEqual(totals[i - 1]);
    expect(totals[0]).toBe(0);
  });

  it('con el sonido apagado no crea AudioContext ni falla', () => {
    const fb = TestBed.inject(FeedbackService);
    fb.setSound(false);
    expect(() => {
      fb.tear();
      fb.tick();
      fb.charge('hyper', 1000);
      fb.reveal('hyper');
    }).not.toThrow();
  });
});
