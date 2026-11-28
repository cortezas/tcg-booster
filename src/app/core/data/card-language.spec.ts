import { Card, Expansion } from '../models';
import { localizeCards, localizeExpansions } from './card-language';

const card = (id: string): Card => ({
  id,
  expansionId: 'x',
  number: '1',
  name: 'Pitch',
  rarity: 'Common',
  imageSmall: 'en/low.webp',
  imageLarge: 'en/high.webp',
  supertype: 'Pokémon',
});

describe('cartas en español', () => {
  it('traduce nombre e imagen cuando existe y deja el inglés si no', () => {
    const [a, b, c] = localizeCards([card('a'), card('b'), card('c')], {
      a: { n: 'Oscuro', i: 'https://x/es/a' },
      b: { n: 'Solo nombre' },
    });
    expect(a.name).toBe('Oscuro');
    expect(a.imageSmall).toBe('https://x/es/a/low.webp');
    expect(a.imageLarge).toBe('https://x/es/a/high.webp');
    expect(b.name).toBe('Solo nombre');
    expect(b.imageSmall).toBe('en/low.webp');
    expect(c.name).toBe('Pitch');
    expect(localizeCards([card('a')], null)[0].name).toBe('Pitch');
  });

  it('traduce el nombre y el logo de las expansiones', () => {
    const sets = [{ id: 'me05', name: 'Pitch Black', logoUrl: 'en.png' }, { id: 'base1', name: 'Base Set', logoUrl: 'b.png' }] as Expansion[];
    const [me05, base] = localizeExpansions(sets, { me05: { n: 'Oscuridad Absoluta', l: 'https://x/es/logo' } });
    expect(me05.name).toBe('Oscuridad Absoluta');
    expect(me05.logoUrl).toBe('https://x/es/logo.png');
    expect(base.name).toBe('Base Set');
  });
});
