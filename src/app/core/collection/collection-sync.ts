import Dexie, { Table } from 'dexie';

/**
 * Copia en el dispositivo de la colección online, para no bajarla entera en cada arranque (16-12-2026: el tráfico de
 * Supabase pasaba el límite del plan gratis). Cada arranque pide solo las filas con `updated_at` posterior a la última
 * vista (con margen), y una vez al día, entera.
 */
export interface SyncRow {
  card_id: string;
  game_id: string;
  expansion_id: string;
  count: number;
  reverse_count?: number;
  first_obtained_at: string;
  updated_at?: string;
}

export interface SyncSnapshot {
  /** Usuario dueño de la copia. */
  uid: string;
  rows: SyncRow[];
  /** `updated_at` más alto visto (hora del servidor). */
  maxUpdated: string | null;
  /** Última descarga completa (ms, hora del dispositivo). */
  fullAt: number;
}

/** Cada cuánto se baja la colección entera aunque haya copia. */
export const FULL_SYNC_EVERY_MS = 24 * 60 * 60 * 1000;
/** Margen al pedir los cambios: una transacción que empezó antes puede confirmarse después de la última lectura. */
export const SYNC_OVERLAP_MS = 5 * 60 * 1000;

/** ¿Hay que bajarla entera? Sin copia, sin `updated_at` (antes de la migración) o con la copia de hace más de un día. */
export function needsFullSync(snap: SyncSnapshot | null | undefined, now: number): boolean {
  return !snap || !snap.maxUpdated || now - snap.fullAt > FULL_SYNC_EVERY_MS;
}

/** Desde cuándo pedir los cambios (ISO, hora del servidor), con margen. */
export function changesSince(snap: SyncSnapshot): string {
  return new Date(Date.parse(snap.maxUpdated!) - SYNC_OVERLAP_MS).toISOString();
}

/** Mezcla los cambios en la copia (por carta: gana la fila nueva) y devuelve la copia nueva. */
export function mergeRows(snap: SyncSnapshot, changes: readonly SyncRow[]): SyncSnapshot {
  if (!changes.length) return snap;
  const byId = new Map(snap.rows.map((r) => [r.card_id, r]));
  for (const r of changes) byId.set(r.card_id, r);
  return { ...snap, rows: [...byId.values()], maxUpdated: maxUpdatedOf(changes, snap.maxUpdated) };
}

/** `updated_at` más alto de unas filas (o `prev` si ninguna lo supera). */
export function maxUpdatedOf(rows: readonly SyncRow[], prev: string | null = null): string | null {
  let best = prev;
  for (const r of rows) if (r.updated_at && (!best || Date.parse(r.updated_at) > Date.parse(best))) best = r.updated_at;
  return best;
}

class SyncDb extends Dexie {
  snapshots!: Table<SyncSnapshot, string>;
  constructor() {
    super('tcg-booster-sync');
    this.version(1).stores({ snapshots: 'uid' });
  }
}

let db: SyncDb | null = null;
const syncDb = () => (db ??= new SyncDb());

/** Copia guardada del usuario (null si no hay o IndexedDB no está disponible). */
export async function readSnapshot(uid: string): Promise<SyncSnapshot | null> {
  try {
    return (await syncDb().snapshots.get(uid)) ?? null;
  } catch {
    return null;
  }
}

export async function writeSnapshot(snap: SyncSnapshot): Promise<void> {
  try {
    await syncDb().snapshots.put(snap);
  } catch {
    /* sin IndexedDB: la próxima vez se baja entera */
  }
}

export async function dropSnapshot(uid: string): Promise<void> {
  try {
    await syncDb().snapshots.delete(uid);
  } catch {
    /* nada que borrar */
  }
}
