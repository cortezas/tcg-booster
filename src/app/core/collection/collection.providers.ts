import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { APP_CONFIG, AppConfig } from '../config/app-config';
import { CollectionRepository } from './collection.repository';
import { IndexedDbCollectionRepository } from './indexeddb-collection.repository';
import { SupabaseCollectionRepository } from './supabase-collection.repository';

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
          case 'supabase': {
            const supabase = inject(SupabaseClientProvider);
            // Sin URL/anon key no hay nube: seguimos en local para no romper la app.
            if (!supabase.enabled) return new IndexedDbCollectionRepository();
            return new SupabaseCollectionRepository(() => supabase.client());
          }
          default:
            throw new Error(`Backend de colección no soportado: ${config.collectionBackend}`);
        }
      },
    },
  ]);
}
