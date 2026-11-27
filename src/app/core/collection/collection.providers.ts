import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';

import { APP_CONFIG, AppConfig } from '../config/app-config';
import { CollectionRepository } from './collection.repository';
import { IndexedDbCollectionRepository } from './indexeddb-collection.repository';

/** Registra la config y la implementación de CollectionRepository elegida por config. */
export function provideCollection(config: AppConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: APP_CONFIG, useValue: config },
    {
      provide: CollectionRepository,
      useFactory: (): CollectionRepository => {
        switch (config.collectionBackend) {
          case 'indexeddb':
            return new IndexedDbCollectionRepository();
          default:
            throw new Error(`Backend de colección no soportado: ${config.collectionBackend}`);
        }
      },
    },
  ]);
}
