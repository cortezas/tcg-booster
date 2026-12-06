import { boxPlatform } from './game-card.component';

describe('boxPlatform', () => {
  it('elige una consola de la época del juego', () => {
    expect(['ps2', 'xbox', 'gamecube', 'pc']).toContain(boxPlatform('2004', '220'));
    expect(['ps3', 'x360', 'wii', 'pc']).toContain(boxPlatform('2011', '72850'));
    expect(['ps5', 'xseries', 'switch']).toContain(boxPlatform('2022', '1245620'));
  });
  it('es estable para el mismo juego', () => {
    expect(boxPlatform('2015', '292030')).toBe(boxPlatform('2015', '292030'));
  });
  it('sin año, la época actual', () => {
    expect(['ps5', 'xseries', 'switch']).toContain(boxPlatform(undefined, 'x'));
  });
});
