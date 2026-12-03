import { isExpansionPriced, parseShopKey, shopDiscount, shopKey, shopPack, shopTotal, SHOP_MAX_QTY } from './shop';

describe('shop (precios con descuento, iguales que shop_total en SQL)', () => {
  it('sobre premium: holo o mejor por 1.500', () => {
    const p = shopPack('premium')!;
    expect(p.price).toBe(1500);
    expect(p.min).toBe('holo');
  });

  it('−6 % desde 5 y −10 % desde 10, redondeado a decenas', () => {
    expect(shopDiscount(4)).toBe(0);
    expect(shopDiscount(5)).toBe(0.06);
    expect(shopDiscount(10)).toBe(0.1);
    expect(shopTotal(1500, 1)).toBe(1500);
    expect(shopTotal(1500, 5)).toBe(7050);
    expect(shopTotal(1500, 10)).toBe(13500);
    expect(shopTotal(2500, 7)).toBe(16450);
    expect(SHOP_MAX_QTY).toBe(20);
  });

  it('Hit, Mega, Dorado y Leyenda van con su expansión en el inventario; el resto no', () => {
    const t = { gameId: 'one-piece', expansionId: 'OP-06' };
    expect(isExpansionPriced('legend')).toBeTrue();
    expect(isExpansionPriced('premium')).toBeFalse();
    expect(shopKey('legend', t)).toBe('legend@one-piece/OP-06');
    expect(shopKey('jumbo', t)).toBe('jumbo');
    expect(shopKey('legend')).toBe('legend');
    expect(parseShopKey('legend@one-piece/OP-06')).toEqual({ kind: 'legend', target: t });
    expect(parseShopKey('jumbo')).toEqual({ kind: 'jumbo', target: null });
  });
});
