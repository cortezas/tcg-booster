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
      const json = sub.toJSON();
      const db = await this.supabase.client();
      const { error } = await db.from('push_subscriptions').upsert(
        { endpoint: sub.endpoint, p256dh: json.keys?.['p256dh'] ?? '', auth: json.keys?.['auth'] ?? '' },
        { onConflict: 'endpoint' },
      );
      if (error) throw error;
      // Aviso de prueba: confirma que todo el circuito funciona.
      void db.functions.invoke('notify', { body: { kind: 'test' } });
    } finally {
      this.busy.set(false);
    }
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
