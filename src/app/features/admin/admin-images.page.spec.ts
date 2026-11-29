import { numberKey } from './admin-images.page';

describe('subida de fotos por número', () => {
  it('casa el nombre del archivo con el número de carta', () => {
    expect(numberKey('251')).toBe(numberKey('0251'));
    expect(numberKey('AD-1')).toBe(numberKey('ad1'));
    expect(numberKey('V-25')).toBe(numberKey('v-025'));
    expect(numberKey('CHR-YH')).toBe(numberKey('chr_yh'.replace('_', '-')));
    expect(numberKey('AD-1')).not.toBe(numberKey('AD-10'));
  });
});
