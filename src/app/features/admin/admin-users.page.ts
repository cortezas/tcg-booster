import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AdminUser, AdminUsersService } from '../../core/auth/admin-users.service';
import { DAILY_PACK_LIMIT } from '../../core/economy/limits';
import { AuthService } from '../../core/auth/auth.service';
import { HitBoost, HitBoostsService } from '../../core/economy/hit-boosts.service';
import { activeBoostWindow } from '../../core/economy/events';

/** Credenciales recién creadas/cambiadas, para pasárselas al colega. */
interface Handoff {
  username: string;
  password: string;
  isNew: boolean;
}

/** Administración: crear cuentas para los colegas y cambiarles la contraseña. */
@Component({
  selector: 'app-admin-users-page',
  imports: [DatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-users.page.html',
  styleUrl: './admin-users.page.scss',
})
export class AdminUsersPage {
  private readonly api = inject(AdminUsersService);
  protected readonly auth = inject(AuthService);

  // ── Horas x2 de hits ──
  protected readonly boosts = inject(HitBoostsService);
  protected readonly boostDurations = [1, 2, 3, 4, 6, 12];
  protected readonly boostHours = signal(1);
  protected readonly boostLater = signal(false);
  /** Inicio programado (input datetime-local, hora local). */
  protected readonly boostAt = signal('');
  protected readonly boostBusy = signal(false);
  protected readonly boostError = signal<string | null>(null);
  protected readonly boostDone = signal<string | null>(null);
  /** Ventana activa ahora (encadenada) y las que quedan (activas o programadas). */
  protected readonly boostActive = computed(() => (this.boosts.tick(), activeBoostWindow()));
  protected readonly boostList = computed(() => {
    this.boosts.tick();
    const now = Date.now();
    return this.boosts.list().filter((w) => w.to > now);
  });

  constructor() {
    void this.boosts.refresh();
  }

  protected boostTime(ms: number): string {
    const d = new Date(ms);
    const today = d.toDateString() === new Date().toDateString();
    const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    return today ? hm : `${d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })} ${hm}`;
  }

  protected isLive(w: HitBoost): boolean {
    const now = Date.now();
    return w.from <= now && now < w.to;
  }

  /** Activa horas x2 de hits para todos: ahora o a la hora elegida. */
  protected async activateBoost(): Promise<void> {
    if (this.boostBusy()) return;
    this.boostError.set(null);
    this.boostDone.set(null);
    let from = Date.now();
    if (this.boostLater()) {
      const t = Date.parse(this.boostAt());
      if (!this.boostAt() || Number.isNaN(t)) {
        this.boostError.set('Elige el día y la hora de inicio.');
        return;
      }
      if (t < Date.now() - 60_000) {
        this.boostError.set('Esa hora ya ha pasado.');
        return;
      }
      from = t;
    }
    this.boostBusy.set(true);
    try {
      const h = this.boostHours();
      await this.boosts.create(from, h);
      this.boostDone.set(
        this.boostLater() ? `Programadas ${h} h de x2 desde ${this.boostTime(from)}.` : `¡x2 activo! Hasta las ${this.boostTime(from + h * 3_600_000)}.`,
      );
    } catch (err) {
      this.boostError.set(err instanceof Error ? err.message : 'No se ha podido activar.');
    } finally {
      this.boostBusy.set(false);
    }
  }

  protected async endBoost(w: HitBoost): Promise<void> {
    if (this.boostBusy()) return;
    this.boostBusy.set(true);
    this.boostError.set(null);
    this.boostDone.set(null);
    try {
      await this.boosts.endNow(w.id);
      this.boostDone.set(this.isLive(w) ? 'x2 terminado.' : 'Horas x2 quitadas.');
    } catch (err) {
      this.boostError.set(err instanceof Error ? err.message : 'No se ha podido terminar.');
    } finally {
      this.boostBusy.set(false);
    }
  }

  protected readonly users = resource({ loader: () => this.api.list() });
  /** Sobres de hoy de cada uno (gastados y extra). null = el servidor aún no tiene sobres extra. */
  protected readonly packs = resource({ loader: () => this.api.packsToday() });
  protected readonly packLimit = DAILY_PACK_LIMIT;
  /** Persona a la que se le están dando sobres ahora mismo, y el último error. */
  protected readonly packBusy = signal<string | null>(null);
  protected readonly packError = signal<{ id: string; text: string } | null>(null);

  protected packsOf(id: string): { used: number; extra: number } {
    const map = this.packs.hasValue() ? this.packs.value() : null;
    return map?.get(id) ?? { used: 0, extra: 0 };
  }

  /** Dar (o quitar, en negativo) sobres extra de hoy. Se puede deshacer con «Quitar extra». */
  protected async grant(user: AdminUser, add: number): Promise<void> {
    if (this.packBusy()) return;
    this.packBusy.set(user.id);
    this.packError.set(null);
    try {
      const extra = await this.api.grantPacks(user.id, add);
      const cur = this.packs.hasValue() ? this.packs.value() : null;
      const next = new Map(cur ?? []);
      next.set(user.id, { used: this.packsOf(user.id).used, extra });
      this.packs.set(next);
    } catch (err) {
      this.packError.set({ id: user.id, text: err instanceof Error ? err.message : 'No se pudieron dar los sobres.' });
    } finally {
      this.packBusy.set(null);
    }
  }

  protected fmt(n: number): string {
    // Miles con punto siempre (es-ES no agrupa los números de 4 cifras).
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // Alta
  protected readonly newUsername = signal('');
  protected readonly newPassword = signal(generatePassword());
  protected readonly creating = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly handoff = signal<Handoff | null>(null);
  protected readonly copied = signal(false);

  // Acciones por usuario
  protected readonly editing = signal<{ id: string; mode: 'password' | 'delete' } | null>(null);
  protected readonly editPassword = signal('');
  protected readonly rowBusy = signal(false);
  protected readonly rowError = signal<string | null>(null);

  protected async create(event: Event): Promise<void> {
    event.preventDefault();
    if (this.creating()) return;
    const username = this.newUsername().trim();
    if (!username) {
      this.createError.set('Escribe un nombre de usuario.');
      return;
    }
    this.creating.set(true);
    this.createError.set(null);
    try {
      const user = await this.api.create(username, this.newPassword());
      this.handoff.set({ username: user.username, password: this.newPassword(), isNew: true });
      this.copied.set(false);
      this.newUsername.set('');
      this.newPassword.set(generatePassword());
      this.users.reload();
    } catch (err) {
      this.createError.set(messageOf(err));
    } finally {
      this.creating.set(false);
    }
  }

  protected startEdit(user: AdminUser, mode: 'password' | 'delete'): void {
    this.editing.set({ id: user.id, mode });
    this.editPassword.set(mode === 'password' ? generatePassword() : '');
    this.rowError.set(null);
  }

  protected cancelEdit(): void {
    this.editing.set(null);
    this.rowError.set(null);
  }

  protected async savePassword(user: AdminUser): Promise<void> {
    if (this.rowBusy()) return;
    this.rowBusy.set(true);
    this.rowError.set(null);
    try {
      await this.api.setPassword(user.id, this.editPassword());
      this.handoff.set({ username: user.username, password: this.editPassword(), isNew: false });
      this.copied.set(false);
      this.editing.set(null);
    } catch (err) {
      this.rowError.set(messageOf(err));
    } finally {
      this.rowBusy.set(false);
    }
  }

  protected async remove(user: AdminUser): Promise<void> {
    if (this.rowBusy()) return;
    this.rowBusy.set(true);
    this.rowError.set(null);
    try {
      await this.api.remove(user.id);
      this.editing.set(null);
      this.users.reload();
    } catch (err) {
      this.rowError.set(messageOf(err));
    } finally {
      this.rowBusy.set(false);
    }
  }

  protected async copyHandoff(): Promise<void> {
    const h = this.handoff();
    if (!h) return;
    const text = `TCG Booster\nUsuario: ${h.username}\nContraseña: ${h.password}\n${location.origin}`;
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }

  protected regenerate(): void {
    this.newPassword.set(generatePassword());
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected errorText(): string {
    return messageOf(this.users.error());
  }
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : 'No se pudo completar la operación.';
}

/** Contraseña fácil de dictar: sin caracteres ambiguos (0/O, 1/l/I). */
export function generatePassword(length = 10): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
