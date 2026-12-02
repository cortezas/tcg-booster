import { balancePos, itemsValue, mesaOk } from './trade-values';

describe('trade-values (fase 13)', () => {
  it('suma el valor', () => {
    expect(itemsValue([{ id: 'a', name: '', imageSmall: '', tier: 'common', rarity: '', value: 40 }, { id: 'b', name: '', imageSmall: '', tier: 'ultra', rarity: '', value: 4000 }])).toBe(4040);
  });
  it('regalo vale, pasar de 2× no', () => {
    expect(mesaOk(100, 0)).toBeTrue();
    expect(mesaOk(0, 10)).toBeFalse();
    expect(mesaOk(100, 200)).toBeTrue();
    expect(mesaOk(100, 201)).toBeFalse();
  });
  it('coloca el marcador entre 2 % y 98 %', () => {
    expect(balancePos(100, 0)).toBe(2);
    expect(balancePos(0, 50)).toBe(98);
    expect(Math.round(balancePos(100, 150))).toBe(50);
  });
});
