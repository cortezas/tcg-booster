import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import { RarityTier } from '../../core/models';

/** Patrones de vibración por rareza (ms: vibra, pausa, vibra…). */
export const VIBRATION: Record<RarityTier, number | number[]> = {
  common: 0,
  uncommon: 0,
  rare: 12,
  holo: 25,
  ultra: [30, 40, 50],
  illustration: [30, 40, 30, 40, 60],
  special: [40, 50, 40, 50, 120],
  hyper: [60, 60, 60, 60, 60, 60, 200],
};

/** Notas (Hz) del arpegio que suena al revelar, de menos a más espectacular. */
const ARPEGGIO: Record<RarityTier, number[]> = {
  common: [],
  uncommon: [],
  rare: [660],
  holo: [660, 880],
  ultra: [523, 659, 784],
  illustration: [523, 659, 784, 1047],
  special: [523, 659, 784, 1047, 1319],
  hyper: [392, 523, 659, 784, 1047, 1319, 1568],
};

const STORAGE_KEY = 'tb-feedback';

interface Prefs {
  sound: boolean;
  vibration: boolean;
}

/**
 * Sonido (sintetizado con Web Audio: sin archivos, funciona offline) y vibración al abrir
 * sobres. Preferencias por dispositivo en localStorage. El AudioContext se crea en el
 * primer gesto (los navegadores no dejan sonar antes).
 */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly win = inject(DOCUMENT).defaultView;
  private ctx: AudioContext | null = null;

  readonly sound = signal(true);
  readonly vibration = signal(true);
  readonly canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  constructor() {
    const reduced = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const saved = this.read();
    this.sound.set(saved?.sound ?? true);
    // Con "reducir movimiento" la vibración empieza apagada.
    this.vibration.set(saved?.vibration ?? !reduced);
  }

  setSound(on: boolean): void {
    this.sound.set(on);
    this.save();
    if (on) this.tick();
  }

  setVibration(on: boolean): void {
    this.vibration.set(on);
    this.save();
    if (on) this.vibrate(20);
  }

  /** Rasgar el sobre: ruido filtrado que barre hacia agudos. */
  tear(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(4000, t + 0.4);
    filter.Q.value = 0.8;
    const gain = this.envelope(ctx, t, 0.35, 0.02, 0.4);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    this.vibrate(15);
  }

  /** Pasar carta: toque corto. */
  tick(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, 0.05);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2500;
    src.connect(filter).connect(this.envelope(ctx, t, 0.12, 0.002, 0.05)).connect(ctx.destination);
    src.start(t);
  }

  /** Carga de una carta boca abajo: tono que sube durante `ms`. */
  charge(tier: RarityTier, ms: number): void {
    const ctx = this.audio();
    if (!ctx || ms <= 0) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(tier === 'hyper' || tier === 'special' ? 900 : 520, t + ms / 1000);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + ms / 1000);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000 + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.06);
  }

  /** Revelar una carta: arpegio y vibración según la rareza. */
  reveal(tier: RarityTier): void {
    this.vibrate(VIBRATION[tier]);
    const notes = ARPEGGIO[tier];
    const ctx = this.audio();
    if (!ctx || !notes.length) return;
    const t = ctx.currentTime;
    const step = tier === 'hyper' ? 0.07 : 0.06;
    notes.forEach((freq, i) => {
      const start = t + i * step;
      for (const [type, detune, vol] of [
        ['triangle', 0, 0.16],
        ['sine', 1200, 0.05], // octava: brillo de campanita
      ] as const) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(this.envelope(ctx, start, vol, 0.005, i === notes.length - 1 ? 0.9 : 0.35)).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1);
      }
    });
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.vibration() || !this.canVibrate) return;
    if (pattern === 0 || (Array.isArray(pattern) && !pattern.length)) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      /* algunos navegadores lo bloquean sin gesto */
    }
  }

  private audio(): AudioContext | null {
    if (!this.sound() || !this.win) return null;
    const Ctor = this.win.AudioContext ?? (this.win as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx ??= new Ctor();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private envelope(ctx: AudioContext, t: number, peak: number, attack: number, release: number): GainNode {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
    return g;
  }

  private noise(ctx: AudioContext, seconds: number): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private read(): Prefs | null {
    try {
      const raw = this.win?.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Prefs) : null;
    } catch {
      return null;
    }
  }

  private save(): void {
    try {
      this.win?.localStorage.setItem(STORAGE_KEY, JSON.stringify({ sound: this.sound(), vibration: this.vibration() }));
    } catch {
      /* modo privado: solo durante esta sesión */
    }
  }
}
