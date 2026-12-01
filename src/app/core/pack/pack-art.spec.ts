import { Card, RarityTier } from '../models';
import { coverCard, packHint, pickVivid } from './pack-art';

const card = (id: string, rarity: string, name = id, supertype = 'Pokémon'): Card => ({
  id,
  expansionId: 'x',
  number: id,
  name,
  rarity,
  imageSmall: '',
  imageLarge: '',
  supertype,
});

const tierOf = (r: string): RarityTier =>
  (({ C: 'common', R: 'rare', IR: 'illustration', SIR: 'special', HR: 'hyper' }) as Record<string, RarityTier>)[r] ?? 'common';

describe('portada del sobre', () => {
  it('elige una ilustración especial de un Pokémon, siempre la misma para la expansión', () => {
    const cards = [card('a', 'C'), card('b', 'HR'), card('t', 'SIR', "Gladion's Final Battle"), card('s1', 'SIR'), card('s2', 'SIR')];
    const first = coverCard(cards, tierOf, 'me05')!;
    expect(['s1', 's2']).toContain(first.id);
    expect(coverCard(cards, tierOf, 'me05')!.id).toBe(first.id);
  });

  it('si solo hay entrenadores, usa uno; si no hay nada especial, baja de nivel', () => {
    expect(coverCard([card('t', 'SIR', "Lillie's Clefairy ex")], tierOf, 'x')!.id).toBe('t');
    expect(coverCard([card('c', 'C'), card('r', 'R')], tierOf, 'x')!.id).toBe('r');
    expect(coverCard([], tierOf, 'x')).toBeNull();
  });

  it('el aviso crece con la mejor carta y el sobre dios es el máximo', () => {
    expect(packHint([{ tier: 'common' }, { tier: 'holo' }])).toBe('none');
    expect(packHint([{ tier: 'ultra' }])).toBe('ultra');
    expect(packHint([{ tier: 'illustration' }])).toBe('illustration');
    expect(packHint([{ tier: 'special' }])).toBe('special');
    expect(packHint([{ tier: 'ultra', serial: 3 }, { tier: 'special' }])).toBe('serial');
    expect(packHint([{ tier: 'hyper' }, { tier: 'ultra', serial: 3 }])).toBe('hyper');
    expect(packHint([{ tier: 'common' }], true)).toBe('god');
  });

  it('el color dominante es vivo aunque la imagen sea apagada', () => {
    // Píxeles azules apagados + grises.
    const px = new Uint8ClampedArray([60, 80, 140, 255, 120, 120, 120, 255, 50, 70, 130, 255]);
    const c = pickVivid(px)!;
    expect(c).toMatch(/^hsl\(2\d\d 6\d% 52%\)$/);
    expect(pickVivid(new Uint8ClampedArray([128, 128, 128, 255]))).toBeNull();
  });
});
