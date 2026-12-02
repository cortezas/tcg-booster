import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { FeedbackService } from '../../../shared/services/feedback.service';
import { PackSealComponent, SEAL_HOLD_MS } from './pack-seal.component';

describe('PackSealComponent (sobre premium)', () => {
  let now = 0;
  let frames: FrameRequestCallback[] = [];

  beforeEach(() => {
    now = 0;
    frames = [];
    spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => (frames.push(cb), frames.length));
    spyOn(window, 'cancelAnimationFrame').and.callFake(() => (frames = []));
    spyOn(performance, 'now').and.callFake(() => now);
    TestBed.configureTestingModule({ providers: [{ provide: FeedbackService, useValue: { tear: () => {} } }] });
  });

  /** Avanza el reloj y ejecuta los fotogramas pendientes. */
  function advance(ms: number): void {
    for (let t = 0; t < ms; t += 16) {
      now += 16;
      const run = frames;
      frames = [];
      run.forEach((cb) => cb(now));
    }
  }

  it('hay que mantenerlo: si se suelta antes se recompone; al completar se rompe y abre', fakeAsync(() => {
    const fixture = TestBed.createComponent(PackSealComponent);
    fixture.detectChanges();
    const cmp = fixture.componentInstance as unknown as { start(): void; stop(): void; hold(): number; broken(): boolean };
    let started = 0;
    let opened = 0;
    fixture.componentInstance.started.subscribe(() => started++);
    fixture.componentInstance.opened.subscribe(() => opened++);

    cmp.start();
    advance(SEAL_HOLD_MS / 2);
    expect(cmp.hold()).toBeGreaterThan(0.3);
    expect(started).toBe(1);
    cmp.stop();
    advance(SEAL_HOLD_MS);
    expect(cmp.hold()).toBe(0);
    expect(cmp.broken()).toBeFalse();

    cmp.start();
    advance(SEAL_HOLD_MS + 50);
    expect(cmp.broken()).toBeTrue();
    expect(started).toBe(1);
    tick(800);
    expect(opened).toBe(1);
  }));
});
