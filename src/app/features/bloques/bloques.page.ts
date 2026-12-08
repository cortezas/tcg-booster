import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BloquesViewer, TrayItem, createBloquesViewer } from './bloques-viewer';

interface BloquesSet {
  id: string;
  name: string;
  number: string;
  file: string;
}

type Mode = 'ver' | 'montar';

/** Sets de la prueba (modelos de LDraw.org que trae three.js en sus ejemplos; CC BY 2.0). */
const SETS: BloquesSet[] = [
  { id: 'xwing', name: 'Caza estelar (mini)', number: '30051', file: 'bloques/30051-xwing-mini.mpd' },
  { id: 'radar', name: 'Camión radar', number: '889', file: 'bloques/889-camion-radar.mpd' },
  { id: 'faro', name: 'Faro', number: '30023', file: 'bloques/30023-faro.mpd' },
];

/** Tiempo «m:ss». */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Prueba técnica de «Bloques» (08-12-2026, sin enlace en el menú: `/bloques`): un set en 3D que se monta solo paso a
 * paso (Ver montaje) o que montas tú arrastrando cada pieza a su silueta (Montarlo yo).
 */
@Component({
  selector: 'app-bloques-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bloques.page.html',
  styleUrl: './bloques.page.scss',
  host: { '(window:resize)': 'viewer?.resize()' },
})
export class BloquesPage {
  protected readonly sets = SETS;
  protected readonly current = signal<BloquesSet>(SETS[0]);
  protected readonly mode = signal<Mode>('ver');
  protected readonly loading = signal(true);
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly step = signal(0);
  protected readonly steps = signal(1);
  protected readonly pieces = signal(0);
  protected readonly placed = signal(0);
  protected readonly playing = signal(false);
  protected readonly spinning = signal(true);

  // Montarlo yo.
  protected readonly tray = signal<TrayItem[]>([]);
  protected readonly done = signal(false);
  protected readonly startedAt = signal<number | null>(null);
  protected readonly now = signal(Date.now());
  protected readonly finalTime = signal<number | null>(null);
  protected readonly elapsed = computed(() => this.finalTime() ?? (this.startedAt() ? this.now() - this.startedAt()! : 0));
  protected readonly clock = clock;
  protected readonly drag = signal<{ item: TrayItem; x: number; y: number } | null>(null);
  protected readonly miss = signal<string | null>(null);
  protected readonly hint = signal('');
  private dragStart = { x: 0, y: 0, moved: false };

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  protected viewer: BloquesViewer | null = null;
  private playTimer: ReturnType<typeof setInterval> | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private loadId = 0;

  constructor() {
    effect(() => {
      const set = this.current();
      const canvas = this.canvas().nativeElement;
      untracked(() => void this.load(set, canvas));
    });
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      this.stopClock();
      this.viewer?.dispose();
    });
  }

  private async load(set: BloquesSet, canvas: HTMLCanvasElement): Promise<void> {
    const id = ++this.loadId;
    this.stop();
    this.stopClock();
    this.viewer?.dispose();
    this.viewer = null;
    this.loading.set(true);
    this.error.set('');
    try {
      const v = await createBloquesViewer(canvas, set.file, (m) => this.status.set(m));
      if (id !== this.loadId) return v.dispose();
      this.viewer = v;
      this.steps.set(v.steps);
      this.pieces.set(v.pieces);
      if (this.mode() === 'montar') this.startBuild();
      else {
        v.setAutoRotate(this.spinning());
        this.go(0, false);
        this.play();
      }
    } catch {
      if (id === this.loadId) this.error.set('No se pudo cargar el set.');
    } finally {
      if (id === this.loadId) this.loading.set(false);
    }
  }

  protected pick(s: BloquesSet): void {
    if (s.id !== this.current().id) this.current.set(s);
  }

  protected setMode(m: Mode): void {
    if (m === this.mode()) return;
    this.mode.set(m);
    if (!this.viewer) return;
    if (m === 'montar') return this.startBuild();
    this.stopClock();
    this.viewer.stopBuild();
    this.viewer.setAutoRotate(this.spinning());
    this.go(this.steps() - 1, false);
  }

  // ── Ver montaje ──
  protected go(step: number, animate = true): void {
    if (!this.viewer) return;
    const s = Math.max(0, Math.min(this.steps() - 1, step));
    this.viewer.showStep(s, animate);
    this.step.set(s);
    this.placed.set(this.viewer.piecesUpTo(s));
  }

  protected prev(): void {
    this.stop();
    this.go(this.step() - 1);
  }

  protected next(): void {
    this.stop();
    this.go(this.step() + 1);
  }

  protected onRange(e: Event): void {
    this.stop();
    this.go(Number((e.target as HTMLInputElement).value), false);
  }

  protected togglePlay(): void {
    if (this.playing()) return this.stop();
    if (this.step() >= this.steps() - 1) this.go(0, false);
    this.play();
  }

  private play(): void {
    this.stop();
    this.playing.set(true);
    this.playTimer = setInterval(() => {
      if (this.step() >= this.steps() - 1) return this.stop();
      this.go(this.step() + 1);
    }, 900);
  }

  private stop(): void {
    if (this.playTimer) clearInterval(this.playTimer);
    this.playTimer = null;
    this.playing.set(false);
  }

  protected toggleSpin(): void {
    this.spinning.update((v) => !v);
    this.viewer?.setAutoRotate(this.spinning());
  }

  // ── Montarlo yo ──
  protected startBuild(): void {
    if (!this.viewer) return;
    this.stop();
    this.stopClock();
    this.viewer.setAutoRotate(false);
    this.viewer.startBuild();
    this.done.set(false);
    this.startedAt.set(null);
    this.finalTime.set(null);
    this.hint.set('Arrastra cada pieza a su silueta.');
    this.sync();
  }

  private sync(): void {
    if (!this.viewer) return;
    const s = this.viewer.buildState();
    this.step.set(s.step);
    this.placed.set(s.placed);
    this.tray.set(s.done ? [] : this.viewer.tray());
    if (s.done && !this.done()) {
      this.done.set(true);
      this.finalTime.set(this.startedAt() ? Date.now() - this.startedAt()! : 0);
      this.stopClock();
      this.viewer.setAutoRotate(true);
      navigator.vibrate?.([20, 40, 60]);
    }
  }

  private startClock(): void {
    if (this.startedAt()) return;
    this.startedAt.set(Date.now());
    this.tick = setInterval(() => this.now.set(Date.now()), 500);
  }

  private stopClock(): void {
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
  }

  protected onTrayDown(e: PointerEvent, item: TrayItem): void {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.dragStart = { x: e.clientX, y: e.clientY, moved: false };
    this.drag.set({ item, x: e.clientX, y: e.clientY });
    this.viewer?.highlight(item.kind);
    e.preventDefault();
  }

  protected onTrayMove(e: PointerEvent): void {
    const d = this.drag();
    if (!d) return;
    if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 8) this.dragStart.moved = true;
    this.drag.set({ ...d, x: e.clientX, y: e.clientY });
  }

  protected onTrayUp(e: PointerEvent): void {
    const d = this.drag();
    this.drag.set(null);
    if (!d || !this.viewer) return;
    if (!this.dragStart.moved) {
      // Un toque: se queda resaltado dónde va.
      this.hint.set('Arrástrala hasta la silueta amarilla.');
      return;
    }
    if (this.viewer.tryPlace(d.item.kind, e.clientX, e.clientY)) {
      this.startClock();
      navigator.vibrate?.(15);
      this.hint.set('');
      this.viewer.highlight(null);
      this.sync();
    } else {
      this.miss.set(d.item.kind);
      this.hint.set('Ahí no encaja: suéltala sobre su silueta amarilla.');
      setTimeout(() => this.miss.set(null), 450);
    }
  }

  /** Teclado (Intro/Espacio en una pieza): se coloca sola. */
  protected onTrayKey(e: KeyboardEvent, item: TrayItem): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (this.viewer?.placeOne(item.kind)) {
      this.startClock();
      this.sync();
    }
  }
}
