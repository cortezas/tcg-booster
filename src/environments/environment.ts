import { AppConfig } from '../app/core/config/app-config';

/**
 * Configuración de la app. Los valores públicos de Supabase (URL y anon key)
 * no son secretos (la seguridad la dan las políticas RLS), pero no los subas
 * si el repo deja de ser privado.
 *
 * Para activar el login y la colección en la nube: sigue docs/supabase.md,
 * rellena url/anonKey y cambia collectionBackend a 'supabase'.
 */
export const environment: AppConfig = {
  collectionBackend: 'supabase',
  supabase: {
    url: 'https://xxxpsyadtaanalfksosb.supabase.co',
    // Clave "publishable" (pública por diseño; sustituye a la anon key).
    anonKey: 'sb_publishable_BEmot549I1JEgEY8HaQ5aQ_8oj3hQhp',
  },
  auth: {
    usernameDomain: 'tcg-booster.app',
  },
  // Avisos push: pega aquí la clave PÚBLICA VAPID (ver docs/supabase.md → Avisos push).
  push: {
    vapidPublicKey: 'BPPYNwgtXcd1OqBYy4PiN50YreM3rJPeBVcE1qJCxi_i8GVEAT5cIwXTLbzyQWGtVeE7TaK8ng191ZmGaRejsrQ',
  },
};
