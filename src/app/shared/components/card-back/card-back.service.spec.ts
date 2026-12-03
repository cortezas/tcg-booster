import { TestBed } from '@angular/core/testing';

import { backVariant } from './card-back.component';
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
    expect(CardBackService.path('one-piece')).toBe('backs/one-piece.jpg');
    expect(CardBackService.path('one-piece-leader')).toBe('backs/one-piece-leader.jpg');
  });

  it('los líderes de One Piece piden el dorso rojo; el resto, el normal', () => {
    expect(backVariant({ supertype: 'Leader' })).toBe('leader');
    expect(backVariant({ supertype: 'Marvel' })).toBe('marvel');
    expect(backVariant({ supertype: 'DC' })).toBe('dc');
    expect(backVariant({ supertype: 'Superstar', landscape: true })).toBe('h');
    expect(backVariant({ supertype: 'Character' })).toBeNull();
    expect(backVariant({ supertype: 'Pokémon' })).toBeNull();
  });

  it('si no existe la variante ni el del juego, no hay imagen (dorso TB)', async () => {
    const backs = TestBed.inject(CardBackService);
    await backs.preload('juego-x');
    await backs.preload('juego-x-leader');
    expect(backs.url('juego-x', 'leader')).toBeNull();
  });
});
