/**
 * Tablas, columnas o funciones que aún no existen en la base de datos (migraciones sin aplicar). Se averigua con el
 * primer error y se recuerda hasta recargar la app, para no repetir en cada carga llamadas que siempre fallan
 * (cada una cuenta como error en Supabase).
 */
const missing = new Set<string>();

/** ¿El error dice que falta la tabla o la función? (PostgREST: PGRST205 / PGRST202; Postgres: 42P01 / 42883). */
export function isMissingObject(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === 'PGRST205' || code === 'PGRST202' || code === '42P01' || code === '42883';
}

/** ¿El error dice que falta una columna? (PostgREST: PGRST204; Postgres: 42703). */
export function isMissingColumn(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === 'PGRST204' || code === '42703';
}

export function knownMissing(key: string): boolean {
  return missing.has(key);
}

export function markMissing(key: string): void {
  missing.add(key);
}
