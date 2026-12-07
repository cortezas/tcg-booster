import { GRADE_WORDS, clampGrade, formatCert, gradeLook, shortGameName, slabName } from './grading';

describe('grading', () => {
  it('palabra y aspecto de cada nota', () => {
    expect(GRADE_WORDS[10]).toBe('Gema');
    expect(GRADE_WORDS[1]).toBe('Dañada');
    expect(gradeLook(10)).toBe('gold');
    expect(gradeLook(9)).toBe('silver');
    expect(gradeLook(8)).toBe('pearl');
    expect(gradeLook(1)).toBe('pearl');
  });

  it('nota siempre entre 1 y 10', () => {
    expect(clampGrade(0)).toBe(1);
    expect(clampGrade(11)).toBe(10);
    expect(clampGrade(7.4)).toBe(7);
    expect(clampGrade(Number.NaN)).toBe(1);
  });

  it('certificado en dos grupos de 4', () => {
    expect(formatCert('481293')).toBe('0048 1293');
    expect(formatCert('0048 1293')).toBe('0048 1293');
  });

  it('nombre corto del juego y de la carta', () => {
    expect(shortGameName('Pokémon TCG')).toBe('Pokémon');
    expect(shortGameName('Magic: The Gathering')).toBe('Magic');
    expect(shortGameName('One Piece Card Game')).toBe('One Piece');
    expect(slabName('Monkey.D.Luffy (061) (Alternate Art)')).toBe('Monkey.D.Luffy');
    expect(slabName('Charizard ex')).toBe('Charizard ex');
  });
});
