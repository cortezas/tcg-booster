import Dexie, { Table } from 'dexie';

import { CollectionEntry, PackOpening } from '../models';

/** Base de datos local (IndexedDB) gestionada con Dexie. */
export class TcgDb extends Dexie {
  collection!: Table<CollectionEntry, string>;
  packOpenings!: Table<PackOpening, number>;

  constructor(name = 'tcg-booster') {
    super(name);
    this.version(1).stores({
      collection: 'cardId, gameId, expansionId',
      packOpenings: '++id, gameId, expansionId, openedAt',
    });
  }
}
