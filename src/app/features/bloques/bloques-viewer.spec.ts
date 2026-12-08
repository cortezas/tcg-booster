import { snapRadius, syntheticSteps } from './bloques-viewer';

describe('bloques: pasos inventados', () => {
  it('de abajo arriba, sin pasar del máximo y con al menos 6', () => {
    const heights = Array.from({ length: 60 }, (_, i) => 60 - i); // la pieza 0 es la más alta
    const steps = syntheticSteps(heights);
    expect(steps.length).toBe(60);
    expect(steps[59]).toBe(0); // la más baja, primero
    expect(steps[0]).toBe(Math.max(...steps)); // la más alta, al final
    expect(new Set(steps).size).toBe(10);
    expect(new Set(syntheticSteps([1, 2, 3])).size).toBeLessThanOrEqual(6);
    expect(syntheticSteps([])).toEqual([]);
  });
});

describe('bloques: encajar', () => {
  it('radio generoso en el móvil y mínimo de 48 px', () => {
    expect(snapRadius(375, 300)).toBe(48);
    expect(snapRadius(740, 600)).toBe(60);
    expect(snapRadius(1200, 800)).toBe(80);
  });
});
