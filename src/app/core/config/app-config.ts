import { InjectionToken } from '@angular/core';

export type CollectionBackend = 'indexeddb' | 'supabase';

export interface AppConfig {
  /**
   * Dónde se guarda la colección del usuario.
   * 'supabase' activa también el login (usuario + contraseña).
   */
  collectionBackend: CollectionBackend;
  supabase: {
    url: string;
    anonKey: string;
  };
  auth: {
    /** Dominio "falso" para convertir usuarios en emails: raul → raul@<dominio>. */
    usernameDomain: string;
  };
  /** Avisos push. Clave PÚBLICA VAPID (la privada solo en los secretos de Supabase). Vacía = sin avisos. */
  push?: {
    vapidPublicKey: string;
  };
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');
