import { MAX_DUST, parseDust } from './trade-mesa.component';
import { mesaOk } from './trade-values';

describe('polvo en la mesa de cambios', () => {
  it('lee la cantidad escrita con o sin puntos', () => {
    expect(parseDust('12.500')).toBe(12500);
    expect(parseDust('12 500')).toBe(12500);
    expect(parseDust('abc')).toBe(0);
    expect(parseDust('')).toBe(0);
    expect(parseDust('999999999')).toBe(MAX_DUST);
  });

  it('el polvo cuenta en el balance como una carta más', () => {
    // Una carta de 4.000 por 1.000 de polvo: pides 4×, no vale; con 2.000 de polvo, sí.
    expect(mesaOk(1000, 4000)).toBeFalse();
    expect(mesaOk(2000, 4000)).toBeTrue();
    // Regalar polvo (no pides nada) siempre vale.
    expect(mesaOk(500, 0)).toBeTrue();
  });
});
