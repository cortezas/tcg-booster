import { activeBoostWindow, activeEvent, eventBoosts, flashbackExpansionId, setBoostWindows, upcomingHitsHour } from './events';
import { Expansion } from '../models';

describe('eventos', () => {
  it('hora de hits (sábado 20-21, domingo 13-14) y miércoles flashback', () => {
    expect(activeEvent(new Date(2026, 10, 28, 20, 30))?.id).toBe('hits'); // sábado 20:30
    expect(activeEvent(new Date(2026, 10, 28, 12))).toBeNull(); // sábado a mediodía
    expect(upcomingHitsHour(new Date(2026, 10, 28, 12))).toContain('20:00');
    expect(activeEvent(new Date(2026, 10, 29, 13, 10))?.id).toBe('hits'); // domingo 13:10
    expect(activeEvent(new Date(2026, 10, 29, 15))).toBeNull();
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

  it('horas x2 del admin: mandan sobre el resto y encadenan ventanas', () => {
    const at = (h: number, m = 0) => new Date(2026, 10, 24, h, m).getTime(); // martes, sin evento
    setBoostWindows([{ from: at(18), to: at(19) }, { from: at(19), to: at(20, 30) }]);
    try {
      const ev = activeEvent(new Date(at(18, 30)));
      expect(ev?.id).toBe('hits');
      expect(ev?.title).toContain('x2');
      expect(ev?.text).toContain('20:30');
      expect(activeBoostWindow(new Date(at(18, 30)))?.to).toBe(at(20, 30));
      expect(activeEvent(new Date(at(21)))).toBeNull();
      expect(upcomingHitsHour(new Date(at(12)))).toContain('18:00');
      expect(eventBoosts(ev, 'cualquiera', null)).toBeTrue();
    } finally {
      setBoostWindows([]);
    }
  });
});
