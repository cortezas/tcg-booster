import { RarityLabelPipe } from './rarity-label.pipe';

describe('RarityLabelPipe', () => {
  const pipe = new RarityLabelPipe();

  it('traduce las rarezas conocidas', () => {
    expect(pipe.transform('Common')).toBe('Común');
    expect(pipe.transform('Special Illustration Rare')).toBe('Rara ilustración especial');
  });

  it('deja tal cual las desconocidas y tolera vacíos', () => {
    expect(pipe.transform('Rareza Inventada')).toBe('Rareza Inventada');
    expect(pipe.transform(undefined)).toBe('');
  });
});
