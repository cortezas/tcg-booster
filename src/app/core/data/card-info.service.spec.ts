import { CollectionEntry } from '../models';
import { euros, sumValue } from './card-info.service';
import { IndexedDbCollectionRepository } from '../collection/indexeddb-collection.repository';
import { TcgDb } from '../collection/tcg-db';

const e = (cardId: string, count: number, expansionId = 'x'): CollectionEntry => ({
  cardId,
  gameId: 'pokemon',
  expansionId,
  count,
  firstObtainedAt: 0,
});

describe('valor de la colección', () => {
  it('suma copias × tendencia y cuenta las cartas sin precio', () => {
    const byExp = new Map([
      ['pokemon/x', [e('a', 2), e('b', 1), e('c', 1)]],
      ['pokemon/y', [e('d', 1, 'y')]],
    ]);
    const files = new Map([
      ['pokemon/x', { updated: '', prices: { a: { t: 1.5 }, b: { t: 300.1, a: 290 } } }],
      ['pokemon/y', null],
    ]);
    const v = sumValue(byExp, files);
    expect(v.total).toBe(303.1);
    expect(v.priced).toBe(2);
    expect(v.cards).toBe(4);
    expect(v.top[0].entry.cardId).toBe('b');
  });

  it('las copias en holo inverso valen su propio precio', () => {
    const byExp = new Map([['pokemon/x', [{ ...e('c', 3), reverseCount: 1 }, { ...e('d', 1), reverseCount: 1 }]]]);
    const files = new Map([['pokemon/x', { updated: '', prices: { c: { t: 0.1, r: 0.5 }, d: { t: 2 } } }]]);
    // c: 2 normales × 0,10 + 1 inversa × 0,50; d: inversa sin precio propio → el normal.
    expect(sumValue(byExp, files).total).toBe(2.7);
  });

  it('formatea en euros', () => {
    expect(euros(1234.5).replace(/\s/g, ' ')).toMatch(/1\.?234,50 €/);
  });
});

describe('favoritas y deseos (IndexedDB)', () => {
  it('marca, lista y desmarca', async () => {
    const db = new TcgDb(`tcg-marks-${Math.random().toString(36).slice(2)}`);
    const repo = new IndexedDbCollectionRepository(db);
    try {
      const mark = { cardId: 'a', kind: 'wish' as const, gameId: 'pokemon', expansionId: 'x' };
      await repo.setMark(mark, true);
      await repo.setMark({ ...mark, kind: 'fav' }, true);
      expect((await repo.getMarks()).length).toBe(2);
      await repo.setMark(mark, false);
      expect((await repo.getMarks()).map((m) => m.kind)).toEqual(['fav']);
    } finally {
      await db.delete();
    }
  });
});
