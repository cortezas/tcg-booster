import { Injectable, signal } from '@angular/core';

export type ToastIcon = 'check' | 'heart' | 'wish' | 'grid' | 'dust' | 'star' | 'swap' | 'trophy';

/** Botón del aviso (p. ej. «Ver» → Social → Cambios). */
export interface ToastAction {
  label: string;
  route: string[];
  queryParams?: Record<string, string>;
}

export interface Toast {
  id: number;
  text: string;
  icon: ToastIcon;
  action?: ToastAction;
}

/**
 * Aviso corto (rediseño fase 12): uno cada vez y se va solo (2,2 s; los que traen botón, 6 s). Uno nuevo sustituye
 * al anterior, así nunca se amontonan. Tocarlo lo cierra.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly current = signal<Toast | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  show(text: string, icon: ToastIcon = 'check', ms?: number, action?: ToastAction): void {
    clearTimeout(this.timer);
    this.current.set({ id: ++this.seq, text, icon, action });
    this.timer = setTimeout(() => this.current.set(null), ms ?? (action ? 6000 : 2200));
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.current.set(null);
  }
}
