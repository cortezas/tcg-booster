import { Card, RarityTier } from '../../core/models';
import { Hit, didYouMean, editDistance, filterHits, quickPicks, shortName, sortHits } from './search';

function hit(id: string, tier: RarityTier, owned: boolean, price?: number, order = 0, number = '1'): Hit {
  const card = { id, name: id, number, rarity: 'x', expansionId: 'e', imageSmall: '', imageLarge: '' } as Card;
  return { card, expansionName: 'E', order, tier, owned, price };
}

describe('buscador', () => {
  const hits = [hit('a', 'common', true, 0.2, 2), hit('b', 'hyper', false, 80, 0, '10'), hit('c', 'ultra', true, undefined, 0, '2'), hit('d', 'hyper', true, 120, 1)];

  it('filtra por tenerla y por rareza', () => {
    expect(filterHits(hits, 'owned', 'all').map((h) => h.card.id)).toEqual(['a', 'c', 'd']);
    expect(filterHits(hits, 'missing', 'all').map((h) => h.card.id)).toEqual(['b']);
    expect(filterHits(hits, 'all', 'hyper').map((h) => h.card.id)).toEqual(['b', 'd']);
  });

  it('ordena por precio (sin precio al final), rareza y expansión', () => {
    expect(sortHits(hits, 'price').map((h) => h.card.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(sortHits(hits, 'rarity').map((h) => h.card.id)).toEqual(['d', 'b', 'c', 'a']);
    expect(sortHits(hits, 'expansion').map((h) => h.card.id)).toEqual(['c', 'b', 'd', 'a']);
  });

  it('¿querías decir…? con errores de tecleo', () => {
    expect(editDistance('charizrd', 'charizard')).toBe(1);
    const names = ['Charizard ex', 'Charizard', 'Charmander', 'Pikachu', 'Xatu'];
    expect(didYouMean('charizrd', names)).toEqual(['Charizard']);
    expect(didYouMean('pikahcu', names)).toEqual(['Pikachu']);
    expect(didYouMean('xyz', names)).toEqual([]);
  });

  it('chips «Prueba con» sin sufijos ni repetidos', () => {
    expect(shortName('Charizard ex')).toBe('Charizard');
    expect(shortName('Kusanagi (Secret)')).toBe('Kusanagi');
    expect(quickPicks(['Charizard', 'Charizard ex', 'Mew ex', 'Umbreon VMAX', 'Black Lotus'])).toEqual([
      'Charizard',
      'Mew',
      'Umbreon',
      'Black Lotus',
    ]);
  });
});
