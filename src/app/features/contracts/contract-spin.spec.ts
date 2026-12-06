import { angleUnderPointer, bezierSampler, planSpin, SPIN_TIMES, spinSegments } from './contract-spin';

/** Números «aleatorios» fijos, en orden. */
function seq(...vals: number[]): () => number {
  let i = 0;
  return () => vals[i++ % vals.length];
}

describe('contract-spin', () => {
  it('bezierSampler va de 0 a 1 y no retrocede', () => {
    const f = bezierSampler(0.12, 0.62, 0.1, 1);
    expect(f(0)).toBe(0);
    expect(f(1)).toBeCloseTo(1, 2);
    let prev = 0;
    for (let p = 0.05; p <= 1; p += 0.05) {
      const x = f(p);
      expect(x).toBeGreaterThanOrEqual(prev);
      prev = x;
    }
    // Curva que arranca rápido: la mitad del giro llega mucho antes de la mitad del tiempo.
    expect(f(0.5)).toBeLessThan(0.3);
  });

  it('spinSegments reparte los 360° según la probabilidad', () => {
    const s = spinSegments([0.5, 0.25, 0.25]);
    expect(s.map((x) => x.start)).toEqual([0, 180, 270]);
    expect(s.map((x) => x.len)).toEqual([180, 90, 90]);
  });

  it('sin empujón, el puntero acaba dentro de la porción ganadora', () => {
    const probs = [0.6, 0.2, 0.2];
    const segs = spinSegments(probs);
    for (const winner of [0, 1, 2]) {
      for (const r of [0, 0.5, 0.999]) {
        const plan = planSpin(10, probs, winner, seq(0.9, r));
        expect(plan.rot2).toBeNull();
        const a = angleUnderPointer(plan.rot1);
        expect(a).toBeGreaterThan(segs[winner].start);
        expect(a).toBeLessThan(segs[winner].start + segs[winner].len);
        expect(plan.rot1).toBeGreaterThan(360 * 4);
      }
    }
  });

  it('con empujón, para pasado el borde y acaba dentro', () => {
    const probs = [0.6, 0.2, 0.2];
    const segs = spinSegments(probs);
    const plan = planSpin(10, probs, 1, seq(0.1, 0.5));
    expect(plan.rot2).not.toBeNull();
    const a1 = angleUnderPointer(plan.rot1);
    const a2 = angleUnderPointer(plan.rot2!);
    expect(a1).toBeGreaterThan(segs[1].start + segs[1].len);
    expect(a2).toBeGreaterThan(segs[1].start);
    expect(a2).toBeLessThan(segs[1].start + segs[1].len);
    expect(plan.rot2!).toBeGreaterThan(plan.rot1);
    expect(plan.stopAt - plan.spinAt).toBe(SPIN_TIMES.spin + SPIN_TIMES.nudgeWait + SPIN_TIMES.nudge);
  });

  it('no empuja porciones pequeñas ni un anillo de una sola porción', () => {
    expect(planSpin(10, [0.98, 0.02], 1, seq(0.1, 0.5)).rot2).toBeNull();
    expect(planSpin(10, [1], 0, seq(0.1, 0.5)).rot2).toBeNull();
  });

  it('tiempos: entrega por hueco, un tic por borde que pasa y el orden de las fases', () => {
    const plan = planSpin(10, [0.25, 0.25, 0.25, 0.25], 0, seq(0.9, 0.5));
    expect(plan.slotTicks.length).toBe(10);
    expect(plan.slotTicks[1] - plan.slotTicks[0]).toBe(SPIN_TIMES.perSlot);
    expect(plan.spinAt).toBe(SPIN_TIMES.sign + 10 * SPIN_TIMES.perSlot + SPIN_TIMES.slotTravel);
    // 4 bordes por vuelta: unas 4 × 5 vueltas.
    expect(plan.spinTicks.length).toBeGreaterThanOrEqual(18);
    expect(plan.spinTicks.length).toBeLessThanOrEqual(24);
    expect([...plan.spinTicks].sort((a, b) => a - b)).toEqual(plan.spinTicks);
    expect(plan.spinTicks[plan.spinTicks.length - 1]).toBeLessThanOrEqual(SPIN_TIMES.spin);
    // Los tics se espacian al frenar.
    const gaps = plan.spinTicks.slice(1).map((t, i) => t - plan.spinTicks[i]);
    expect(gaps[gaps.length - 1]).toBeGreaterThan(gaps[0]);
    expect(plan.floodAt).toBeLessThan(plan.stopAt);
    expect(plan.stampAt).toBeGreaterThan(plan.stopAt);
    expect(plan.resultAt).toBeGreaterThan(plan.stampAt);
  });
});
