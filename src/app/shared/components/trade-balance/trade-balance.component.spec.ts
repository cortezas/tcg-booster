import { balanceText } from './trade-balance.component';

describe('balanceText', () => {
  it('regalar siempre vale', () => {
    expect(balanceText(250, 0, null)).toBe('Es un regalo: no se pide nada a cambio');
    expect(balanceText(0, 0, null)).toBe('Elige cartas para ver si el cambio es justo');
  });

  it('cambio justo, cerca del límite y pasado del doble', () => {
    expect(balanceText(4000, 3600, 'dani')).toBe('Cambio justo · dani pide 0,9× lo que da');
    expect(balanceText(4000, 7000, null)).toBe('Cerca del límite · pides 1,8× lo que das');
    expect(balanceText(4000, 8000, null)).toBe('Cerca del límite · pides 2,0× lo que das');
    expect(balanceText(250, 8000, null)).toBe('Pides más del doble de lo que das');
    expect(balanceText(0, 80, 'marta')).toBe('marta pide más del doble de lo que da');
  });
});
