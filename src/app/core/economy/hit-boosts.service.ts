import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { isMissingObject, knownMissing, markMissing } from '../social/db-missing';
import { setBoostWindows } from './events';

/** Ventana de horas x2 de hits (tabla `hit_boosts`). */
export interface HitBoost {
  id: number;
  from: number;
  to: number;
  note: string | null;
}

/** Cada cuánto se vuelve a mirar si el admin ha activado horas x2 (y se refresca el aviso de la portada). */
const REFRESH_MS = 60_000;

/**
 * Horas x2 de hits que activa el admin (08-12-2026). Lee las ventanas de hoy en adelante y se las pasa a `events.ts`
 * (`setBoostWindows`), así la «Hora de hits» de siempre (portada, apertura, probabilidades) las usa sin más cambios.
 * `tick` cambia cada minuto y al cargar: las pantallas que enseñan el aviso lo leen para recalcular.
 */
@Injectable({ providedIn: 'root' })
export class HitBoostsService {
  private readonly supabase = inject(SupabaseClientProvider);

  readonly list = signal<readonly HitBoost[]>([]);
  readonly tick = signal(0);
  /** null = aún no se sabe; false = el servidor no tiene la tabla (migración sin aplicar). */
  readonly available = signal<boolean | null>(null);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Empieza a leer las ventanas (una vez, tras iniciar sesión). */
  start(): void {
    if (this.timer || !this.supabase.enabled) return;
    void this.refresh();
    this.timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void this.refresh();
    }, REFRESH_MS);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisible);
  }

  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') void this.refresh();
  };

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisible);
  }

  async refresh(): Promise<void> {
    if (!this.supabase.enabled || knownMissing('hit_boosts')) {
      this.available.set(this.supabase.enabled ? false : null);
      this.tick.update((n) => n + 1);
      return;
    }
    try {
      const db = await this.supabase.client();
      // Desde hace un día: lo activo ahora y lo programado.
      const since = new Date(Date.now() - 86_400_000).toISOString();
      const { data, error } = await db.from('hit_boosts').select('id, starts_at, ends_at, note').gt('ends_at', since).order('starts_at');
      if (error) {
        if (isMissingObject(error)) {
          markMissing('hit_boosts');
          this.available.set(false);
        }
        return;
      }
      const list = (data as { id: number; starts_at: string; ends_at: string; note: string | null }[]).map((r) => ({
        id: r.id,
        from: Date.parse(r.starts_at),
        to: Date.parse(r.ends_at),
        note: r.note,
      }));
      this.available.set(true);
      this.list.set(list);
      setBoostWindows(list);
    } catch {
      /* sin conexión: se queda con lo último */
    } finally {
      this.tick.update((n) => n + 1);
    }
  }

  // ── Admin ──

  /** Activa horas x2 desde `from` durante `hours` horas. */
  async create(from: number, hours: number, note?: string): Promise<void> {
    const db = await this.supabase.client();
    const { error } = await db.from('hit_boosts').insert({
      starts_at: new Date(from).toISOString(),
      ends_at: new Date(from + hours * 3_600_000).toISOString(),
      note: note?.trim() || null,
    });
    if (error) throw new Error(isMissingObject(error) ? 'Falta aplicar la migración de las horas x2' : error.message);
    await this.refresh();
  }

  /** Termina ya una ventana activa (o la acorta a ahora). */
  async endNow(id: number): Promise<void> {
    const db = await this.supabase.client();
    const now = Date.now();
    const w = this.list().find((x) => x.id === id);
    if (w && w.from >= now) return this.remove(id);
    const { error } = await db.from('hit_boosts').update({ ends_at: new Date(now).toISOString() }).eq('id', id);
    if (error) throw new Error(error.message);
    await this.refresh();
  }

  async remove(id: number): Promise<void> {
    const db = await this.supabase.client();
    const { error } = await db.from('hit_boosts').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await this.refresh();
  }
}
