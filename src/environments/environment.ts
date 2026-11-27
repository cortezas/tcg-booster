import { AppConfig } from '../app/core/config/app-config';

/**
 * Configuración de la app. Los valores públicos de Supabase (URL y anon key)
 * no son secretos, pero no los subas si el repo deja de ser privado.
 * TODO(supabase): rellenar y cambiar collectionBackend a 'supabase' cuando se conecte.
 */
export const environment: AppConfig = {
  collectionBackend: 'indexeddb',
  supabase: {
    url: '',
    anonKey: '',
  },
};
