import {
  clock,
  finalRotation,
  freeIsPremium,
  landingAngle,
  pickSegment,
  probTable,
  revealKind,
  segmentAngles,
  segmentAt,
  spinEase,
  thousands,
  WHEELS,
} from './gamble';

describe('gamble (ruleta)', () => {
  for (const id of ['normal', 'premium'] as const) {
    const wheel = WHEELS[id];
    it(`rueda ${id}: probabilidades suman 100 y un solo jackpot`, () => {
      expect(wheel.reduce((s, x) => s + x.prob, 0)).toBe(100);
      expect(wheel.filter((x) => x.jackpot).length).toBe(1);
      expect(segmentAngles(wheel).at(-1)![1]).toBeCloseTo(360, 6);
    });
    it(`rueda ${id}: el puntero cae siempre dentro de la casilla elegida`, () => {
      wheel.forEach((_, i) => {
        for (const r of [0, 0.3, 0.999]) {
          const target = landingAngle(wheel, i, r);
          const rot = finalRotation(123.4, target, 6);
          expect(segmentAt(wheel, rot)).toBe(i);
          expect(rot).toBeGreaterThanOrEqual(123.4 + 6 * 360);
          expect(rot).toBeLessThan(123.4 + 7 * 360);
        }
      });
    });
    it(`rueda ${id}: pickSegment respeta los cortes`, () => {
      expect(pickSegment(wheel, 0)).toBe(0);
      expect(pickSegment(wheel, 0.99999)).toBe(wheel.length - 1);
      const counts = new Array(wheel.length).fill(0);
      for (let k = 0; k < 10000; k++) counts[pickSegment(wheel, (k + 0.5) / 10000)]++;
      wheel.forEach((sg, i) => expect(counts[i]).toBe(sg.prob * 100));
    });
  }

  it('casi-premio: las vecinas del jackpot se paran pegadas a él', () => {
    const wheel = WHEELS.normal;
    const jp = wheel.findIndex((x) => x.jackpot);
    const n = wheel.length;
    const angles = segmentAngles(wheel);
    const before = (jp - 1 + n) % n;
    const after = (jp + 1) % n;
    const [b0, b1] = angles[before];
    const [a0, a1] = angles[after];
    expect((landingAngle(wheel, before, 0.5) - b0) / (b1 - b0)).toBeGreaterThan(0.97);
    expect((landingAngle(wheel, after, 0.5) - a0) / (a1 - a0)).toBeLessThan(0.03);
  });

  it('curva del giro: de 0 a 1 sin retroceder', () => {
    let prev = 0;
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const v = spinEase(t);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
    expect(spinEase(0)).toBe(0);
    expect(spinEase(1)).toBe(1);
  });

  it('domingo premium solo con lunes a sábado tirados', () => {
    const week = new Set(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
    expect(freeIsPremium(week, '2026-12-13')).toBeTrue();
    const missing = new Set(week);
    missing.delete('2026-12-10');
    expect(freeIsPremium(missing, '2026-12-13')).toBeFalse();
    expect(freeIsPremium(week, '2026-12-12')).toBeFalse();
  });

  it('formatos y tabla', () => {
    expect(thousands(2500)).toBe('2.500');
    expect(thousands(50000)).toBe('50.000');
    expect(thousands(999)).toBe('999');
    expect(clock(3_661_000)).toBe('01:01:01');
    const t = probTable(WHEELS.premium);
    expect(t[0].jackpot).toBeTrue();
    // Las dos casillas de ✦ 10.000 se suman en una fila.
    expect(t.find((r) => r.name.includes('10.000'))!.prob).toBe(28);
    expect(revealKind(WHEELS.normal[1])).toBe('low');
  });
});
