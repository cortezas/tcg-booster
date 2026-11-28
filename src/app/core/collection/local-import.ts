import type { SupabaseClient } from '@supabase/supabase-js';

import { TcgDb } from './tcg-db';

/** Clave en `meta`: a qué usuario se subió ya la colección local de este dispositivo. */
export const IMPORTED_TO_KEY = 'importedTo';
const DEVICE_ID_KEY = 'deviceId';

export interface LocalImportResult {
  /** Cartas distintas subidas. */
  cards: number;
  /** Sobres del histórico subidos. */
  openings: number;
}

/**
 * Sube la colección local (IndexedDB, de antes de tener cuenta) a Supabase la primera
 * vez que alguien inicia sesión en este dispositivo.
 *
 * - Una sola vez por dispositivo: después queda marcado con el id del usuario y no se
 *   vuelve a importar ni a esa cuenta ni a otra (si un amigo entra en tu móvil no se
 *   lleva tus cartas).
 * - Atómica e idempotente en el servidor (`import_local_collection` + `local_imports`):
 *   si se corta a mitad se reintenta en el siguiente arranque sin duplicar.
 * - La copia local no se borra.
 *
 * Devuelve null si no había nada que importar.
 */
export async function importLocalCollection(
  client: SupabaseClient,
  userId: string,
  db: TcgDb = new TcgDb(),
): Promise<LocalImportResult | null> {
  const done = await db.meta.get(IMPORTED_TO_KEY);
  if (done) return null;

  const [entries, openings] = await Promise.all([db.collection.toArray(), db.packOpenings.toArray()]);
  if (!entries.length && !openings.length) {
    await db.meta.put({ key: IMPORTED_TO_KEY, value: userId });
    return null;
  }

  const deviceId = await getDeviceId(db);
  const { data, error } = await client.rpc('import_local_collection', {
    p_device_id: deviceId,
    p_cards: entries.map((e) => ({
      card_id: e.cardId,
      game_id: e.gameId,
      expansion_id: e.expansionId,
      count: e.count,
      first_obtained_at: new Date(e.firstObtainedAt).toISOString(),
    })),
    p_openings: openings.map((o) => ({
      game_id: o.gameId,
      expansion_id: o.expansionId,
      expansion_name: o.expansionName,
      seed: o.seed,
      opened_at: new Date(o.openedAt).toISOString(),
      cards: o.cards,
    })),
  });
  if (error) throw error;

  await db.meta.put({ key: IMPORTED_TO_KEY, value: userId });
  // false = ya se había importado antes desde este dispositivo (reintento tras un corte).
  return data === false ? null : { cards: entries.length, openings: openings.length };
}

async function getDeviceId(db: TcgDb): Promise<string> {
  const existing = await db.meta.get(DEVICE_ID_KEY);
  if (existing) return existing.value;
  const id = crypto.randomUUID();
  await db.meta.put({ key: DEVICE_ID_KEY, value: id });
  return id;
}
