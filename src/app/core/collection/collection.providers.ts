import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { APP_CONFIG, AppConfig } from '../config/app-config';
import { CollectionRepository } from './collection.repository';
import { IndexedDbCollectionRepository } from './indexeddb-collection.repository';
import { SupabaseCollectionRepository } from './supabase-collection.repository';
import { TcgDb } from './tcg-db';
import { DEMO_DB_NAME, isDemoMode } from '../config/demo-mode';

/** Registra la config y la implementación de CollectionRepository elegida por config. */
export function provideCollection(config: AppConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: APP_CONFIG, useValue: config },
    {
      provide: CollectionRepository,
      useFactory: (): CollectionRepository => {
        // Modo demo: siempre local y en una base aparte (no toca ni la cuenta ni la colección local real).
        if (isDemoMode()) return new IndexedDbCollectionRepository(new TcgDb(DEMO_DB_NAME));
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
