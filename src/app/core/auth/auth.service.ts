import { Injectable, computed, inject, signal } from '@angular/core';
import type { User } from '@supabase/supabase-js';

import { APP_CONFIG } from '../config/app-config';
import { isDemoTestGames } from '../config/demo-mode';
import { SupabaseClientProvider } from './supabase-client';

/**
 * Sesión del usuario. Login con usuario + contraseña que da el administrador:
 * por debajo Supabase usa email, así que "raul" se convierte en
 * "raul@<usernameDomain>" (ver docs/supabase.md). Sin Supabase configurado
 * la app funciona en local sin login.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly config = inject(APP_CONFIG);

  private readonly _user = signal<User | null>(null);
  private readonly _ready = signal(!this.supabase.enabled);
  private init?: Promise<void>;

  /** ¿Hace falta iniciar sesión? (solo con Supabase configurado) */
  readonly enabled = this.supabase.enabled;
  readonly user = this._user.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly username = computed(() => {
    const u = this._user();
    if (!u) return null;
    return (u.user_metadata?.['username'] as string | undefined) ?? u.email?.split('@')[0] ?? null;
  });

  /**
   * Admin = app_metadata.role 'admin' (solo lo escribe la service key). Es solo para
   * mostrar la UI: la Edge Function admin-users lo vuelve a comprobar en el servidor.
   */
  /** Admin de verdad, o la demo con juegos en pruebas (`?demo=pruebas`: solo para VER esos juegos, sin servidor). */
  readonly isAdmin = computed(() => this._user()?.app_metadata?.['role'] === 'admin' || isDemoTestGames());

  /** Carga la sesión guardada (idempotente). */
  whenReady(): Promise<void> {
    if (!this.enabled) return Promise.resolve();
    this.init ??= (async () => {
      const db = await this.supabase.client();
      const { data } = await db.auth.getSession();
      this._user.set(data.session?.user ?? null);
      db.auth.onAuthStateChange((_event, session) => this._user.set(session?.user ?? null));
      this._ready.set(true);
    })();
    return this.init;
  }

  async signIn(username: string, password: string): Promise<void> {
    const db = await this.supabase.client();
    const { data, error } = await db.auth.signInWithPassword({
      email: this.toEmail(username),
      password,
    });
    if (error) throw new Error(friendlyError(error.message));
    this._user.set(data.user);
  }

  async signOut(): Promise<void> {
    const db = await this.supabase.client();
    await db.auth.signOut();
    // Montajes de LEGO guardados en el dispositivo: ya están en la cuenta; si se quedaran, la siguiente cuenta que
    // entrara en este dispositivo se los llevaría al juntarlos.
    try {
      localStorage.removeItem('tb-lego-builds-v1');
    } catch {
      /* sin localStorage */
    }
    this._user.set(null);
  }

  /** "Raúl " → "raul@dominio". Si ya es un email se usa tal cual. */
  toEmail(username: string): string {
    const clean = username.trim().toLowerCase();
    if (clean.includes('@')) return clean;
    const slug = clean.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '');
    return `${slug}@${this.config.auth.usernameDomain}`;
  }
}

function friendlyError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Usuario o contraseña incorrectos.';
  if (/fetch|network/i.test(message)) return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  if (/rate limit|too many/i.test(message)) return 'Demasiados intentos. Espera un minuto.';
  return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
}
