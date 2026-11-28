import { TestBed } from '@angular/core/testing';

import { Card, Expansion } from '../models';
import { OpenedPack } from '../pack/pack.service';
import { CollectionRepository } from './collection.repository';
import { CollectionService } from './collection.service';
import { IndexedDbCollectionRepository } from './indexeddb-collection.repository';
import { TcgDb } from './tcg-db';

const expansion: Expansion = {
  id: 'test1',
  gameId: 'pokemon',
  name: 'Test',
  series: 'Test',
  releaseDate: '2024-01-01',
  logoUrl: '',
  symbolUrl: '',
  totalCards: 3,
};

const card = (n: number): Card => ({
  id: `test1-${n}`,
  expansionId: 'test1',
  number: String(n),
  name: `Card ${n}`,
  rarity: 'Common',
  imageSmall: '',
  imageLarge: '',
  supertype: 'Pokémon',
});

function pack(...ns: number[]): OpenedPack {
  return {
    seed: 's',
    expansion,
    config: { id: 't', name: 't', slots: [] },
    cards: ns.map((n, i) => ({ card: card(n), tier: 'common', reverse: false, slotIndex: i })),
    god: false,
  };
}

describe('CollectionService (IndexedDB)', () => {
  let db: TcgDb;
  let service: CollectionService;

  beforeEach(async () => {
    db = new TcgDb(`tcg-test-${Math.random()}`);
    TestBed.configureTestingModule({
      providers: [{ provide: CollectionRepository, useValue: new IndexedDbCollectionRepository(db) }],
    });
    service = TestBed.inject(CollectionService);
    await service.load();
  });

  afterEach(async () => {
    await db.delete();
  });

  it('marca como nuevas solo las cartas que no tenías (y una vez por sobre)', async () => {
    const first = await service.registerPack('pokemon', pack(1, 2, 2));
    expect(first.map((r) => r.isNew)).toEqual([true, true, false]);

    const second = await service.registerPack('pokemon', pack(2, 3));
    expect(second.map((r) => r.isNew)).toEqual([false, true]);
  });

  it('acumula cantidades, cuenta sobres y persiste en IndexedDB', async () => {
    await service.registerPack('pokemon', pack(1, 2, 2));
    await service.registerPack('pokemon', pack(2));
    expect(service.count('test1-2')).toBe(3);
    expect(service.uniqueByExpansion().get('test1')).toBe(2);
    expect(service.packsOpened()).toBe(2);

    const stored = await db.collection.get('test1-2');
    expect(stored?.count).toBe(3);
    expect(await db.packOpenings.count()).toBe(2);
  });

  it('reset borra todo', async () => {
    await service.registerPack('pokemon', pack(1));
    await service.reset();
    expect(service.uniqueCards()).toBe(0);
    expect(await db.collection.count()).toBe(0);
  });
});
