import { DOCUMENT } from '@angular/common';
import { activeSeasonBack } from '../../../core/economy/season-cosmetics';
import { Injectable, inject, signal } from '@angular/core';

/** Estado del dorso de cada juego: aún sin comprobar, imagen lista o sin imagen (dorso "TB"). */
type BackState = 'loading' | 'ready' | 'missing';

/**
 * Dorso por juego: `public/backs/<gameId>.jpg` (se sirve en `/backs/<gameId>.jpg`).
 * Variantes por tipo de carta: `public/backs/<gameId>-<variante>.jpg` (p. ej. los líderes de
 * One Piece tienen el dorso rojo: `one-piece-leader.jpg`); si la variante no existe se usa
 * el del juego, y si tampoco, el dorso "TB".
 * Cada imagen se comprueba una sola vez; así no hay 404 repetidos ni parpadeos.
 */
@Injectable({ providedIn: 'root' })
export class CardBackService {
  private readonly doc = inject(DOCUMENT);
  private readonly states = signal<ReadonlyMap<string, BackState>>(new Map());
  private readonly probes = new Map<string, Promise<boolean>>();

  static path(gameId: string): string {
    // JPG a ~630 px de ancho: ligeros para la PWA (las esquinas las recorta el componente).
    return `backs/${encodeURIComponent(gameId)}.jpg`;
  }

  /** URL de la imagen si ya está cargada (variante o, si no, la del juego); null si no hay. */
  url(gameId: string | undefined, variant?: string | null): string | null {
    if (!gameId) return null;
    // Dorso del pase de temporada elegido por el usuario: sustituye al de todos los juegos.
    const season = activeSeasonBack();
    if (season) {
      const s = this.ready(season);
      if (s) return s;
    }
    if (variant) {
      const v = this.ready(`${gameId}-${variant}`);
      if (v) return v;
    }
    return this.ready(gameId);
  }

  private ready(key: string): string | null {
    const state = this.states().get(key);
    // Se llama desde computed(): no se puede escribir un signal aquí, se carga después.
    if (state === undefined) queueMicrotask(() => void this.preload(key));
    return state === 'ready' ? CardBackService.path(key) : null;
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
