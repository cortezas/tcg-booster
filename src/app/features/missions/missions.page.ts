import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, viewChild } from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { CollectionService } from '../../core/collection/collection.service';
import { CatalogService } from '../../core/data/catalog.service';
import { gameAbbr } from '../../core/data/game-meta';
import { MISSION_TYPE_LABELS, MissionType, byCloseness } from '../../core/missions/missions';
import { MissionClaim, MissionView, MissionsService } from '../../core/missions/missions.service';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';

type Tab = 'curso' | 'reclamar' | 'hechas';
type TypeFilter = 'todas' | MissionType;

const PAGE = 24;

/** Misiones (fase 4 de «Bóveda · Tasación»): lista con filtros, detalle y pantalla del premio. */
@Component({
  selector: 'app-missions-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgTemplateOutlet, DropdownComponent],
  templateUrl: './missions.page.html',
  styleUrl: './missions.page.scss',
})
export class MissionsPage {
  protected readonly missions = inject(MissionsService);
  private readonly collection = inject(CollectionService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);

  protected readonly types = MISSION_TYPE_LABELS;
  protected readonly typeKeys: TypeFilter[] = ['todas', 'cruzada', 'personaje', 'rareza', 'juego', 'temporal'];
  protected readonly typeNames: Record<TypeFilter, string> = {
    todas: 'Todas',
    cruzada: 'Cruzadas',
    personaje: 'Personajes',
    rareza: 'Rareza y acabado',
    juego: 'Por juego',
    temporal: 'Temporales',
  };

  protected readonly tab = signal<Tab>('curso');
  protected readonly game = signal<string>('todos');
  protected readonly type = signal<TypeFilter>('todas');
  protected readonly shown = signal(PAGE);

  protected readonly dust = computed(() => this.collection.wallet().dust);

  private readonly all = this.missions.missions;
  /** Juegos con alguna misión (para el desplegable). */
  protected readonly gameOptions = computed<DropdownOption[]>(() => {
    const counts = new Map<string, number>();
    for (const m of this.all()) for (const g of m.games) if (g !== '*') counts.set(g, (counts.get(g) ?? 0) + 1);
    const opts = [...counts]
      .map(([id, n]) => ({ value: id, label: this.gameName(id), hint: String(n) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
    return [{ value: 'todos', label: 'Todos los juegos' }, ...opts];
  });

  private readonly filtered = computed(() => {
    const g = this.game();
    const t = this.type();
    return this.all().filter((m) => (g === 'todos' || m.games.includes(g as never) || m.games.includes('*')) && (t === 'todas' || m.type === t));
  });
  protected readonly enCurso = computed(() => this.filtered().filter((m) => m.state === 'curso').sort(byCloseness));
  protected readonly porReclamar = computed(() => this.filtered().filter((m) => m.state === 'reclamar'));
  /** Completadas: lo reclamado (guardado) y los retos semanales ya cumplidos. */
  protected readonly hechas = computed(() => {
    const g = this.game();
    const t = this.type();
    const claimed = this.missions.claims().filter((c) => (g === 'todos' || !hasGame(c.id) || c.id.split(':')[1] === g) && (t === 'todas' || claimType(c.id) === t));
    const weekly = this.filtered().filter((m) => m.state === 'hecha' && m.claimElsewhere);
    return { claimed, weekly, n: claimed.length + weekly.length };
  });

  protected readonly top = computed(() => (this.tab() === 'curso' ? this.enCurso().slice(0, 3) : []));
  protected readonly list = computed(() => {
    if (this.tab() === 'curso') return this.enCurso().slice(3);
    if (this.tab() === 'reclamar') return this.porReclamar();
    return [];
  });
  protected readonly visible = computed(() => this.list().slice(0, this.shown()));

  protected readonly totalCompleted = computed(() => this.missions.claims().length);
  protected readonly loadingView = computed(() => !this.missions.loaded() && (this.missions.loading() || !this.missions.error()));

  // ── Detalle ──
  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return id ? (this.all().find((m) => m.id === id) ?? null) : null;
  });
  protected readonly seg = signal<'f' | 't'>('f');
  protected readonly missingShown = signal(30);
  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');
  private lastFocus: HTMLElement | null = null;

  // ── Premio ──
  protected readonly claiming = signal(false);
  protected readonly claimError = signal<string | null>(null);
  protected readonly celebrated = signal<{ title: string; reward: number } | null>(null);
  protected readonly live = signal('');

  constructor() {
    void this.missions.ensureLoaded();
    // El aviso flotante no hace falta si ya estás en Misiones.
    this.missions.dismissNotice();
    effect(() => {
      // Al cambiar filtros o pestaña se vuelve a la primera página.
      this.tab();
      this.game();
      this.type();
      this.shown.set(PAGE);
    });
    effect(() => {
      const el = this.detail()?.nativeElement;
      if (el) queueMicrotask(() => el.querySelector<HTMLElement>('.det__close')?.focus());
    });
    inject(DestroyRef).onDestroy(() => this.doc.body.classList.remove('missions-lock'));
  }

  protected gameName(id: string): string {
    const g = this.catalog.game(id);
    return g ? g.name.replace(/ (TCG|Card Game)$/i, '') : id;
  }

  protected gameMark(id: string): string {
    if (id === '*') return '∗';
    const g = this.catalog.game(id);
    return g ? gameAbbr(g) : id.slice(0, 2).toUpperCase();
  }

  protected typeLabel(t: MissionType): string {
    return MISSION_TYPE_LABELS[t] ?? t;
  }

  protected gamesText(m: MissionView): string {
    return m.games.map((g) => (g === '*' ? 'Cualquier juego' : this.gameName(g))).join(' · ');
  }

  protected pct(m: { have: number; total: number }): number {
    return Math.round((m.have / Math.max(1, m.total)) * 100);
  }

  protected rewardText(m: MissionView): string {
    return m.reward > 0 ? `${m.reward.toLocaleString('es-ES')} polvo` : (m.rewardText ?? '');
  }

  protected ariaOf(m: MissionView): string {
    const st = m.state === 'reclamar' ? 'completada, premio por reclamar' : m.state === 'hecha' ? 'completada' : `${m.have} de ${m.total}`;
    return `${m.title}. ${st}. Premio: ${this.rewardText(m)}`;
  }

  protected setTab(t: Tab): void {
    this.tab.set(t);
  }

  protected onTabKey(e: KeyboardEvent): void {
    const order: Tab[] = ['curso', 'reclamar', 'hechas'];
    const i = order.indexOf(this.tab());
    const next = e.key === 'ArrowRight' ? order[(i + 1) % 3] : e.key === 'ArrowLeft' ? order[(i + 2) % 3] : null;
    if (!next) return;
    e.preventDefault();
    this.tab.set(next);
    queueMicrotask(() => this.doc.getElementById(`mtab-${next}`)?.focus());
  }

  protected more(): void {
    this.shown.update((n) => n + PAGE);
  }

  protected resetFilters(): void {
    this.game.set('todos');
    this.type.set('todas');
  }

  protected open(m: MissionView): void {
    this.lastFocus = this.doc.activeElement as HTMLElement | null;
    this.selectedId.set(m.id);
    this.seg.set(m.have >= m.total ? 't' : 'f');
    this.missingShown.set(30);
    this.claimError.set(null);
    this.doc.body.classList.add('missions-lock');
  }

  protected close(): void {
    this.selectedId.set(null);
    this.doc.body.classList.remove('missions-lock');
    this.lastFocus?.focus?.();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.celebrated()) this.closeCelebration();
    else if (this.selectedId()) this.close();
  }

  protected go(route: string[], query?: Record<string, string>): void {
    this.close();
    void this.router.navigate(route, query ? { queryParams: query } : undefined);
  }

  protected async claim(m: MissionView): Promise<void> {
    if (this.claiming()) return;
    this.claiming.set(true);
    this.claimError.set(null);
    try {
      await this.missions.claim(m);
      this.selectedId.set(null);
      this.celebrated.set({ title: m.title, reward: m.reward });
      this.live.set(`Misión completada: ${m.title}. Has ganado ${m.reward.toLocaleString('es-ES')} de polvo.`);
      this.doc.body.classList.add('missions-lock');
    } catch (e) {
      this.claimError.set(e instanceof Error ? e.message : 'No se ha podido reclamar');
    } finally {
      this.claiming.set(false);
    }
  }

  protected closeCelebration(): void {
    this.celebrated.set(null);
    this.doc.body.classList.remove('missions-lock');
    this.lastFocus?.focus?.();
  }

  protected readonly restText = computed(() => {
    const n = this.missions.claimableCount();
    return n === 0 ? 'Ya no te queda nada por reclamar.' : n === 1 ? 'Te queda 1 premio por reclamar.' : `Te quedan ${n} premios por reclamar.`;
  });

  protected seeClaimable(): void {
    this.closeCelebration();
    this.tab.set('reclamar');
  }

  protected dateOf(c: MissionClaim): string {
    return new Date(c.at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  }

  protected trackId = (_: number, m: { id: string }) => m.id;
}

/** ¿El id de la misión lleva un juego? (`gold:3`, `g8:1`… no). */
function hasGame(id: string): boolean {
  return !/^(gold|g8|g10|w|cx):/.test(id);
}

/** Tipo de una misión reclamada, por su prefijo. */
function claimType(id: string): MissionType {
  const p = id.split(':')[0];
  if (p === 'era' || p === 'yr') return 'cruzada';
  if (p === 'ch' || p === 'cx' || p === 'ar') return 'personaje';
  if (p === 'gt' || p === 'rv' || p === 'gold' || p === 'g8' || p === 'g10') return 'rareza';
  if (p === 'w') return 'temporal';
  return 'juego';
}
