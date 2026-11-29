import { normalize } from './goals';

describe('búsqueda', () => {
  it('ignora mayúsculas y tildes', () => {
    expect(normalize('Nikola Jokić')).toContain(normalize('jokic'));
    expect(normalize('Pokémon')).toBe('pokemon');
  });
});
