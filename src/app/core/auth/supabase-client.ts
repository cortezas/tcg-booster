import { Injectable, inject } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { APP_CONFIG } from '../config/app-config';
import { isDemoMode } from '../config/demo-mode';

const REQUEST_TIMEOUT_MS = 20_000;

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof AbortSignal === 'undefined' || typeof AbortSignal.timeout !== 'function') return fetch(input, init);
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = init?.signal && typeof AbortSignal.any === 'function' ? AbortSignal.any([init.signal, timeout]) : (init?.signal ?? timeout);
  return fetch(input, { ...init, signal });
}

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
        // Ninguna petición espera más de 20 s (05-12-2026): con mala cobertura una petición colgada dejaba la apertura
        // del sobre en negro para siempre; así falla y la pantalla enseña el error con "Reintentar".
        global: { fetch: fetchWithTimeout },
      }),
    );
    return this.clientPromise;
  }

  /**
   * Id del usuario con sesión, de la sesión guardada (sin red). Antes cada operación hacía `auth.getUser()`, una ida y
   * vuelta al servidor de login cada vez (colección, mercadillo, duelos...). La seguridad no cambia: las RLS y las
   * funciones SQL usan `auth.uid()` del token, esto solo sirve para filtrar. null sin sesión.
   */
  async userId(): Promise<string | null> {
    const { data } = await (await this.client()).auth.getSession();
    return data.session?.user.id ?? null;
  }
}
