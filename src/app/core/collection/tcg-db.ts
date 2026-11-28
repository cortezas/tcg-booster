import Dexie, { Table } from 'dexie';

import { CollectionEntry, PackOpening } from '../models';

/** Pares clave-valor del dispositivo (id del dispositivo, a quién se importó la colección…). */
export interface MetaEntry {
  key: string;
  value: string;
}

/** Base de datos local (IndexedDB) gestionada con Dexie. */
export class TcgDb extends Dexie {
  collection!: Table<CollectionEntry, string>;
  packOpenings!: Table<PackOpening, number>;
  meta!: Table<MetaEntry, string>;

  constructor(name = 'tcg-booster') {
    super(name);
    this.version(1).stores({
      collection: 'cardId, gameId, expansionId',
      packOpenings: '++id, gameId, expansionId, openedAt',
    });
    this.version(2).stores({
      meta: 'key',
    });
  }
}
