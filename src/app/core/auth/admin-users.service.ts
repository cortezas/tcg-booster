import { Injectable, inject } from '@angular/core';

import { SupabaseClientProvider } from './supabase-client';

export interface AdminUser {
  id: string;
  username: string;
  isAdmin: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

/** Sobres de hoy de una persona: gastados y extra que le ha dado un admin. */
export interface PacksToday {
  used: number;
  extra: number;
}

type AdminRequest =
  | { action: 'list' }
  | { action: 'create'; username: string; password: string }
  | { action: 'set-password'; userId: string; password: string }
  | { action: 'delete'; userId: string };

/**
 * Cliente de la Edge Function `admin-users` (supabase/functions/admin-users).
 * La service key nunca llega al navegador: la función valida el JWT y el rol.
 */
@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private readonly supabase = inject(SupabaseClientProvider);

  async list(): Promise<AdminUser[]> {
    return (await this.call<{ users: AdminUser[] }>({ action: 'list' })).users;
  }

  async create(username: string, password: string): Promise<{ id: string; username: string }> {
    return (await this.call<{ user: { id: string; username: string } }>({ action: 'create', username, password }))
      .user;
  }

  async setPassword(userId: string, password: string): Promise<void> {
    await this.call({ action: 'set-password', userId, password });
  }

  async remove(userId: string): Promise<void> {
    await this.call({ action: 'delete', userId });
  }

  /**
   * Sobres gastados hoy y extra de cada persona (RPC `admin_packs_today`). null si el servidor aún no tiene la
   * función (migración `20261207100000_admin_pack_bonus.sql` sin aplicar).
   */
  async packsToday(): Promise<Map<string, PacksToday> | null> {
    const db = await this.supabase.client();
    const { data, error } = await db.rpc('admin_packs_today');
    if (error) {
      if (error.code === 'PGRST202' || error.code === '42883') return null;
      throw new Error('No se pudieron leer los sobres de hoy.');
    }
    const rows = (data ?? []) as { user_id: string; used: number; extra: number }[];
    return new Map(rows.map((r) => [r.user_id, { used: r.used, extra: r.extra }]));
  }

  /** Suma (o resta, en negativo) sobres extra de hoy a alguien. Devuelve el extra que le queda. */
  async grantPacks(userId: string, add: number): Promise<number> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new Error('Sin conexión.');
    const db = await this.supabase.client();
    const { data, error } = await db.rpc('admin_grant_packs', { p_user: userId, p_add: add });
    if (error) throw new Error('No se pudieron dar los sobres. Inténtalo de nuevo.');
    return data as number;
  }

  private async call<T>(body: AdminRequest): Promise<T> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Sin conexión. Conéctate para gestionar usuarios.');
    }
    const db = await this.supabase.client();
    const { data, error } = await db.functions.invoke<T>('admin-users', { body });
    if (error) throw new Error(await functionErrorMessage(error));
    return data as T;
  }
}

/** Extrae el `{ error }` en español que devuelve la función; si no, un mensaje genérico. */
async function functionErrorMessage(error: unknown): Promise<string> {
  const context = (error as { context?: unknown }).context;
  if (context instanceof Response) {
    try {
      const body = (await context.clone().json()) as { error?: string };
      if (body.error) return body.error;
    } catch {
      /* respuesta sin JSON */
    }
  }
  const name = (error as { name?: string }).name;
  if (name === 'FunctionsFetchError') return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  return 'No se pudo completar la operación. Inténtalo de nuevo.';
}
