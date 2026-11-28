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
  collectionBackend: 'indexeddb',
  supabase: {
    url: '',
    anonKey: '',
  },
  auth: {
    usernameDomain: 'tcg-booster.app',
  },
};
