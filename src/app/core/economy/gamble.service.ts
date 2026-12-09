import { Injectable, computed, inject, signal } from '@angular/core';

import { CollectionRepository } from '../collection/collection.repository';
import { CollectionService } from '../collection/collection.service';
import { SupabaseClientProvider } from '../auth/supabase-client';
import { madridDay } from './limits';
import { seasonStartMs } from './season';
import { SeasonService } from './season.service';
import { ShopService } from './shop.service';
import { addDays, freeIsPremium, GambleFeedItem, GambleMode, GambleSpin, segmentOf, weekMonday } from './gamble';

/**
 * Ruleta «Gambling» (09-12-2026): lo tuyo (gratis de hoy, racha, historial) y la tirada. Con cuenta, el resultado y los
 * premios los decide y entrega el servidor (`gamble_spin`); aquí se refrescan monedero, sobres, límite diario,
 * comodines de carta.
 */
@Injectable({ providedIn: 'root' })
export class GambleService {
  private readonly repo = inject(CollectionRepository);
  private readonly collection = inject(CollectionService);
  private readonly season = inject(SeasonService);
  private readonly shop = inject(ShopService);
  /** Sin Supabase (modo demo) la ruleta va en este dispositivo. */
  readonly local = !inject(SupabaseClientProvider).enabled;

  readonly loaded = signal(false);
  readonly error = signal(false);
  private readonly today = signal(madridDay());
  private readonly freeUsed = signal(false);
  private readonly days = signal<ReadonlySet<string>>(new Set());
  readonly recent = signal<readonly GambleSpin[]>([]);
  readonly feed = signal<readonly GambleFeedItem[]>([]);
  private loading: Promise<void> | null = null;

  /** La tirada gratis de hoy está lista. */
  readonly freeReady = computed(() => this.loaded() && !this.freeUsed());
  /** La gratis de hoy usa la rueda premium (domingo tras tirar de lunes a sábado). */
  readonly freePremium = computed(() => freeIsPremium(this.days(), this.today()));

  /** Racha de esta semana (lunes a domingo). */
  readonly week = computed(() => {
    const today = this.today();
    const mon = weekMonday(today);
    const days = this.days();
    return ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => {
      const day = addDays(mon, i);
      return { d, day, done: days.has(day), today: day === today, future: day > today, sunday: i === 6 };
    });
  });
  /** Días seguidos con tirada (hasta hoy, o hasta ayer si hoy aún no has tirado). */
  readonly streak = computed(() => {
    const days = this.days();
    let d = this.today();
    if (!days.has(d)) d = addDays(d, -1);
    let n = 0;
    while (days.has(d)) {
      n++;
      d = addDays(d, -1);
    }
    return n;
  });

  ensureLoaded(): Promise<void> {
    // Pasada la medianoche, la gratis vuelve: se relee.
    if (this.loaded() && this.today() !== madridDay()) this.loading = null;
    return (this.loading ??= this.load());
  }

  async load(): Promise<void> {
    this.error.set(false);
    try {
      const s = await this.repo.gambleSummary(seasonStartMs());
      this.today.set(madridDay());
      this.freeUsed.set(s.freeUsed);
      this.days.set(new Set(s.days));
      this.recent.set(s.recent);
      this.loaded.set(true);
      void this.repo.gambleFeed().then((f) => this.feed.set(f), () => undefined);
    } catch (err) {
      this.loading = null;
      this.error.set(true);
      throw err;
    }
  }

  /**
   * Tira. El premio ya está entregado en el servidor, pero en pantalla solo se cobra: lo ganado (polvo, historial,
   * racha, sobres) se enseña al llamar a `reveal(sp)` (cuando la rueda para en esa tirada) o `settle()` (al acabar o
   * si sales de la pantalla a mitad). Así el polvo no sube antes de que pare la rueda.
   */
  async spin(mode: GambleMode, qty: 1 | 5): Promise<{ spins: GambleSpin[]; reveal: (sp: GambleSpin) => void; settle: () => void }> {
    const { spins, dust } = await this.repo.gambleSpin(mode, qty);
    if (mode === 'gratis') this.freeUsed.set(true);
    const won = spins.reduce((n, sp) => n + (segmentOf(sp).reward.dust ?? 0), 0);
    // Saldo tras pagar, sin los premios todavía.
    this.collection.setWallet({ ...this.collection.wallet(), dust: dust - won });
    const pending = new Set(spins);
    const reveal = (sp: GambleSpin) => {
      if (!pending.delete(sp)) return;
      const r = segmentOf(sp).reward;
      if (r.dust) this.collection.setWallet({ ...this.collection.wallet(), dust: this.collection.wallet().dust + r.dust });
      if (r.wild) this.season.addGambleItem(`spin:${sp.id}`, r.wild);
    };
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      for (const sp of [...pending]) reveal(sp);
      // Al final, el saldo exacto del servidor.
      this.collection.setWallet({ ...this.collection.wallet(), dust });
      const day = spins[0]?.day ?? madridDay();
      this.days.update((d) => new Set([...d, day]));
      this.recent.update((r) => [...[...spins].reverse(), ...r].slice(0, 20));
      if (spins.some((sp) => segmentOf(sp).reward.pack)) void this.shop.reload().catch(() => undefined);
      if (spins.some((sp) => segmentOf(sp).reward.bonus)) this.collection.refreshPackLimit();
    };
    return { spins, reveal, settle };
  }
}
