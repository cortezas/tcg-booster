import { Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { APP_CONFIG } from '../config/app-config';

/**
 * Avisos push (cambios recibidos/aceptados y recordatorio de racha). Usa el service worker de
 * Angular (solo en build de producción) y guarda la suscripción en `push_subscriptions`.
 * Los envía la Edge Function `notify`. En iPhone solo funciona con la app añadida a inicio.
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly sw = inject(SwPush);
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly key = inject(APP_CONFIG).push?.vapidPublicKey ?? '';

  /** ¿Se pueden ofrecer avisos? (SW activo, clave configurada, Supabase y API de notificaciones) */
  readonly available =
    this.sw.isEnabled && !!this.key && this.supabase.enabled && typeof Notification !== 'undefined';

  /** Suscripción actual de este dispositivo (null = avisos apagados). */
  readonly subscription = toSignal(this.sw.subscription, { initialValue: null });
  readonly busy = signal(false);

  /** Permiso del navegador: 'default' | 'granted' | 'denied'. */
  permission(): NotificationPermission | 'unsupported' {
    return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
  }

  async enable(): Promise<void> {
    if (!this.available) throw new Error('Los avisos no están disponibles en este navegador.');
    this.busy.set(true);
    try {
      const sub = await this.sw.requestSubscription({ serverPublicKey: this.key });
      await this.save(sub);
      const db = await this.supabase.client();
      // Aviso de prueba: confirma que todo el circuito funciona.
      void db.functions.invoke('notify', { body: { kind: 'test' } });
    } finally {
      this.busy.set(false);
    }
  }

  /**
   * Al abrir la app con sesión: si el permiso está dado, vuelve a guardar la suscripción de este dispositivo en el
   * servidor (y la crea si el móvil no tiene). Antes solo se guardaba al pulsar «Activar avisos»: si el móvil la
   * renovaba (iPhone lo hace) o se activó en una versión anterior, el interruptor salía encendido pero el servidor no
   * tenía a dónde mandar nada (11-12-2026: 5 personas guardadas).
   */
  async sync(): Promise<void> {
    if (!this.available || Notification.permission !== 'granted') return;
    try {
      let sub = await firstValueFrom(this.sw.subscription);
      // Suscrita con otra clave pública: no vale, se rehace.
      if (sub && !sameKey(sub, this.key)) {
        await sub.unsubscribe().catch(() => undefined);
        sub = null;
      }
      if (!sub) sub = await this.sw.requestSubscription({ serverPublicKey: this.key });
      await this.save(sub);
    } catch {
      /* sin red o el navegador no deja: la próxima vez */
    }
  }

  private async save(sub: PushSubscription): Promise<void> {
    const json = sub.toJSON();
    const db = await this.supabase.client();
    const { error } = await db.from('push_subscriptions').upsert(
      { endpoint: sub.endpoint, p256dh: json.keys?.['p256dh'] ?? '', auth: json.keys?.['auth'] ?? '' },
      { onConflict: 'endpoint' },
    );
    if (error) throw error;
  }

  async disable(): Promise<void> {
    this.busy.set(true);
    try {
      const sub = await firstValueFrom(this.sw.subscription);
      if (sub) {
        const db = await this.supabase.client();
        await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await this.sw.unsubscribe();
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** Avisos del mercadillo y de duelos (sin bloquear). */
  notify(body: { kind: 'market'; listingId: number } | { kind: 'duel'; duelId: number }): void {
    if (!this.supabase.enabled) return;
    void this.supabase
      .client()
      .then((db) => db.functions.invoke('notify', { body }))
      .catch(() => undefined);
  }

  /** Avisa a la otra parte de un intercambio (sin bloquear: si falla, no pasa nada). */
  notifyTrade(tradeId: number): void {
    if (!this.supabase.enabled) return;
    void this.supabase
      .client()
      .then((db) => db.functions.invoke('notify', { body: { kind: 'trade', tradeId } }))
      .catch(() => undefined);
  }
}

/** ¿La suscripción se hizo con esta clave pública VAPID (base64url)? Sin dato, se da por buena. */
export function sameKey(sub: { options?: { applicationServerKey?: ArrayBuffer | null } }, key: string): boolean {
  const raw = sub.options?.applicationServerKey;
  if (!raw) return true;
  const b64 = btoa(String.fromCharCode(...new Uint8Array(raw)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return b64 === key.replace(/=+$/, '');
}
