import { DestroyRef, Injectable, Injector, computed, inject, signal } from '@angular/core';

import { CollectionService } from '../collection/collection.service';
import { CatalogService } from '../data/catalog.service';
import { CardValuesService, ValueRef } from '../economy/card-values.service';
import { GameId, RarityTier } from '../models';
import { Grading, gradingBlock, gradingPrice, gradingStatus } from './grading';
import { GRADING_CONFIG } from './grading-config';

/** La carta que se manda a tasar. */
export interface GradingTarget {
  cardId: string;
  gameId: GameId;
  expansionId: string;
  rarity: string;
  tier: RarityTier;
}

/** Aviso «Ya está tasada» (tarjeta flotante de la shell, como el de subir de nivel). */
export interface GradedNotice {
  id: string;
  /** Cuántas han quedado listas a la vez. */
  count: number;
  name: string | null;
}

const SEEN_KEY = 'tb-graded-seen';

/**
 * Tasaciones del usuario (fase 2 de «Bóveda · Tasación»): lista, cuenta atrás, mandar, acelerar y revelar.
 * El almacén (local o Supabase) lo pone `CollectionService`; aquí solo el estado de la pantalla.
 * Mientras hay alguna en curso, `now` avanza cada segundo; al cumplirse la hora se vuelve a pedir la lista
 * (el servidor no da la nota hasta entonces).
 */
@Injectable({ providedIn: 'root' })
export class GradingService {
  private readonly collection = inject(CollectionService);
  private readonly values = inject(CardValuesService);
  /** El catálogo solo hace falta para el nombre del aviso (y necesita HttpClient): se pide al usarlo. */
  private readonly injector = inject(Injector);

  readonly list = signal<Grading[]>([]);
  readonly loaded = signal(false);
  readonly now = signal(Date.now());
  private timer: ReturnType<typeof setInterval> | null = null;
  private refreshing = false;
  /** Última vez que se pidió la lista por una que se cumplía (si el reloj del móvil va adelantado, no insistir cada segundo). */
  private lastRefresh = 0;

  readonly inProgress = computed(() => this.list().filter((g) => gradingStatus(g, this.now()) === 'grading'));
  readonly ready = computed(() => this.list().filter((g) => gradingStatus(g, this.now()) === 'ready'));
  readonly revealed = computed(() => this.list().filter((g) => g.revealedAt));
  /** Reveladas y no puestas a la venta (vitrina). */
  readonly shelf = computed(() => this.revealed().filter((g) => !g.listingId));
  /** Sin revelar (en curso o listas): para el aviso «Mis tasaciones». */
  readonly pending = computed(() => this.list().filter((g) => !g.revealedAt));

  /** Aviso de tasación lista (null = nada que avisar). */
  readonly notice = signal<GradedNotice | null>(null);
  /** Tasación que se revela a pantalla completa desde la shell (aviso, inventario, vitrina). */
  readonly revealing = signal<string | null>(null);
  /** Funda de otro usuario abierta desde su vitrina o el muro (solo para verla). */
  readonly viewing = signal<{ grading: Grading; owner: string | null } | null>(null);
  /** Las que ya se avisaron o se vieron (en este dispositivo), para no repetir el aviso. */
  private readonly seen = readSeen();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTimer());
  }

  /** ¿Se puede tasar algo con este almacén y este juego? */
  available(gameId?: string): boolean {
    return this.collection.gradingAvailable() && !(gameId && GRADING_CONFIG.excludedGames.includes(gameId));
  }

  /** Por qué no se puede tasar esta carta (o null). */
  block(gameId: string, count: number): string | null {
    return gradingBlock(gameId, count, GRADING_CONFIG);
  }

  /** Lo que cuesta fabricar la carta (su valor). */
  value(ref: ValueRef): number {
    return this.values.craft(ref);
  }

  price(ref: ValueRef, express: boolean): number {
    return gradingPrice(this.values.craft(ref), express, GRADING_CONFIG);
  }

  /** Carga (o vuelve a cargar) la lista. */
  async load(): Promise<void> {
    try {
      this.list.set(await this.collection.getGradings());
      this.now.set(Date.now());
      this.checkReady();
    } finally {
      this.loaded.set(true);
      this.syncTimer();
    }
  }

  /** Carga una vez (las pantallas lo llaman al abrirse). */
  ensureLoaded(): void {
    if (!this.loaded() && !this.loading) {
      this.loading = this.load()
        .catch(() => undefined)
        .finally(() => (this.loading = null));
    }
  }
  private loading: Promise<unknown> | null = null;

  async start(t: GradingTarget, express: boolean): Promise<Grading> {
    const ref = { gameId: t.gameId, expansionId: t.expansionId, rarity: t.rarity, tier: t.tier };
    const grading = await this.collection.startGrading({ ...t, express, price: this.price(ref, express) });
    this.list.update((l) => [grading, ...l]);
    if (grading.grade) this.markSeen(grading.id);
    this.now.set(Date.now());
    this.syncTimer();
    return grading;
  }

  async rush(id: string): Promise<Grading> {
    const grading = await this.collection.rushGrading(id);
    this.markSeen(id);
    this.replace(grading);
    return grading;
  }

  async reveal(id: string): Promise<Grading> {
    const grading = await this.collection.revealGrading(id);
    this.markSeen(id);
    if (this.notice()?.id === id) this.notice.set(null);
    this.replace(grading);
    return grading;
  }

  byId(id: string): Grading | undefined {
    return this.list().find((g) => g.id === id);
  }

  openReveal(id: string): void {
    this.markSeen(id);
    this.notice.set(null);
    this.revealing.set(id);
  }

  closeReveal(): void {
    this.revealing.set(null);
    this.viewing.set(null);
  }

  /** Ver la funda de otro (vitrina de un amigo, muro). */
  view(g: Grading, owner: string | null = null): void {
    this.viewing.set({ grading: g, owner });
  }

  dismissNotice(): void {
    this.notice.set(null);
  }

  /** Avisa de las que han quedado listas y aún no se avisaron en este dispositivo. */
  private checkReady(): void {
    const fresh = this.ready().filter((g) => !this.seen.has(g.id));
    if (!fresh.length) return;
    for (const g of fresh) this.markSeen(g.id);
    const first = fresh[0];
    this.notice.set({ id: first.id, count: fresh.length, name: null });
    void this.injector
      .get(CatalogService)
      .cards(first.gameId as GameId, first.expansionId)
      .then((cards) => {
        const name = cards.find((c) => c.id === first.cardId)?.name ?? null;
        if (name && this.notice()?.id === first.id) this.notice.update((n) => (n ? { ...n, name } : n));
      })
      .catch(() => undefined);
  }

  private markSeen(id: string): void {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...this.seen].slice(-300)));
    } catch {
      /* sin almacenamiento: solo se repetiría el aviso */
    }
  }

  private replace(grading: Grading): void {
    this.list.update((l) => l.map((g) => (g.id === grading.id ? grading : g)));
    this.now.set(Date.now());
    this.syncTimer();
  }

  /** Cuenta atrás mientras hay alguna en curso; al cumplirse, pide la nota. */
  private syncTimer(): void {
    const waiting = this.list().some((g) => !g.revealedAt && !g.grade);
    if (waiting && !this.timer) {
      this.timer = setInterval(() => {
        const now = Date.now();
        this.now.set(now);
        const due = this.list().some((g) => !g.grade && now >= g.readyAt);
        if (due && !this.refreshing && now - this.lastRefresh > 5000) {
          this.refreshing = true;
          this.lastRefresh = now;
          void this.load()
            .catch(() => undefined)
            .finally(() => (this.refreshing = false));
        }
      }, 1000);
    } else if (!waiting) {
      this.stopTimer();
    }
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

function readSeen(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}
