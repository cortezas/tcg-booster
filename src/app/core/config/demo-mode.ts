/**
 * Modo demo: colección local aparte (IndexedDB "tcg-booster-demo"), sin login ni Supabase.
 * Sirve para probar sobres y todo lo demás sin tocar la cuenta de nadie.
 *   Entrar: abrir la app con ?demo=1   ·   Salir: ?demo=0 o el botón de la barra de demo.
 * Se recuerda en sessionStorage (solo esa pestaña/ventana): al cerrar la app, se vuelve al modo normal.
 */
const KEY = 'tb-demo';
const TEST_KEY = 'tb-demo-tests';

let cached: boolean | null = null;

export function isDemoMode(): boolean {
  if (cached !== null) return cached;
  cached = false;
  if (typeof window === 'undefined') return cached;
  try {
    const param = new URLSearchParams(window.location.search).get('demo');
    if (param === '1' || param === 'pruebas') window.sessionStorage.setItem(KEY, '1');
    if (param === 'pruebas') window.sessionStorage.setItem(TEST_KEY, '1');
    if (param === '0' || param === '1') window.sessionStorage.removeItem(TEST_KEY);
    if (param === '0') window.sessionStorage.removeItem(KEY);
    cached = window.sessionStorage.getItem(KEY) === '1';
  } catch {
    cached = false;
  }
  return cached;
}

/**
 * Demo con los juegos en pruebas (`adminOnly`) a la vista: `?demo=pruebas`. Solo local (sin cuenta ni Supabase), para
 * probar juegos a medias (p. ej. las cajas de CS2) sin enseñárselos a nadie ni tocar ninguna cuenta.
 */
export function isDemoTestGames(): boolean {
  if (!isDemoMode()) return false;
  try {
    return window.sessionStorage.getItem(TEST_KEY) === '1';
  } catch {
    return false;
  }
}

export function exitDemoMode(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* nada */
  }
  window.location.assign('/');
}

export const DEMO_DB_NAME = 'tcg-booster-demo';
