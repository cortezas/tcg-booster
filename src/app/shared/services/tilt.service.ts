import { Injectable, NgZone, inject, signal } from '@angular/core';

export interface Tilt {
  /** -1 (izquierda) .. 1 (derecha) */
  x: number;
  /** -1 (arriba) .. 1 (abajo) */
  y: number;
}

type TiltListener = (tilt: Tilt) => void;

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Inclinación del móvil vía giroscopio (DeviceOrientationEvent).
 * En iOS hay que pedir permiso desde un gesto del usuario: llama a `enable()`
 * dentro de un click/tap (p. ej. al rasgar el sobre).
 * Los listeners se ejecutan fuera de Angular para no disparar change detection.
 */
@Injectable({ providedIn: 'root' })
export class TiltService {
  private readonly zone = inject(NgZone);
  private readonly listeners = new Set<TiltListener>();
  private baseline: { beta: number; gamma: number } | null = null;
  private listening = false;

  readonly enabled = signal(false);
  readonly supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;

  async enable(): Promise<boolean> {
    if (!this.supported || this.listening) return this.listening;
    const ctor = DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof ctor.requestPermission === 'function') {
      try {
        if ((await ctor.requestPermission()) !== 'granted') return false;
      } catch {
        return false;
      }
    }
    this.zone.runOutsideAngular(() => window.addEventListener('deviceorientation', this.onOrientation));
    this.listening = true;
    this.enabled.set(true);
    return true;
  }

  /** Toma la posición actual como "plana" (útil si el usuario cambia de postura). */
  recalibrate(): void {
    this.baseline = null;
  }

  subscribe(listener: TiltListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private readonly onOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    this.baseline ??= { beta: e.beta, gamma: e.gamma };
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    // ±25º de inclinación recorren todo el rango del efecto.
    const tilt: Tilt = {
      x: clamp((e.gamma - this.baseline.gamma) / 25),
      y: clamp((e.beta - this.baseline.beta) / 25),
    };
    // Deriva lenta de la referencia para que el efecto vuelva al centro.
    this.baseline.beta += (e.beta - this.baseline.beta) * 0.01;
    this.baseline.gamma += (e.gamma - this.baseline.gamma) * 0.01;
    this.listeners.forEach((l) => l(tilt));
  };
}
