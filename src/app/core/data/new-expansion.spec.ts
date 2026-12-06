import { isNewExpansion } from './new-expansion';

describe('isNewExpansion', () => {
  const today = new Date(2026, 11, 6, 20, 0);

  it('marca las salidas en los últimos 30 días', () => {
    expect(isNewExpansion('2026-12-06', today)).toBeTrue();
    expect(isNewExpansion('2026-11-20', today)).toBeTrue();
    expect(isNewExpansion('2026-11-06', today)).toBeTrue();
  });

  it('no marca las antiguas, las futuras ni fechas vacías', () => {
    expect(isNewExpansion('2026-11-05', today)).toBeFalse();
    expect(isNewExpansion('2026-12-07', today)).toBeFalse();
    expect(isNewExpansion('', today)).toBeFalse();
    expect(isNewExpansion(undefined, today)).toBeFalse();
  });
});
