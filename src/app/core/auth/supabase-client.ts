import { Injectable, inject } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { APP_CONFIG } from '../config/app-config';
import { isDemoMode } from '../config/demo-mode';

/**
 * Cliente de Supabase compartido (auth + colección). Se carga con import()
 * dinámico para no engordar el bundle inicial cuando se usa IndexedDB.
 */
@Injectable({ providedIn: 'root' })
export class SupabaseClientProvider {
  private readonly config = inject(APP_CONFIG);
  private clientPromise?: Promise<SupabaseClient>;

  /** true si la app está configurada para usar Supabase (login + colección en la nube). */
  readonly enabled =
    !isDemoMode() &&
    this.config.collectionBackend === 'supabase' &&
    !!this.config.supabase.url &&
    !!this.config.supabase.anonKey;

  client(): Promise<SupabaseClient> {
    if (!this.enabled) {
      return Promise.reject(new Error('Supabase no está configurado: rellena url y anonKey en environment.ts'));
    }
    this.clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(this.config.supabase.url, this.config.supabase.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      }),
    );
    return this.clientPromise;
  }
}
