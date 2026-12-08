import { Card } from '../models';
import { coverCard, legoCover } from '../pack/pack-art';
import { shelfState } from '../../features/vitrina/vitrina.page';
import { bagProgress, legoBagIds, legoSetStatus, legoSets, setsCompletedBy } from './lego';
import starWars from '../../../assets/data/lego/cards/star-wars.json';
import ciudad from '../../../assets/data/lego/cards/ciudad.json';
import espacio from '../../../assets/data/lego/cards/espacio.json';

function bag(set: string, n: number, bags: number, rarity = 'Común'): Card {
  return {
    id: `bq-${set}-${n}`,
    expansionId: 'serie-1',
    number: `01-${n}`,
    name: `${set} · Bolsa ${n}`,
    rarity,
    imageSmall: `bloques/bolsas/bq-${set}-${n}.svg`,
    supertype: 'Bolsa',
    bloques: { set, setName: set, number: '1', bag: n, bags, pieces: 30, theme: 'Ciudad', file: `bloques/${set}.mpd.gz`, photo: `bloques/fotos/${set}.webp` },
  } as Card;
}

describe('LEGO', () => {
  it('legoBagIds: una id por bolsa, en orden', () => {
    expect(legoBagIds({ set: 'faro', bags: 3 })).toEqual(['bq-faro-1', 'bq-faro-2', 'bq-faro-3']);
  });

  it('legoSets: un set por grupo de bolsas, sin repetir y en el orden del catálogo', () => {
    const sets = legoSets([bag('faro', 1, 2), bag('faro', 2, 2), bag('radar', 1, 3, 'Poco común'), { ...bag('x', 1, 1), bloques: undefined }]);
    expect(sets.map((s) => s.id)).toEqual(['faro', 'radar']);
    expect(sets[0].bagIds).toEqual(['bq-faro-1', 'bq-faro-2']);
    expect(sets[1].rarity).toBe('Poco común');
    expect(sets[1].bagIds.length).toBe(3);
    expect(sets[0].expansionId).toBe('serie-1');
  });

  it('bagProgress: cuáles tienes y cuántas faltan', () => {
    const counts: Record<string, number> = { 'bq-faro-1': 2, 'bq-faro-3': 1 };
    const p = bagProgress(legoBagIds({ set: 'faro', bags: 3 }), (id) => counts[id] ?? 0);
    expect(p).toEqual({ have: [true, false, true], owned: 2, missing: 1 });
  });

  it('el catálogo generado: cada set tiene todas sus bolsas', () => {
    const cards = [...starWars, ...ciudad, ...espacio] as unknown as Card[];
    const ids = new Set(cards.map((c) => c.id));
    for (const s of legoSets(cards)) for (const id of s.bagIds) expect(ids.has(id)).withContext(id).toBeTrue();
    expect(cards.every((c) => !!c.bloques)).toBeTrue();
    // Cada set entero en una sola expansión (si no, no se podría juntar desde un mismo sobre).
    for (const s of legoSets(cards)) expect(new Set(cards.filter((c) => c.bloques?.set === s.id).map((c) => c.expansionId)).size).toBe(1);
  });

  it('el sobre de LEGO lleva de portada la placa de su tema', () => {
    const cover = coverCard([bag('faro', 1, 2, 'Rara')], () => 'rare', 'serie-1');
    expect(cover?.imageSmall).toBe(legoCover('serie-1'));
    expect(cover?.imageLarge).toBe('bloques/sobres/serie-1.svg');
  });

  it('setsCompletedBy: solo los sets que el sobre completa (alguna bolsa nueva y ya están todas)', () => {
    const sets = legoSets([bag('faro', 1, 2), bag('faro', 2, 2), bag('radar', 1, 2), bag('radar', 2, 2), bag('coche', 1, 2), bag('coche', 2, 2)]);
    const have = new Set(['bq-faro-1', 'bq-faro-2', 'bq-radar-1', 'bq-radar-2', 'bq-coche-1']);
    const count = (id: string) => (have.has(id) ? 1 : 0);
    // faro: completo con una bolsa nueva; radar: completo pero ya lo estaba; coche: le falta una.
    expect(setsCompletedBy(sets, new Set(['bq-faro-2', 'bq-coche-1']), count)).toEqual(['faro']);
  });

  it('legoSetStatus: bolsas que tienes y estado', () => {
    const [faro] = legoSets([bag('faro', 1, 2), bag('faro', 2, 2)]);
    expect(legoSetStatus(faro, (id) => (id === 'bq-faro-1' ? 1 : 0), null, 0)).toEqual({ state: 'falta', bagsOwned: 1, missing: 1, best: null, placed: 0 });
    expect(legoSetStatus(faro, () => 1, null, 3).state).toBe('medias');
  });

  it('shelfState: montado > falta > a medias > lista', () => {
    expect(shelfState(250, 0, 2)).toBe('montado');
    expect(shelfState(null, 5, 1)).toBe('falta');
    expect(shelfState(null, 5, 0)).toBe('medias');
    expect(shelfState(null, 0, 0)).toBe('lista');
  });
});
