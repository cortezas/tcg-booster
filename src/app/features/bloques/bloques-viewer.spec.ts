import { angDist, snapRadius, splitBigSteps, startYaw, syntheticSteps, yawOk } from './bloques-viewer';

describe('bloques: pasos inventados', () => {
  it('parte los pasos del modelo con demasiadas piezas, de abajo arriba', () => {
    // Paso 0 con 5 piezas y paso 1 con 100 (como el TIE Interceptor: casi todo en el último).
    const raw = [...Array(5).fill(0), ...Array(100).fill(1)];
    const heights = raw.map((_, i) => 200 - i); // las del final, más bajas
    const keys = splitBigSteps(raw, heights);
    const uniq = [...new Set(keys)].sort((a, b) => a - b);
    expect(uniq.length).toBe(1 + 5);
    expect(keys.slice(0, 5).every((k) => k === 0)).toBeTrue(); // el pequeño, igual y primero
    expect(keys[104]).toBe(1000); // la más baja del grande, su primer subpaso
    expect(keys[5]).toBe(1004); // la más alta, el último
    const sizes = uniq.slice(1).map((k) => keys.filter((x) => x === k).length);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(20);
  });

  it('de abajo arriba, sin pasar del máximo y con al menos 6', () => {
    const heights = Array.from({ length: 60 }, (_, i) => 60 - i); // la pieza 0 es la más alta
    const steps = syntheticSteps(heights);
    expect(steps.length).toBe(60);
    expect(steps[59]).toBe(0); // la más baja, primero
    expect(steps[0]).toBe(Math.max(...steps)); // la más alta, al final
    expect(new Set(steps).size).toBe(10);
    expect(new Set(syntheticSteps([1, 2, 3])).size).toBeLessThanOrEqual(6);
    expect(syntheticSteps([])).toEqual([]);
    // Los grandes: nunca más de 20 piezas por paso (antes, como mucho 30 pasos).
    const big = syntheticSteps(Array.from({ length: 3457 }, (_, i) => i));
    const perStep = new Map<number, number>();
    for (const s of big) perStep.set(s, (perStep.get(s) ?? 0) + 1);
    expect(Math.max(...perStep.values())).toBeLessThanOrEqual(20);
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
