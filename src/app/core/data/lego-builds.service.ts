import { Injectable, inject, signal } from '@angular/core';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { isDemoMode } from '../config/demo-mode';
import { isMissingObject, knownMissing, markMissing } from '../social/db-missing';
import { BloquesSave, EMPTY_BUILD, LegoBuild, mergeBuild, sameBuild, validSave } from './lego-builds';

/** Todo lo montado, en una clave por modo (el demo nunca toca lo de la cuenta). */
const storeKey = () => (isDemoMode() ? 'tb-demo-lego-builds-v1' : 'tb-lego-builds-v1');
/** Claves de antes (una por set): se pasan a la nueva la primera vez. */
const OLD_SAVE = /^tb-bloques-(?!best-)(.+)$/;
const OLD_BEST = /^tb-bloques-best-(.+)$/;
/** Espera tras el último cambio antes de subirlo (al colocar piezas se guarda a cada una). */
const FLUSH_MS = 2500;

interface Row {
  set_id: string;
  best_ms: number | null;
  builds: number;
  save: unknown;
  updated_at: string;
}

/**
 * Montajes de LEGO (08-12-2026): lo que llevas a medias, tu mejor tiempo y cuántas veces has montado cada set. Se
 * guarda en el dispositivo (localStorage) y, con cuenta, en `lego_builds`: al entrar se juntan (`mergeBuild`) y cada
 * cambio se sube a los pocos segundos. Lo leen el montador, la Vitrina, la tira de sets, los logros y las misiones.
 */
@Injectable({ providedIn: 'root' })
export class LegoBuildsService {
  private readonly supabase = inject(SupabaseClientProvider);

  readonly builds = signal<ReadonlyMap<string, LegoBuild>>(this.readLocal());
  /** Ya se ha juntado con la cuenta (o no hay cuenta). */
  readonly synced = signal(!this.remote);
  private started = false;
  private readonly dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  private get remote(): boolean {
    return this.supabase.enabled && !isDemoMode() && !knownMissing('lego_builds');
  }

  get(id: string): LegoBuild {
    return this.builds().get(id) ?? EMPTY_BUILD;
  }
  best(id: string): number | null {
    return this.get(id).best;
  }
  save(id: string): BloquesSave | null {
    return this.get(id).save;
  }
  placed(id: string): number {
    return this.get(id).save?.placed.length ?? 0;
  }

  /** Guarda (o borra, con null) el set a medias. */
  setSave(id: string, save: BloquesSave | null): void {
    this.update(id, (b) => ({ ...b, save, at: Date.now() }));
  }

  /** Set terminado: suma un montaje, borra el «a medias» y guarda el tiempo si es récord. ¿Es récord? */
  finish(id: string, ms: number): boolean {
    const prev = this.best(id);
    const record = !prev || ms < prev;
    this.update(id, (b) => ({ best: record ? ms : b.best, builds: b.builds + 1, save: null, at: Date.now() }), true);
    return record;
  }

  /** Junta lo del dispositivo con la cuenta (una vez, tras iniciar sesión). */
  start(): void {
    if (this.started) return;
    this.started = true;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') void this.flush();
      });
    }
    void this.pull();
  }

  private update(id: string, fn: (b: LegoBuild) => LegoBuild, now = false): void {
    const next = new Map(this.builds());
    next.set(id, fn(this.get(id)));
    this.builds.set(next);
    this.writeLocal(next);
    if (!this.remote) return;
    this.dirty.add(id);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), now ? 0 : FLUSH_MS);
  }

  private async pull(): Promise<void> {
    if (!this.remote) return this.synced.set(true);
    try {
      const db = await this.supabase.client();
      const { data, error } = await db.from('lego_builds').select('set_id, best_ms, builds, save, updated_at');
      if (error) {
        if (isMissingObject(error)) markMissing('lego_builds');
        return;
      }
      const local = this.builds();
      const remote = new Map(
        (data as Row[]).map((r) => [
          r.set_id,
          { best: r.best_ms, builds: r.builds, save: validSave(r.save) ? r.save : null, at: Date.parse(r.updated_at) || 0 } as LegoBuild,
        ]),
      );
      const merged = new Map<string, LegoBuild>();
      for (const id of new Set([...local.keys(), ...remote.keys()])) {
        const m = mergeBuild(local.get(id), remote.get(id));
        merged.set(id, m);
        const r = remote.get(id);
        if (!r || !sameBuild(m, r)) this.dirty.add(id);
      }
      this.builds.set(merged);
      this.writeLocal(merged);
      await this.flush();
    } catch {
      /* sin conexión: se queda lo del dispositivo y se junta la próxima vez */
    } finally {
      this.synced.set(true);
    }
  }

  /** Sube lo que ha cambiado. */
  private async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.remote || !this.dirty.size) return;
    const ids = [...this.dirty];
    this.dirty.clear();
    const rows = ids.map((id) => {
      const b = this.get(id);
      return { set_id: id, best_ms: b.best, builds: b.builds, save: b.save, updated_at: new Date(b.at || Date.now()).toISOString() };
    });
    try {
      const db = await this.supabase.client();
      const { error } = await db.from('lego_builds').upsert(rows, { onConflict: 'user_id,set_id' });
      if (error) {
        if (isMissingObject(error)) markMissing('lego_builds');
        else for (const id of ids) this.dirty.add(id);
      }
    } catch {
      for (const id of ids) this.dirty.add(id);
    }
  }

  private readLocal(): Map<string, LegoBuild> {
    const out = new Map<string, LegoBuild>();
    if (typeof localStorage === 'undefined') return out;
    try {
      const raw = JSON.parse(localStorage.getItem(storeKey()) ?? 'null') as Record<string, LegoBuild> | null;
      if (raw) {
        for (const [id, b] of Object.entries(raw)) {
          out.set(id, { best: b.best || null, builds: b.builds || 0, save: validSave(b.save) ? b.save : null, at: b.at || 0 });
        }
        return out;
      }
    } catch {
      /* dañado: se rehace */
    }
    // Primera vez: lo de antes (una clave por set). En el demo no, que eran de la cuenta.
    if (isDemoMode()) return out;
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (OLD_BEST.test(k) || OLD_SAVE.test(k))) old.push(k);
    }
    for (const k of old) {
      const best = OLD_BEST.exec(k);
      const id = best ? best[1] : OLD_SAVE.exec(k)![1];
      const b = out.get(id) ?? { ...EMPTY_BUILD, at: Date.now() };
      if (best) {
        const ms = Number(localStorage.getItem(k)) || null;
        out.set(id, { ...b, best: ms, builds: Math.max(b.builds, ms ? 1 : 0) });
      } else {
        try {
          const save = JSON.parse(localStorage.getItem(k) ?? 'null') as unknown;
          if (validSave(save)) out.set(id, { ...b, save });
        } catch {
          /* nada */
        }
      }
    }
    this.writeLocal(out);
    for (const k of old) localStorage.removeItem(k);
    return out;
  }

  private writeLocal(map: ReadonlyMap<string, LegoBuild>): void {
    try {
      localStorage.setItem(storeKey(), JSON.stringify(Object.fromEntries(map)));
    } catch {
      /* lleno: queda en memoria y en la cuenta */
    }
  }
}
