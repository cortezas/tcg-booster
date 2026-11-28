import { Injectable, inject } from '@angular/core';

import { SupabaseClientProvider } from './supabase-client';

export interface AdminUser {
  id: string;
  username: string;
  isAdmin: boolean;
  createdAt: string;
  lastSignInAt: string | null;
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
