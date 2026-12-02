import { Injectable, signal } from '@angular/core';

export type ToastIcon = 'check' | 'heart' | 'wish' | 'grid' | 'dust' | 'star' | 'swap' | 'trophy';

export interface Toast {
  id: number;
  text: string;
  icon: ToastIcon;
}

/** Aviso corto de confirmación (rediseño fase 12): uno cada vez, se va solo a los 2,2 s. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly current = signal<Toast | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  show(text: string, icon: ToastIcon = 'check', ms = 2200): void {
    clearTimeout(this.timer);
    this.current.set({ id: ++this.seq, text, icon });
    this.timer = setTimeout(() => this.current.set(null), ms);
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.current.set(null);
  }
}
