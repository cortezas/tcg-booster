import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/** Si la versión nueva llega en estos primeros ms tras abrir la app, se recarga sola. */
const AUTO_RELOAD_WINDOW_MS = 6000;
/** Cada cuánto se busca una versión nueva con la app abierta. */
const CHECK_EVERY_MS = 30 * 60 * 1000;

/**
 * Mantiene al día la PWA instalada. El service worker de Angular sirve la versión cacheada
 * y descarga la nueva en segundo plano; sin esto, en el acceso directo del móvil hace falta
 * cerrar y abrir la app (a veces dos veces) para ver los cambios.
 * - Busca actualizaciones al abrir, al volver a la app y cada 30 min.
 * - Si llega justo al abrir, recarga sola; si no, avisa ("Actualizar") para no cortar nada
 *   (nunca recarga sola en mitad de una apertura de sobre).
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly sw = inject(SwUpdate);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly startedAt = Date.now();

  /** Hay una versión nueva descargada y lista para usar. */
  readonly ready = signal(false);
  /**
   * El servidor no deja comprobar versiones (p. ej. la vista previa de Vercel pide volver a iniciar sesión):
   * la app seguiría con la versión guardada para siempre. Se avisa con «Volver a entrar».
   */
  readonly blocked = signal(false);

  start(): void {
    if (!this.sw.isEnabled) return;
    const win = this.doc.defaultView;

    this.sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => {
        const justOpened = Date.now() - this.startedAt < AUTO_RELOAD_WINDOW_MS;
        if (justOpened && !this.inPackOpening()) void this.apply();
        else this.ready.set(true);
      });

    // Versión rota en caché (p. ej. archivos borrados en el servidor): recargar del todo.
    this.sw.unrecoverable.subscribe(() => win?.location.reload());

    const check = () => void this.sw.checkForUpdate().catch(() => undefined);
    check();
    void this.reachServer().then((r) => this.blocked.set(r === 'blocked'));
    this.doc.addEventListener('visibilitychange', () => {
      if (this.doc.visibilityState === 'visible') check();
    });
    win?.setInterval(check, CHECK_EVERY_MS);
  }

  /** Activa la versión nueva y recarga. */
  async apply(): Promise<void> {
    try {
      await this.sw.activateUpdate();
    } finally {
      this.doc.defaultView?.location.reload();
    }
  }

  /**
   * «Deslizar para actualizar»: busca una versión nueva y recarga la app (con la nueva si la hay).
   * Devuelve 'blocked' u 'offline' sin recargar cuando no llega al servidor.
   */
  async refresh(): Promise<'blocked' | 'offline' | void> {
    const win = this.doc.defaultView;
    if (!win) return;
    if (!win.navigator.onLine) return 'offline';
    if (this.sw.isEnabled) {
      const reach = await this.reachServer();
      this.blocked.set(reach === 'blocked');
      if (reach !== 'ok') return reach;
      try {
        const found = await Promise.race([
          this.sw.checkForUpdate(),
          new Promise<boolean>((resolve) => win.setTimeout(() => resolve(false), 8000)),
        ]);
        if (found) await this.sw.activateUpdate();
      } catch {
        // Se recarga igualmente.
      }
    }
    win.location.reload();
  }

  /** Carga la app saltándose el service worker (pasa por el inicio de sesión de Vercel si hace falta). */
  reenter(): void {
    const win = this.doc.defaultView;
    if (win) win.location.href = `${win.location.origin}/?ngsw-bypass=true`;
  }

  /** ¿Responde el servidor con el manifiesto de versiones? (sin caché y sin pasar por el service worker). */
  private async reachServer(): Promise<'ok' | 'blocked' | 'offline'> {
    if (!this.sw.isEnabled) return 'ok';
    try {
      const res = await fetch(`ngsw.json?ngsw-bypass=true&t=${Date.now()}`, { cache: 'no-store', redirect: 'manual' });
      if (res.type === 'opaqueredirect' || !res.ok) return 'blocked';
      return (res.headers.get('content-type') ?? '').includes('json') ? 'ok' : 'blocked';
    } catch {
      return 'offline'; // Red caída o inestable: no es motivo para avisar.
    }
  }

  private inPackOpening(): boolean {
    return /\/open(\?|$)/.test(this.router.url);
  }
}
