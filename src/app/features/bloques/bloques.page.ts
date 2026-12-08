import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Location, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { LegoSet, bagProgress, loadLegoSets } from '../../core/data/lego';
import { CollectionService } from '../../core/collection/collection.service';
import { BloquesSave, clock } from './bloques-save';
import { LegoBuildsService } from '../../core/data/lego-builds.service';
import { BloquesViewer, TrayItem, YAW_TOLERANCE, createBloquesViewer } from './bloques-viewer';

export { clock } from './bloques-save';

type Mode = 'ver' | 'montar';

/** Tiempo para lectores de pantalla: «2 minutos 41 segundos». */
export function clockLong(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m ? `${m} ${m === 1 ? 'minuto' : 'minutos'} ` : ''}${r} ${r === 1 ? 'segundo' : 'segundos'}`;
}

/** Marcas de la rueda de giro: cada 15° (16 px), más largas cada 45°; la del sentido bueno (0) en amarillo. */
export function wheelTicks(offset: number, width = 230): { x: number; h: number; y: number; kind: 'fit' | 'big' | 'small' }[] {
  const mid = width / 2;
  const out: { x: number; h: number; y: number; kind: 'fit' | 'big' | 'small' }[] = [];
  for (let a = -180; a <= 180; a += 15) {
    const x = mid + (a - offset) * (16 / 15);
    if (x < 2 || x > width - 2) continue;
    const kind = a === 0 ? 'fit' : a % 45 === 0 ? 'big' : 'small';
    out.push({ x, kind, y: kind === 'fit' ? 6 : kind === 'big' ? 12 : 18, h: kind === 'fit' ? 30 : kind === 'big' ? 22 : 14 });
  }
  return out;
}

const SPEEDS = [1, 2, 0.5] as const;

/**
 * «Bloques» (`/bloques`, sin enlace en el menú todavía): un set en 3D que montas tú arrastrando cada pieza a su silueta
 * y girándola hasta que encaje (Montarlo yo), o que se monta solo paso a paso (Ver montaje). Diseño: traspaso de
 * Claude Design (`docs/rediseno/bloques-handoff.md`).
 */
@Component({
  selector: 'app-bloques-page',
  imports: [RouterLink, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bloques.page.html',
  styleUrl: './bloques.page.scss',
  host: {
    '(window:resize)': 'onResize()',
    '(document:keydown)': 'onKey($event)',
    '(window:pagehide)': 'persist()',
    '(document:pointerdown)': 'onDocDown($event)',
  },
})
export class BloquesPage {
  /** Set de la URL (`/montar/<set>`). */
  readonly set = input<string>();
  private readonly catalog = inject(CatalogService);
  protected readonly collection = inject(CollectionService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly buildsSvc = inject(LegoBuildsService);
  protected readonly sets = signal<LegoSet[]>([]);
  /** Expansión del set (para «Abrir sobres de LEGO»); la primera si aún no ha cargado. */
  protected readonly expansionId = computed(() => this.current()?.expansionId ?? '');
  /** Sin historial dentro de la app (enlace directo): la colección de su expansión. */
  protected readonly backLink = computed(() => (this.expansionId() ? ['/lego', this.expansionId()] : ['/vitrina']));

  /** Volver: a la página de la que vienes (colección, Vitrina, sobre…), no siempre a la Vitrina. */
  protected goBack(ev: Event): void {
    const nav = (history.state as { navigationId?: number } | null)?.navigationId ?? 1;
    if (nav > 1) {
      ev.preventDefault();
      this.location.back();
    }
  }
  protected readonly current = computed((): LegoSet | null => this.sets().find((s) => s.id === this.set()) ?? this.sets()[0] ?? null);
  /** Bolsas que tienes del set: sin todas, «Montarlo yo» y «Ver montaje» están bloqueados. */
  protected readonly bags = computed(() => {
    const s = this.current();
    const entries = this.collection.entries();
    return bagProgress(s?.bagIds ?? [], (id) => entries.get(id)?.count ?? 0);
  });
  protected readonly unlocked = computed(() => !!this.current() && this.bags().missing === 0);
  protected readonly mode = signal<Mode>('montar');
  protected readonly loading = signal(true);
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly step = signal(0);
  protected readonly steps = signal(1);
  protected readonly pieces = signal(0);
  protected readonly placed = signal(0);
  protected readonly stepPlaced = signal(0);
  protected readonly stepTotal = signal(0);
  protected readonly playing = signal(false);
  protected readonly spinning = signal(true);
  protected readonly speed = signal<(typeof SPEEDS)[number]>(1);
  protected readonly menu = signal(false);
  protected readonly stepItems = signal<TrayItem[]>([]);
  protected readonly clock = clock;
  protected readonly clockLong = clockLong;
  protected readonly tol = YAW_TOLERANCE;

  /** Segmentos de la barra de pasos: hecho, actual (con su parte hecha) o pendiente. */
  protected readonly bar = computed(() => {
    const cur = this.step();
    const part = this.mode() === 'montar' && this.stepTotal() ? Math.round((this.stepPlaced() / this.stepTotal()) * 100) : 0;
    return Array.from({ length: this.steps() }, (_, i) => (i < cur || (this.mode() === 'montar' && this.done()) ? 100 : i === cur ? part : -1));
  });

  // Montarlo yo.
  protected readonly tray = signal<TrayItem[]>([]);
  protected readonly done = signal(false);
  protected readonly startedAt = signal<number | null>(null);
  protected readonly now = signal(Date.now());
  protected readonly finalTime = signal<number | null>(null);
  private readonly baseMsSig = signal(0);
  protected readonly elapsed = computed(() => this.finalTime() ?? this.baseMsSig() + (this.startedAt() ? this.now() - this.startedAt()! : 0));
  protected readonly drag = signal<{ item: TrayItem; x: number; y: number; over: boolean } | null>(null);
  /** Pieza encima de su hueco esperando a que la gires. */
  protected readonly orienting = signal<TrayItem | null>(null);
  /** Giro respecto al sentido bueno (rueda). */
  protected readonly offset = signal(0);
  protected readonly ticks = computed(() => wheelTicks(this.offset()));
  protected readonly offsetText = computed(() => {
    const o = Math.round(this.offset());
    return `${o > 0 ? '+' : o < 0 ? '−' : ''}${Math.abs(o)}°`;
  });
  protected readonly band = computed(() => ({ x: 115 + (-this.tol - this.offset()) * (16 / 15), w: (2 * this.tol * 16) / 15 }));
  protected readonly saved = signal<BloquesSave | null>(null);
  protected readonly best = signal<number | null>(null);
  /** Récord de antes de esta vuelta (para «Récord anterior»). */
  protected readonly prevBest = signal<number | null>(null);
  protected readonly newBest = signal(false);
  protected readonly miss = signal<string | null>(null);
  protected readonly toast = signal<'fit' | 'miss' | null>(null);
  protected readonly hint = signal('Arrastra una pieza hasta su silueta');
  /** «¿Dónde va?»: ayuda activa y dónde pintar «Aquí va» (px sobre el lienzo). */
  protected readonly help = signal(false);
  protected readonly spotAt = signal<{ x: number; y: number } | null>(null);
  protected readonly hand = computed(() => this.drag()?.item.kind ?? this.orienting()?.kind ?? null);

  private baseMs = 0;
  private spinFrom: number | null = null;
  private dragStart = { x: 0, y: 0, moved: false };
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private helpRaf = 0;

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  protected viewer: BloquesViewer | null = null;
  private playTimer: ReturnType<typeof setTimeout> | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;
  private loadId = 0;

  constructor() {
    loadLegoSets(this.catalog)
      .then(({ sets }) => this.sets.set(sets))
      .catch(() => this.error.set('No se pudo cargar la colección.'));
    effect(() => {
      const set = this.current();
      const open = this.unlocked();
      const canvas = this.canvas().nativeElement;
      if (set) untracked(() => void this.load(set, canvas, open));
    });
    inject(DestroyRef).onDestroy(() => {
      this.persist();
      this.stop();
      this.stopClock();
      cancelAnimationFrame(this.helpRaf);
      this.viewer?.dispose();
    });
    queueMicrotask(() => this.onResize());
  }

  /** La pantalla ocupa el alto libre (entre las barras de arriba y la de pestañas). */
  protected onResize(): void {
    const el = this.host.nativeElement as HTMLElement;
    const main = el.closest('.app-main') as HTMLElement | null;
    const bottom = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
    const top = el.getBoundingClientRect().top + window.scrollY;
    el.style.setProperty('--bl-h', `${Math.max(520, window.innerHeight - top - bottom)}px`);
    this.viewer?.resize();
  }

  private async load(set: LegoSet, canvas: HTMLCanvasElement, open = true): Promise<void> {
    const id = ++this.loadId;
    this.saved.set(this.buildsSvc.save(set.id));
    this.best.set(this.buildsSvc.best(set.id));
    this.stop();
    this.stopClock();
    this.setHelp(false);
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
      this.onResize();
      if (!open) {
        // Bloqueado: el set montado, quieto y girando despacio (como la foto de la caja).
        v.stopBuild();
        v.setAutoRotate(true);
        this.step.set(v.steps - 1);
      } else if (this.mode() === 'montar') this.startBuild();
      else this.startWatch();
    } catch {
      if (id === this.loadId) this.error.set('No se pudo cargar el modelo 3D.');
    } finally {
      if (id === this.loadId) this.loading.set(false);
    }
  }

  protected retry(): void {
    const s = this.current();
    if (s) this.load(s, this.canvas().nativeElement, this.unlocked());
  }

  protected pick(s: LegoSet): void {
    this.menu.set(false);
    if (s.id === this.current()?.id) return;
    this.persist();
    this.router.navigate(['/montar', s.id]);
  }

  protected setMode(m: Mode): void {
    this.menu.set(false);
    if (m === this.mode()) return;
    this.mode.set(m);
    if (!this.viewer) return;
    if (m === 'montar') return this.startBuild();
    this.persist();
    this.startWatch();
  }

  // ── Ver montaje ──
  private startWatch(): void {
    if (!this.viewer) return;
    this.orienting.set(null);
    this.setHelp(false);
    this.stopClock();
    this.viewer.stopBuild();
    this.viewer.setAutoRotate(this.spinning());
    this.go(0, false);
    this.play();
  }

  protected go(step: number, animate = true): void {
    if (!this.viewer) return;
    const s = Math.max(0, Math.min(this.steps() - 1, step));
    this.viewer.showStep(s, animate);
    this.step.set(s);
    this.placed.set(this.viewer.piecesUpTo(s));
    this.stepItems.set(this.viewer.stepItems(s));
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
    this.go(Number((e.target as HTMLInputElement).value) - 1, false);
  }

  protected togglePlay(): void {
    if (this.playing()) return this.stop();
    if (this.step() >= this.steps() - 1) this.go(0, false);
    this.play();
  }

  protected cycleSpeed(): void {
    const i = SPEEDS.indexOf(this.speed());
    this.speed.set(SPEEDS[(i + 1) % SPEEDS.length]);
    if (this.playing()) this.play();
  }

  private play(): void {
    this.stop();
    this.playing.set(true);
    const tick = () => {
      if (this.step() >= this.steps() - 1) return this.stop();
      this.go(this.step() + 1);
      this.playTimer = setTimeout(tick, 900 / this.speed());
    };
    this.playTimer = setTimeout(tick, 900 / this.speed());
  }

  private stop(): void {
    if (this.playTimer) clearTimeout(this.playTimer);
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
    this.menu.set(false);
    if (!this.viewer) return;
    this.stop();
    this.stopClock();
    this.orienting.set(null);
    this.setHelp(false);
    this.viewer.setAutoRotate(false);
    this.viewer.startBuild();
    const save = fresh ? null : this.buildsSvc.save(this.current()!.id);
    if (fresh) this.buildsSvc.setSave(this.current()!.id, null);
    this.baseMs = save?.ms ?? 0;
    this.baseMsSig.set(this.baseMs);
    if (save) this.viewer.restore(save.placed);
    this.saved.set(save);
    this.done.set(false);
    this.newBest.set(false);
    this.startedAt.set(null);
    this.finalTime.set(null);
    this.hint.set(save ? 'Seguimos donde lo dejaste' : 'Arrastra una pieza hasta su silueta');
    this.sync();
  }

  /** Guarda el set a medias (se llama al colocar cada pieza y al salir). */
  protected persist(): void {
    if (!this.viewer || !this.current() || !this.unlocked() || this.mode() !== 'montar' || this.done()) return;
    const placed = this.viewer.placedIndices();
    if (!placed.length) return;
    const ms = this.baseMs + (this.startedAt() ? Date.now() - this.startedAt()! : 0);
    const save: BloquesSave = { placed, ms };
    this.buildsSvc.setSave(this.current()!.id, save);
    this.saved.set(save);
  }

  private sync(): void {
    if (!this.viewer) return;
    const s = this.viewer.buildState();
    this.step.set(s.step);
    this.placed.set(s.placed);
    this.stepPlaced.set(s.stepPlaced);
    this.stepTotal.set(s.stepTotal);
    this.tray.set(s.done ? [] : this.viewer.tray());
    if (s.done && !this.done()) {
      this.done.set(true);
      const total = this.baseMs + (this.startedAt() ? Date.now() - this.startedAt()! : 0);
      this.finalTime.set(total);
      this.saved.set(null);
      const prev = this.best();
      this.prevBest.set(prev);
      // Suma el montaje (logros y misiones) y guarda el tiempo si es récord; también en la cuenta.
      if (this.buildsSvc.finish(this.current()!.id, total)) {
        this.best.set(total);
        this.newBest.set(true);
      }
      this.stopClock();
      this.viewer.setAutoRotate(true);
      this.viewer.resetView();
      navigator.vibrate?.([20, 40, 60]);
    }
  }

  private startClock(): void {
    if (this.startedAt()) return;
    const t = Date.now();
    this.now.set(t);
    this.startedAt.set(t);
    this.tick = setInterval(() => this.now.set(Date.now()), 500);
  }

  private stopClock(): void {
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
  }

  private showToast(t: 'fit' | 'miss'): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toast.set(t);
    this.toastTimer = setTimeout(() => this.toast.set(null), t === 'fit' ? 1100 : 1600);
  }

  protected onTrayDown(e: PointerEvent, item: TrayItem): void {
    if (e.button !== 0 || !this.viewer || !item.left) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.dragStart = { x: e.clientX, y: e.clientY, moved: false };
    this.orienting.set(null);
    this.viewer.grab(item.kind);
    this.drag.set({ item, x: e.clientX, y: e.clientY, over: false });
  }

  protected onTrayMove(e: PointerEvent): void {
    const d = this.drag();
    if (!d || !this.viewer) return;
    if (Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) > 8) this.dragStart.moved = true;
    const over = this.viewer.moveHand(e.clientX, e.clientY);
    this.drag.set({ ...d, x: e.clientX, y: e.clientY, over });
  }

  /** El navegador se ha quedado el gesto (desliza la bandeja): la pieza vuelve. */
  protected onTrayCancel(): void {
    if (!this.drag()) return;
    this.drag.set(null);
    this.viewer?.dropHand();
    if (this.help()) this.viewer?.highlight(this.helpKind());
  }

  protected onTrayUp(e: PointerEvent): void {
    const d = this.drag();
    this.drag.set(null);
    if (!d || !this.viewer) return;
    if (!this.dragStart.moved) {
      // Un toque: se ilumina dónde va.
      this.viewer.dropHand();
      this.setHelp(true, d.item.kind);
      return;
    }
    const r = this.viewer.release(e.clientX, e.clientY);
    if (r === 'placed') return this.placedOne();
    if (r === 'orient') {
      this.orienting.set(d.item);
      this.offset.set(this.viewer.handOffset() ?? 0);
      this.hint.set('Llévala a la marca amarilla y encajará');
      return;
    }
    this.miss.set(d.item.kind);
    this.showToast('miss');
    if (this.help()) this.viewer.highlight(this.helpKind());
    setTimeout(() => this.miss.set(null), 450);
  }

  private placedOne(): void {
    this.orienting.set(null);
    this.setHelp(false);
    this.startClock();
    navigator.vibrate?.(15);
    this.showToast('fit');
    const before = this.step();
    this.sync();
    this.hint.set(this.step() !== before ? `¡Paso ${before + 1} hecho! Vamos con el ${this.step() + 1}` : 'Al completar el paso, pasas solo al siguiente');
    this.persist();
  }

  /** Girar la pieza que está encima de su hueco. */
  protected spin(deg: number): void {
    if (!this.viewer) return;
    if (this.viewer.rotateHand(deg)) return this.placedOne();
    this.offset.set(this.viewer.handOffset() ?? 0);
  }

  /** La rueda accesible (`input range`): lleva el giro al valor elegido. */
  protected onWheelInput(e: Event): void {
    this.spin(Number((e.target as HTMLInputElement).value) - this.offset());
  }

  protected cancelOrient(): void {
    this.viewer?.dropHand();
    this.orienting.set(null);
    this.hint.set('Arrastra una pieza hasta su silueta');
  }

  // Arrastrar la rueda: las marcas siguen al dedo (16 px = 15°).
  protected onSpinDown(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.spinFrom = e.clientX;
    e.preventDefault();
  }

  protected onSpinMove(e: PointerEvent): void {
    if (this.spinFrom === null) return;
    const dx = e.clientX - this.spinFrom;
    if (Math.abs(dx) < 2) return;
    this.spinFrom = e.clientX;
    this.spin((-dx * 15) / 16);
  }

  protected onSpinUp(): void {
    this.spinFrom = null;
  }

  // ── ¿Dónde va? ──
  private helpKind(): string | null {
    return this.hand() ?? this.tray().find((t) => t.left)?.kind ?? null;
  }

  protected toggleHelp(): void {
    this.setHelp(!this.help());
  }

  private setHelp(on: boolean, kind: string | null = null): void {
    this.help.set(on);
    cancelAnimationFrame(this.helpRaf);
    if (!on) {
      this.spotAt.set(null);
      if (!this.drag()) this.viewer?.highlight(null);
      return;
    }
    this.viewer?.highlight(kind ?? this.helpKind());
    this.hint.set('La ayuda se apaga cuando pones la pieza');
    const follow = () => {
      this.spotAt.set(this.viewer?.spot(kind ?? this.helpKind()) ?? null);
      this.helpRaf = requestAnimationFrame(follow);
    };
    follow();
  }

  // ── Teclado ──
  protected onKey(e: KeyboardEvent): void {
    if (!this.unlocked() || this.mode() !== 'montar' || this.done()) return;
    const t = e.target as HTMLElement | null;
    if (t?.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') return;
    const k = e.key.toLowerCase();
    if (this.orienting() && k === 'q') this.spin(-15);
    else if (this.orienting() && k === 'e') this.spin(15);
    else if (k === 'h') this.toggleHelp();
    else if (e.key === 'Escape') {
      if (this.menu()) this.menu.set(false);
      else if (this.orienting()) this.cancelOrient();
      else if (this.help()) this.setHelp(false);
    }
  }

  /** Teclado (Intro/Espacio en una pieza): se coloca sola. */
  protected onTrayKey(e: KeyboardEvent, item: TrayItem): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.viewer?.dropHand();
    if (this.viewer?.placeOne(item.kind)) this.placedOne();
  }

  /** Cierra el menú al tocar fuera. */
  protected onDocDown(e: PointerEvent): void {
    if (this.menu() && !(e.target as HTMLElement).closest('.menu, .menu-btn')) this.menu.set(false);
  }
}
