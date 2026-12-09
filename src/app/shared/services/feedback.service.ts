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

const TIER_ORDER: RarityTier[] = ['common', 'uncommon', 'rare', 'holo', 'ultra', 'illustration', 'special', 'hyper'];
const tierRankOf = (t: RarityTier) => TIER_ORDER.indexOf(t);

interface Prefs {
  sound: boolean;
  vibration: boolean;
}

/**
 * Sonido (sintetizado con Web Audio: sin archivos, funciona offline) y vibración al abrir
 * sobres. Preferencias por dispositivo en localStorage. El AudioContext se crea en el
 * primer gesto (los navegadores no dejan sonar antes).
 */
/** Latidos de la carga de la ultra (fracción de la carga): se aceleran; el último cae con el revelado. */
const HEARTBEAT = [0, 0.3, 0.5, 0.66, 0.78, 0.88] as const;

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

  private lastGrainAt = 0;
  private lastBuzzAt = 0;

  /**
   * Mientras el dedo rasga: crujido de envoltorio (granos cortos de ruido a frecuencias
   * al azar). `amount` = cuánto ha avanzado el corte (0..1): más rápido, más granos.
   */
  tearStep(amount: number): void {
    if (amount <= 0) return;
    const now = performance.now();
    if (now - this.lastBuzzAt > 70) {
      this.lastBuzzAt = now;
      this.vibrate(6);
    }
    const ctx = this.audio();
    if (!ctx || now - this.lastGrainAt < 18) return;
    this.lastGrainAt = now;
    const grains = Math.min(6, 1 + Math.round(amount * 60));
    const t0 = ctx.currentTime;
    for (let i = 0; i < grains; i++) {
      const t = t0 + i * (0.004 + Math.random() * 0.01);
      const src = ctx.createBufferSource();
      src.buffer = this.noise(ctx, 0.03);
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1800 + Math.random() * 4200;
      band.Q.value = 1.5 + Math.random() * 3;
      src.connect(band).connect(this.envelope(ctx, t, 0.05 + Math.random() * 0.09, 0.001, 0.012 + Math.random() * 0.02)).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.05);
    }
  }

  /**
   * Final del rasgado: desgarro de plástico (ruido con envolvente a saltos que barre a
   * agudos), un golpe sordo al soltarse la tira y unos crujidos sueltos después.
   */
  tear(): void {
    this.vibrate([18, 30, 12]);
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.32;

    // Desgarro: ganancia a saltos de ~7 ms (fibras que ceden de una en una).
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, dur + 0.05);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.9;
    band.frequency.setValueAtTime(900, t);
    band.frequency.exponentialRampToValueAtTime(5200, t + dur);
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    for (let s = 0; s < dur; s += 0.007) {
      const level = (0.12 + Math.random() * 0.28) * (1 - (s / dur) * 0.5);
      gain.gain.setValueAtTime(level, t + s);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
    src.connect(band).connect(high).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.06);

    // Golpe sordo al soltarse la tira.
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(140, t + dur - 0.02);
    thump.frequency.exponentialRampToValueAtTime(60, t + dur + 0.09);
    thump.connect(this.envelope(ctx, t + dur - 0.02, 0.18, 0.004, 0.1)).connect(ctx.destination);
    thump.start(t + dur - 0.02);
    thump.stop(t + dur + 0.14);

    // Crujidos sueltos del envoltorio.
    for (let i = 0; i < 5; i++) {
      const tc = t + dur + 0.05 + i * (0.03 + Math.random() * 0.05);
      const c = ctx.createBufferSource();
      c.buffer = this.noise(ctx, 0.03);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2500 + Math.random() * 3500;
      f.Q.value = 2;
      c.connect(f).connect(this.envelope(ctx, tc, 0.04 + Math.random() * 0.05, 0.001, 0.02)).connect(ctx.destination);
      c.start(tc);
      c.stop(tc + 0.05);
    }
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

  /**
   * Carga de una carta boca abajo: tono que sube durante `ms`. Firmas (fase 7): la ultra late cada vez más rápido
   * (golpes graves con vibración, el último cae con el revelado) y la ilustración suena a tres pinceladas.
   */
  charge(tier: RarityTier, ms: number): void {
    if (ms > 0 && tier === 'ultra') this.vibrate(HEARTBEAT.flatMap((f, i) => (i ? [Math.round((f - HEARTBEAT[i - 1]) * ms) - 30, 30] : [30])));
    const ctx = this.audio();
    if (!ctx || ms <= 0) return;
    const t = ctx.currentTime;
    if (tier === 'ultra') HEARTBEAT.forEach((f) => this.thump(ctx, t + f * (ms / 1000), 0.16));
    if (tier === 'illustration') [0, 0.26, 0.52].forEach((d) => this.brush(ctx, t + d, 0.05));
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

  /** Revelar una carta: arpegio y vibración según la rareza; en ultra o mejor, además, un "golpe" de hit. */
  reveal(tier: RarityTier): void {
    this.vibrate(VIBRATION[tier]);
    const notes = ARPEGGIO[tier];
    const ctx = this.audio();
    if (!ctx || !notes.length) return;
    const t = ctx.currentTime;
    // Firmas (fase 7): rara = nota con eco; ilustración = pincelada y luego el acorde; especial = coro brillante;
    // hiper = la fanfarria del jackpot. Ultra (e ilustración) llevan además el golpe grave de hit.
    if (this.jackpotSound && tier === 'hyper') this.jackpot(ctx, t, tier);
    else if (tier === 'special') this.choir(ctx, t);
    else if (tier === 'ultra' || tier === 'illustration') this.impact(ctx, t, tier);
    if (tier === 'rare') this.echoNote(ctx, t, 880);
    let at = t;
    if (tier === 'illustration') {
      this.brush(ctx, t, 0.12);
      at = t + 0.22;
    }
    const step = tier === 'hyper' ? 0.07 : 0.06;
    notes.forEach((freq, i) => {
      const start = at + i * step;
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

  /**
   * Golpe de hit: bombo grave, barrido de brillo que sube y, en especial/hiper, un acorde que se queda sonando con eco.
   */
  private impact(ctx: AudioContext, t: number, tier: RarityTier): void {
    const big = tier === 'special' || tier === 'hyper';
    // Eco suave (retardo con realimentación) para que suene "grande".
    const echo = ctx.createDelay();
    echo.delayTime.value = 0.18;
    const feedback = ctx.createGain();
    feedback.gain.value = big ? 0.38 : 0.25;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    echo.connect(feedback).connect(echo);
    echo.connect(wet).connect(ctx.destination);

    // Bombo.
    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(big ? 120 : 100, t);
    boom.frequency.exponentialRampToValueAtTime(38, t + 0.4);
    boom.connect(this.envelope(ctx, t, big ? 0.5 : 0.35, 0.004, 0.45)).connect(ctx.destination);
    boom.start(t);
    boom.stop(t + 0.5);

    // Barrido de brillo (ruido filtrado que sube).
    const shimmer = ctx.createBufferSource();
    shimmer.buffer = this.noise(ctx, 0.9);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 6;
    band.frequency.setValueAtTime(1800, t);
    band.frequency.exponentialRampToValueAtTime(9500, t + 0.8);
    const sg = this.envelope(ctx, t + 0.02, big ? 0.12 : 0.08, 0.15, 0.7);
    shimmer.connect(band).connect(sg);
    sg.connect(ctx.destination);
    sg.connect(echo);
    shimmer.start(t);
    shimmer.stop(t + 0.95);

    if (!big) return;
    // Acorde mayor (raíz, quinta, octava, décima) que entra suave y se queda.
    const root = tier === 'hyper' ? 523.25 : 440;
    for (const ratio of [1, 1.5, 2, 2.5]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = root * ratio;
      osc.detune.value = (Math.random() - 0.5) * 12;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(600, t);
      lp.frequency.exponentialRampToValueAtTime(3200, t + 0.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      osc.connect(lp).connect(g);
      g.connect(ctx.destination);
      g.connect(echo);
      osc.start(t);
      osc.stop(t + 1.9);
    }
  }

  /**
   * Jackpot (secretas, especiales y doradas): sonido propio, distinto del resto. Subida de "aire" que tensa, golpe
   * grave, campanas (parciales inarmónicos, como una campana de verdad) en arpegio y lluvia de chispitas agudas.
   * Vibración larga y en ráfagas.
   */
  /** Sonido de jackpot activado (va con `JACKPOT_FX` de reveal-item.ts). */
  jackpotSound = true;

  private jackpot(ctx: AudioContext, t: number, tier: RarityTier): void {
    this.vibrate(tier === 'hyper' ? [60, 40, 60, 40, 140, 60, 220] : [50, 40, 50, 40, 160]);
    const echo = ctx.createDelay();
    echo.delayTime.value = 0.21;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    echo.connect(fb).connect(echo);
    echo.connect(wet).connect(ctx.destination);

    // 1) Subida de aire (ruido que barre hacia arriba) justo antes del golpe.
    const riser = ctx.createBufferSource();
    riser.buffer = this.noise(ctx, 0.5);
    const rf = ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.Q.value = 3;
    rf.frequency.setValueAtTime(400, t);
    rf.frequency.exponentialRampToValueAtTime(7000, t + 0.45);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, t);
    rg.gain.exponentialRampToValueAtTime(0.18, t + 0.42);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    riser.connect(rf).connect(rg).connect(ctx.destination);
    riser.start(t);
    riser.stop(t + 0.52);

    // 2) Golpe grave.
    const hit = t + 0.45;
    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(90, hit);
    boom.frequency.exponentialRampToValueAtTime(32, hit + 0.6);
    boom.connect(this.envelope(ctx, hit, 0.6, 0.005, 0.7)).connect(ctx.destination);
    boom.start(hit);
    boom.stop(hit + 0.8);

    // 3) Campanas en arpegio (mayor; más agudas y largas en las doradas).
    const roots = tier === 'hyper' ? [783.99, 987.77, 1174.66, 1567.98] : [659.25, 830.61, 987.77, 1318.51];
    roots.forEach((f, i) => {
      const start = hit + 0.05 + i * 0.11;
      for (const [ratio, vol, decay] of [
        [1, 0.16, 2.2],
        [2.0, 0.06, 1.4],
        [2.76, 0.05, 1.0],
        [5.4, 0.025, 0.5],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * ratio;
        const g = this.envelope(ctx, start, vol, 0.004, decay);
        o.connect(g);
        g.connect(ctx.destination);
        g.connect(echo);
        o.start(start);
        o.stop(start + decay + 0.1);
      }
    });

    // 4) Lluvia de chispitas agudas.
    for (let i = 0; i < 16; i++) {
      const ts = hit + 0.3 + i * 0.07 + Math.random() * 0.05;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 2600 + Math.random() * 3400;
      const g = this.envelope(ctx, ts, 0.035 + Math.random() * 0.03, 0.002, 0.12);
      o.connect(g);
      g.connect(ctx.destination);
      g.connect(echo);
      o.start(ts);
      o.stop(ts + 0.16);
    }
  }

  // ── Ruleta (09-12-2026) ──

  /** Vibración suelta (respeta el interruptor de vibración). */
  buzz(pattern: number | number[]): void {
    this.vibrate(pattern);
  }

  private lastClackAt = 0;
  /**
   * Clac de la lengüeta al pasar una casilla. `speed` (0..1): rápido = más agudo y flojo; despacio = más grave y
   * marcado, como una ruleta de feria de verdad.
   */
  wheelTick(speed: number): void {
    const now = performance.now();
    if (now - this.lastClackAt < 28) return;
    this.lastClackAt = now;
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = Math.max(0, Math.min(1, speed));
    // Golpe de madera: ruido muy corto filtrado + un «tock» tonal.
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, 0.03);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2600 + v * 1800;
    band.Q.value = 4;
    src.connect(band).connect(this.envelope(ctx, t, 0.22 - v * 0.1, 0.001, 0.025)).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.04);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1300 + v * 700, t);
    o.frequency.exponentialRampToValueAtTime(700 + v * 300, t + 0.04);
    o.connect(this.envelope(ctx, t, 0.12 - v * 0.06, 0.001, 0.05)).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.07);
  }

  /** Arranque del giro: golpe y soplido que se aleja. `premium` = con brillo dorado. */
  wheelStart(premium: boolean): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.thump(ctx, t, 0.3);
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, 1.3);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(600, t);
    band.frequency.exponentialRampToValueAtTime(3200, t + 0.25);
    band.frequency.exponentialRampToValueAtTime(500, t + 1.2);
    src.connect(band).connect(this.envelope(ctx, t, 0.16, 0.08, 1.1)).connect(ctx.destination);
    src.start(t);
    src.stop(t + 1.3);
    if (!premium) return;
    [1568, 2093, 2637].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const at = t + 0.05 + i * 0.06;
      o.connect(this.envelope(ctx, at, 0.05, 0.004, 0.5)).connect(ctx.destination);
      o.start(at);
      o.stop(at + 0.6);
    });
  }

  /** Casi-premio: dos notas que bajan («ooh»). */
  nearMiss(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    [[392, 0], [311, 0.16]].forEach(([f, d]) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + d);
      o.frequency.exponentialRampToValueAtTime(f * 0.94, t + d + 0.3);
      o.connect(this.envelope(ctx, t + d, 0.1, 0.01, 0.32)).connect(ctx.destination);
      o.start(t + d);
      o.stop(t + d + 0.4);
    });
  }

  /** Premio de la ruleta: monedas que caen (polvo) y el arpegio de su rareza; el jackpot, la fanfarria. */
  wheelWin(tier: RarityTier, jackpot: boolean, dust: boolean): void {
    const ctx = this.audio();
    if (ctx && dust) {
      const t = ctx.currentTime;
      const n = jackpot ? 22 : tier === 'common' ? 4 : 8;
      for (let i = 0; i < n; i++) {
        const at = t + 0.05 + i * (jackpot ? 0.09 : 0.06) + Math.random() * 0.02;
        for (const [ratio, vol] of [
          [1, 0.07],
          [2.7, 0.03],
        ] as const) {
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = (2200 + Math.random() * 900) * ratio;
          o.connect(this.envelope(ctx, at, vol, 0.001, 0.12)).connect(ctx.destination);
          o.start(at);
          o.stop(at + 0.15);
        }
      }
    }
    if (jackpot) {
      this.vibrate(VIBRATION.hyper);
      if (ctx) this.jackpot(ctx, ctx.currentTime, 'hyper');
      return;
    }
    // Hasta las flojas suenan a algo (un «ding»); de rara para arriba, la firma de su rareza.
    if (tierRankOf(tier) <= 1) {
      this.vibrate(20);
      if (!ctx) return;
      const t = ctx.currentTime;
      [880, 1318.5].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        o.connect(this.envelope(ctx, t + i * 0.08, 0.12, 0.004, 0.45)).connect(ctx.destination);
        o.start(t + i * 0.08);
        o.stop(t + i * 0.08 + 0.5);
      });
      return;
    }
    this.reveal(tier);
  }

  /** Golpe grave corto (latido). */
  private thump(ctx: AudioContext, t: number, vol: number): void {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    o.connect(this.envelope(ctx, t, vol, 0.004, 0.2)).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.25);
  }

  /** Pincelada: ruido filtrado que barre de grave a agudo y de izquierda a derecha. */
  private brush(ctx: AudioContext, t: number, vol: number): void {
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, 0.35);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(700, t);
    band.frequency.exponentialRampToValueAtTime(4200, t + 0.3);
    let out: AudioNode = this.envelope(ctx, t, vol, 0.04, 0.28);
    src.connect(band).connect(out as GainNode);
    if (typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(-0.7, t);
      pan.pan.linearRampToValueAtTime(0.7, t + 0.3);
      out = out.connect(pan);
    }
    out.connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.36);
  }

  /** Nota con eco (rara). */
  private echoNote(ctx: AudioContext, t: number, freq: number): void {
    const echo = ctx.createDelay();
    echo.delayTime.value = 0.16;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    echo.connect(fb).connect(echo);
    echo.connect(ctx.destination);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = this.envelope(ctx, t + 0.12, 0.08, 0.005, 0.5);
    o.connect(g);
    g.connect(ctx.destination);
    g.connect(echo);
    o.start(t + 0.12);
    o.stop(t + 0.7);
  }

  /** Acorde brillante tipo coro (especial): voces "aah" (sierras desafinadas con formante) que abren y se quedan. */
  private choir(ctx: AudioContext, t: number): void {
    this.vibrate([50, 40, 50, 40, 160]);
    const echo = ctx.createDelay();
    echo.delayTime.value = 0.22;
    const fb = ctx.createGain();
    fb.gain.value = 0.4;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    echo.connect(fb).connect(echo);
    echo.connect(wet).connect(ctx.destination);
    this.thump(ctx, t, 0.35);
    // La mayor con novena: raíz, tercera, quinta, octava y novena alta.
    for (const freq of [440, 554.37, 659.25, 880, 987.77]) {
      for (const detune of [-9, 0, 9]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq;
        o.detune.value = detune;
        // Formante de "a" (≈ 800 Hz) + brillo.
        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.Q.value = 2.5;
        formant.frequency.value = 820;
        const air = ctx.createBiquadFilter();
        air.type = 'lowpass';
        air.frequency.setValueAtTime(1200, t);
        air.frequency.exponentialRampToValueAtTime(5200, t + 0.5);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.022, t + 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
        o.connect(formant).connect(air).connect(g);
        g.connect(ctx.destination);
        g.connect(echo);
        o.start(t);
        o.stop(t + 2.3);
      }
    }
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

  private songEl: HTMLAudioElement | null = null;
  private songTimers: ReturnType<typeof setTimeout>[] = [];

  /**
   * Vinilos: suena un trozo de la canción estrella del disco al revelarlo (fragmento de iTunes), con entrada y salida
   * suaves. Respeta el interruptor de sonido; otro revelado corta el anterior.
   */
  song(url: string | undefined, seconds = 12): void {
    this.stopSong();
    if (!url || !this.sound() || !this.win) return;
    try {
      const el = new Audio(url);
      el.volume = 0;
      this.songEl = el;
      void el.play().catch(() => undefined);
      const fade = (from: number, to: number, ms: number) => {
        const steps = 12;
        for (let i = 1; i <= steps; i++) {
          this.songTimers.push(setTimeout(() => (el.volume = Math.max(0, Math.min(1, from + ((to - from) * i) / steps))), (ms * i) / steps));
        }
      };
      fade(0, 0.7, 900);
      this.songTimers.push(setTimeout(() => fade(0.7, 0, 1200), (seconds - 1.2) * 1000));
      this.songTimers.push(setTimeout(() => this.stopSong(), seconds * 1000));
    } catch {
      /* sin audio */
    }
  }

  stopSong(): void {
    this.songTimers.forEach(clearTimeout);
    this.songTimers = [];
    this.songEl?.pause();
    this.songEl = null;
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
