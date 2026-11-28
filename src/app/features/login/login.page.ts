import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';

/** Login con el usuario y la contraseña que te ha dado el administrador. */
@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query param: a dónde volver tras iniciar sesión. */
  readonly next = input<string>();

  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly showPassword = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    if (!this.username().trim() || !this.password()) {
      this.error.set('Escribe tu usuario y tu contraseña.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.signIn(this.username(), this.password());
      const next = this.next();
      // Recarga completa: la colección se vuelve a cargar con la cuenta nueva.
      window.location.assign(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
      this.busy.set(false);
    }
  }

  protected onInput(field: 'username' | 'password', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    (field === 'username' ? this.username : this.password).set(value);
    this.error.set(null);
  }
}
