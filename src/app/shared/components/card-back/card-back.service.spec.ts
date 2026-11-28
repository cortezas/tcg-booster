import { TestBed } from '@angular/core/testing';

import { CardBackService } from './card-back.service';

describe('CardBackService', () => {
  it('sin imagen del juego usa el dorso TB (url null) y no reintenta', async () => {
    const backs = TestBed.inject(CardBackService);
    const first = backs.preload('juego-que-no-existe');
    expect(await first).toBeFalse();
    expect(backs.preload('juego-que-no-existe')).toBe(first);
    expect(backs.url('juego-que-no-existe')).toBeNull();
    expect(backs.url(undefined)).toBeNull();
  });

  it('construye la ruta pública por juego', () => {
    expect(CardBackService.path('one-piece')).toBe('backs/one-piece.png');
  });
});
