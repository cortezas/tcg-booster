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

/** Set a medias (localStorage, por set): piezas colocadas y tiempo. */
export interface BloquesSave {
  placed: number[];
  ms: number;
}
const saveKey = (id: string) => `tb-bloques-${id}`;
const bestKey = (id: string) => `tb-bloques-best-${id}`;
export function readSave(id: string): BloquesSave | null {
  try {
    const v = JSON.parse(localStorage.getItem(saveKey(id)) ?? 'null') as BloquesSave | null;
    return v && Array.isArray(v.placed) && v.placed.length ? v : null;
  } catch {
    return null;
  }
}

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
  host: { '(window:resize)': 'viewer?.resize()', '(document:keydown)': 'onKey($event)', '(window:pagehide)': 'persist()' },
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
  protected readonly elapsed = computed(() => this.finalTime() ?? this.baseMsSig() + (this.startedAt() ? this.now() - this.startedAt()! : 0));
  private readonly baseMsSig = signal(0);
  protected readonly clock = clock;
  protected readonly drag = signal<{ item: TrayItem; x: number; y: number; over: boolean } | null>(null);
  /** Pieza encima de su hueco esperando a que la gires. */
  protected readonly orienting = signal(false);
  /** Set a medias del set elegido (para «Seguir montando»). */
  protected readonly saved = signal<BloquesSave | null>(readSave(SETS[0].id));
  protected readonly best = signal<number | null>(null);
  protected readonly newBest = signal(false);
  /** Tiempo de las sesiones anteriores del set a medias. */
  private baseMs = 0;
  private spinFrom: number | null = null;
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
      this.persist();
      this.stop();
      this.stopClock();
      this.viewer?.dispose();
    });
  }

  private async load(set: BloquesSet, canvas: HTMLCanvasElement): Promise<void> {
    const id = ++this.loadId;
    this.saved.set(readSave(set.id));
    this.best.set(Number(localStorage.getItem(bestKey(set.id))) || null);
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
    if (s.id === this.current().id) return;
    this.persist();
    this.current.set(s);
  }

  /** Desde «Ver montaje»: sigue el set a medias. */
  protected resume(): void {
    this.mode.set('montar');
    this.startBuild();
  }

  protected setMode(m: Mode): void {
    if (m === this.mode()) return;
    this.mode.set(m);
    if (!this.viewer) return;
    if (m === 'montar') return this.startBuild();
    this.persist();
    this.orienting.set(false);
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
  /** Empieza (o sigue, si hay un set a medias) el montaje. */
  protected startBuild(fresh = false): void {
    if (!this.viewer) return;
    this.stop();
    this.stopClock();
    this.orienting.set(false);
    this.viewer.setAutoRotate(false);
    this.viewer.startBuild();
    const save = fresh ? null : readSave(this.current().id);
    if (fresh) localStorage.removeItem(saveKey(this.current().id));
    this.baseMs = save?.ms ?? 0;
    this.baseMsSig.set(this.baseMs);
    if (save) this.viewer.restore(save.placed);
    this.saved.set(save);
    this.done.set(false);
    this.newBest.set(false);
    this.startedAt.set(null);
    this.finalTime.set(null);
    this.hint.set(save ? 'Seguimos donde lo dejaste.' : 'Arrastra cada pieza a su silueta y gírala hasta que encaje.');
    this.sync();
  }

  /** Guarda el set a medias (se llama al colocar cada pieza y al salir). */
  protected persist(): void {
    if (!this.viewer || this.mode() !== 'montar' || this.done()) return;
    const placed = this.viewer.placedIndices();
    if (!placed.length) return;
    const ms = this.baseMs + (this.startedAt() ? Date.now() - this.startedAt()! : 0);
    const save: BloquesSave = { placed, ms };
    localStorage.setItem(saveKey(this.current().id), JSON.stringify(save));
    this.saved.set(save);
  }

  private sync(): void {
    if (!this.viewer) return;
    const s = this.viewer.buildState();
    this.step.set(s.step);
    this.placed.set(s.placed);
    this.tray.set(s.done ? [] : this.viewer.tray());
    if (s.done && !this.done()) {
      this.done.set(true);
      const total = this.baseMs + (this.startedAt() ? Date.now() - this.startedAt()! : 0);
      this.finalTime.set(total);
      localStorage.removeItem(saveKey(this.current().id));
      this.saved.set(null);
      const prev = this.best();
      if (!prev || total < prev) {
        localStorage.setItem(bestKey(this.current().id), String(total));
        this.best.set(total);
        this.newBest.set(!!prev);
      }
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
    if (e.button !== 0 || !this.viewer) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.dragStart = { x: e.clientX, y: e.clientY, moved: false };
    this.orienting.set(false);
    this.viewer.grab(item.kind);
    this.drag.set({ item, x: e.clientX, y: e.clientY, over: false });
    e.preventDefault();
  }

  protected onTrayMove(e: PointerEvent): void {
    const d = this.drag();
    if (!d || !this.viewer) return;
    if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 8) this.dragStart.moved = true;
    const over = this.viewer.moveHand(e.clientX, e.clientY);
    this.drag.set({ ...d, x: e.clientX, y: e.clientY, over });
  }

  protected onTrayUp(e: PointerEvent): void {
    const d = this.drag();
    this.drag.set(null);
    if (!d || !this.viewer) return;
    if (!this.dragStart.moved) {
      // Un toque: se queda resaltado dónde va.
      this.viewer.dropHand();
      this.viewer.highlight(d.item.kind);
      this.hint.set('Arrástrala hasta la silueta amarilla.');
      return;
    }
    const r = this.viewer.release(e.clientX, e.clientY);
    if (r === 'placed') return this.placedOne();
    if (r === 'orient') {
      this.orienting.set(true);
      this.hint.set('Está en su sitio: gírala hasta que encaje.');
      return;
    }
    this.miss.set(d.item.kind);
    this.hint.set('Ahí no encaja: suéltala sobre su silueta amarilla.');
    setTimeout(() => this.miss.set(null), 450);
  }

  private placedOne(): void {
    this.orienting.set(false);
    this.startClock();
    navigator.vibrate?.(15);
    this.hint.set('');
    this.sync();
    this.persist();
  }

  /** Girar la pieza que está encima de su hueco. */
  protected spin(deg: number): void {
    if (this.viewer?.rotateHand(deg)) this.placedOne();
  }

  protected cancelOrient(): void {
    this.viewer?.dropHand();
    this.orienting.set(false);
    this.hint.set('');
  }

  // Arrastrar sobre la rueda para girar (1 px ≈ 1,2°).
  protected onSpinDown(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.spinFrom = e.clientX;
  }

  protected onSpinMove(e: PointerEvent): void {
    if (this.spinFrom === null) return;
    const dx = e.clientX - this.spinFrom;
    if (Math.abs(dx) < 2) return;
    this.spinFrom = e.clientX;
    this.spin(dx * 1.2);
  }

  protected onSpinUp(): void {
    this.spinFrom = null;
  }

  /** Q / E giran la pieza (ordenador). */
  protected onKey(e: KeyboardEvent): void {
    if (!this.orienting()) return;
    if (e.key === 'q' || e.key === 'Q') this.spin(-15);
    else if (e.key === 'e' || e.key === 'E') this.spin(15);
    else if (e.key === 'Escape') this.cancelOrient();
  }

  /** Teclado (Intro/Espacio en una pieza): se coloca sola. */
  protected onTrayKey(e: KeyboardEvent, item: TrayItem): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.viewer?.dropHand();
    if (this.viewer?.placeOne(item.kind)) this.placedOne();
  }
}
