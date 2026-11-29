import { activeEvent, eventBoosts, flashbackExpansionId } from './events';
import { Expansion } from '../models';

describe('eventos', () => {
  it('fin de semana de hits y miércoles flashback', () => {
    expect(activeEvent(new Date(2026, 10, 28))?.id).toBe('hits'); // sábado
    expect(activeEvent(new Date(2026, 10, 25))?.id).toBe('flashback'); // miércoles
    expect(activeEvent(new Date(2026, 10, 24))).toBeNull(); // martes
  });

  it('la expansión flashback es antigua y la misma todo el día', () => {
    const exps = Array.from({ length: 10 }, (_, i) => ({ id: `e${i}`, releaseDate: `20${10 + i}-01-01` }) as Expansion);
    const a = flashbackExpansionId('pokemon', exps, new Date(2026, 10, 25, 9));
    const b = flashbackExpansionId('pokemon', exps, new Date(2026, 10, 25, 22));
    expect(a).toBe(b);
    expect(['e0', 'e1', 'e2', 'e3', 'e4']).toContain(a!);
    expect(eventBoosts({ id: 'flashback', title: '', text: '' }, a!, a)).toBeTrue();
    expect(eventBoosts({ id: 'flashback', title: '', text: '' }, 'e9', a)).toBeFalse();
  });
});
