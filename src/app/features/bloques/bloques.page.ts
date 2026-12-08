import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BloquesViewer, createBloquesViewer } from './bloques-viewer';

interface BloquesSet {
  id: string;
  name: string;
  number: string;
  file: string;
}

/** Sets de la prueba (modelos de LDraw.org que trae three.js en sus ejemplos; CC BY 2.0). */
const SETS: BloquesSet[] = [
  { id: 'xwing', name: 'Caza estelar (mini)', number: '30051', file: 'bloques/30051-xwing-mini.mpd' },
  { id: 'radar', name: 'Camión radar', number: '889', file: 'bloques/889-camion-radar.mpd' },
  { id: 'faro', name: 'Faro', number: '30023', file: 'bloques/30023-faro.mpd' },
];

/**
 * Prueba técnica de «Bloques» (08-12-2026, sin enlace en el menú: `/bloques`): un set en 3D que se monta paso a paso,
 * como su manual. Base para la colección de sets (bolsas de piezas en los sobres, minifiguras, estantería).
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
  protected readonly loading = signal(true);
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly step = signal(0);
  protected readonly steps = signal(1);
  protected readonly pieces = signal(0);
  protected readonly placed = signal(0);
  protected readonly playing = signal(false);
  protected readonly spinning = signal(true);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  protected viewer: BloquesViewer | null = null;
  private playTimer: ReturnType<typeof setInterval> | null = null;
  private loadId = 0;

  constructor() {
    effect(() => {
      const set = this.current();
      const canvas = this.canvas().nativeElement;
      untracked(() => void this.load(set, canvas));
    });
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      this.viewer?.dispose();
    });
  }

  private async load(set: BloquesSet, canvas: HTMLCanvasElement): Promise<void> {
    const id = ++this.loadId;
    this.stop();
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
      v.setAutoRotate(this.spinning());
      // Empieza vacío y se monta solo.
      this.go(0, false);
      this.play();
    } catch {
      if (id === this.loadId) this.error.set('No se pudo cargar el set.');
    } finally {
      if (id === this.loadId) this.loading.set(false);
    }
  }

  protected pick(s: BloquesSet): void {
    if (s.id !== this.current().id) this.current.set(s);
  }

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
}
