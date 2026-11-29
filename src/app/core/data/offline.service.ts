import { Injectable, inject, signal } from '@angular/core';

import { GameId } from '../models';
import { CatalogService } from './catalog.service';

const STORAGE_KEY = 'tb-offline';

/**
 * Descargar una expansión para abrir sobres sin conexión: baja su lista de cartas y todas sus imágenes.
 * Las imágenes las guarda el service worker (`public/sw.js`, caché `tb-card-images-v1`) al pedirlas;
 * los datos, el de Angular (assets lazy). Se recuerda por dispositivo qué expansiones están descargadas.
 */
@Injectable({ providedIn: 'root' })
export class OfflineService {
  private readonly catalog = inject(CatalogService);
  private readonly saved = signal<ReadonlySet<string>>(this.read());
  /** Descarga en curso: clave y progreso (0..1). */
  readonly progress = signal<{ key: string; done: number; total: number } | null>(null);

  static key(gameId: GameId, expansionId: string): string {
    return `${gameId}/${expansionId}`;
  }

  isSaved(gameId: GameId, expansionId: string): boolean {
    return this.saved().has(OfflineService.key(gameId, expansionId));
  }

  async download(gameId: GameId, expansionId: string): Promise<{ ok: number; failed: number }> {
    const key = OfflineService.key(gameId, expansionId);
    const cards = await this.catalog.cards(gameId, expansionId);
    const urls = [
      ...new Set(cards.flatMap((c) => [c.imageSmall, c.imageLarge, c.imageBack]).filter((u): u is string => !!u && !u.startsWith('data:'))),
    ];
    let done = 0;
    let failed = 0;
    this.progress.set({ key, done, total: urls.length });
    const queue = [...urls];
    const worker = async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        try {
          const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
          if (!res.ok) failed++;
          await res.arrayBuffer().catch(() => undefined);
        } catch {
          // Sin CORS: el navegador al menos la deja en su caché HTTP.
          await fetch(url, { mode: 'no-cors' }).catch(() => failed++);
        }
        this.progress.set({ key, done: ++done, total: urls.length });
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    this.progress.set(null);
    this.saved.update((s) => new Set(s).add(key));
    this.write();
    return { ok: urls.length - failed, failed };
  }

  private read(): ReadonlySet<string> {
    try {
      return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  }

  private write(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.saved()]));
    } catch {
      /* sin almacenamiento: solo no se recuerda */
    }
  }
}
