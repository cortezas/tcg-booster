import { angDist, snapRadius, startYaw, syntheticSteps, yawOk } from './bloques-viewer';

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

describe('bloques: girar la pieza', () => {
  it('distancia entre ángulos y margen de error', () => {
    expect(angDist(350, 10)).toBe(20);
    expect(angDist(90, 270)).toBe(180);
    expect(yawOk(10, [0])).toBeTrue();
    expect(yawOk(355, [0])).toBeTrue();
    expect(yawOk(30, [0])).toBeFalse();
    // Pieza simétrica a 180° (una placa 1×3): vale también girada del revés.
    expect(yawOk(185, [0, 180])).toBeTrue();
  });

  it('sale de la bandeja mal girada (nunca a menos de 40° de un giro bueno)', () => {
    for (let i = 0; i < 50; i++) {
      const a = startYaw([0, 180]);
      expect(Math.min(angDist(a, 0), angDist(a, 180))).toBeGreaterThanOrEqual(40);
    }
    // Simétrica en los 4 giros: siempre algo que girar (45°).
    expect(startYaw([0, 90, 180, 270], () => 0)).toBe(45);
  });
});
