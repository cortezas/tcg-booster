import { completeCost, isExpansionComplete } from './dust';

describe('premio por completar una expansión', () => {
  it('mitad de precio, redondeando hacia arriba (como el SQL)', () => {
    expect(completeCost(4000)).toBe(2000);
    expect(completeCost(41)).toBe(21);
  });

  it('completa solo si tienes todas (y sin contar ids repetidos)', () => {
    const own = new Map([
      ['a', 1],
      ['b', 3],
    ]);
    const owned = (id: string) => own.get(id) ?? 0;
    expect(isExpansionComplete(['a', 'b', 'a'], owned)).toBeTrue();
    expect(isExpansionComplete(['a', 'b', 'c'], owned)).toBeFalse();
    expect(isExpansionComplete([], owned)).toBeFalse();
  });
});
