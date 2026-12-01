import { Injectable, signal } from '@angular/core';

import { GameId } from '../models';

/** Repetidas elegidas en el inventario para ofrecerlas en un cambio (un juego). */
export interface TradeDraft {
  gameId: GameId;
  cardIds: readonly string[];
}

/**
 * Lleva lo elegido en el inventario ("Ofrecer en un cambio") hasta el perfil del amigo que elijas: allí sale ya
 * marcado en "Le puedes dar". Vive solo en memoria.
 */
@Injectable({ providedIn: 'root' })
export class TradeDraftService {
  readonly draft = signal<TradeDraft | null>(null);

  /** Lo devuelve y lo vacía (se usa una vez, al abrir el perfil del amigo). */
  take(): TradeDraft | null {
    const d = this.draft();
    this.draft.set(null);
    return d;
  }
}
