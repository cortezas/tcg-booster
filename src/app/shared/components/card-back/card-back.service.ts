import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

/** Estado del dorso de cada juego: aún sin comprobar, imagen lista o sin imagen (dorso "TB"). */
type BackState = 'loading' | 'ready' | 'missing';

/**
 * Dorso por juego: `public/backs/<gameId>.png` (se sirve en `/backs/<gameId>.png`).
 * Se comprueba una sola vez por juego cargando la imagen; si no existe o falla,
 * las cartas usan el dorso "TB". Así no hay 404 repetidos ni parpadeos.
 */
@Injectable({ providedIn: 'root' })
export class CardBackService {
  private readonly doc = inject(DOCUMENT);
  private readonly states = signal<ReadonlyMap<string, BackState>>(new Map());
  private readonly probes = new Map<string, Promise<boolean>>();

  static path(gameId: string): string {
    return `backs/${encodeURIComponent(gameId)}.png`;
  }

  /** URL de la imagen si ya está cargada; null mientras carga o si no hay. */
  url(gameId: string | undefined): string | null {
    if (!gameId) return null;
    const state = this.states().get(gameId);
    // Se llama desde computed(): no se puede escribir un signal aquí, se carga después.
    if (state === undefined) queueMicrotask(() => void this.preload(gameId));
    return state === 'ready' ? CardBackService.path(gameId) : null;
  }

  /** Carga (una vez) el dorso del juego. Resuelve true si existe. */
  preload(gameId: string): Promise<boolean> {
    let probe = this.probes.get(gameId);
    if (probe) return probe;
    const Img = this.doc.defaultView?.Image;
    if (!Img) return Promise.resolve(false);
    this.set(gameId, 'loading');
    probe = new Promise<boolean>((resolve) => {
      const img = new Img();
      img.decoding = 'async';
      img.onload = () => {
        this.set(gameId, 'ready');
        resolve(true);
      };
      img.onerror = () => {
        this.set(gameId, 'missing');
        resolve(false);
      };
      img.src = CardBackService.path(gameId);
    });
    this.probes.set(gameId, probe);
    return probe;
  }

  private set(gameId: string, state: BackState): void {
    this.states.update((m) => new Map(m).set(gameId, state));
  }
}
