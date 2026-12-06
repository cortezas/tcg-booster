import { vinylOf } from './vinyl';

describe('vinylOf', () => {
  it('saca el acabado de la rareza y el color del id del disco', () => {
    expect(vinylOf({ rarity: 'Vinilo negro' })).toEqual({ finish: 'black' });
    expect(vinylOf({ rarity: 'Firmado', cardId: 'vin-12-signed' })).toEqual({ finish: 'signed' });
    const c = vinylOf({ rarity: 'Vinilo de color', id: 'vin-12-color' });
    expect(c?.finish).toBe('color');
    expect(c?.color).toMatch(/^#/);
  });
  it('no es vinilo si la rareza no es de vinilos', () => {
    expect(vinylOf({ rarity: 'Rare Holo' })).toBeNull();
  });
  it('respeta el vinilo que ya trae la carta', () => {
    expect(vinylOf({ rarity: 'Vinilo negro', vinyl: { finish: 'gold' } })).toEqual({ finish: 'gold' });
  });
});
