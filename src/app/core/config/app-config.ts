import { InjectionToken } from '@angular/core';

export type CollectionBackend = 'indexeddb' | 'supabase';

export interface AppConfig {
  /** Dónde se guarda la colección del usuario. */
  collectionBackend: CollectionBackend;
  supabase: {
    url: string;
    anonKey: string;
  };
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');
