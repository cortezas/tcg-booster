import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, viewChild } from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { CollectionService } from '../../core/collection/collection.service';
import { CatalogService } from '../../core/data/catalog.service';
import { gameAbbr } from '../../core/data/game-meta';
import { MISSION_TYPE_LABELS, MissionCard, MissionStep, MissionType, bonusText, byCloseness } from '../../core/missions/missions';
import { CardDetailComponent, cardNavOf, stepIn } from '../collection/components/card-detail.component';
import { MEDAL_LABEL, missionAchievements } from '../../core/economy/achievements';
import { MissionClaim, MissionView, MissionsService } from '../../core/missions/missions.service';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';

type Tab = 'curso' | 'reclamar' | 'hechas';
type TypeFilter = 'todas' | MissionType;

/** Misiones por página: pocas en el móvil (el scroll largo cansa), más en el ordenador. */
const PAGE_MOBILE = 8;
const PAGE_DESKTOP = 24;
const HECHAS_PAGE = 20;

/** Misiones (fase 4 de «Bóveda · Tasación»): lista con filtros, detalle y pantalla del premio. */
@Component({
  selector: 'app-missions-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgTemplateOutlet, DropdownComponent, CardDetailComponent],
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
  protected readonly page = signal(0);
  private readonly wide = signal(typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches);
  private readonly perPage = computed(() => (this.tab() === 'hechas' ? HECHAS_PAGE : this.wide() ? PAGE_DESKTOP : PAGE_MOBILE));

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
  /** Total de elementos paginados en la pestaña actual. */
  private readonly pagedCount = computed(() => (this.tab() === 'hechas' ? this.hechasItems().length : this.list().length));
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.pagedCount() / this.perPage())));
  protected readonly pageNow = computed(() => Math.min(this.page(), this.pages() - 1));
  protected readonly visible = computed(() => {
    const per = this.perPage();
    return this.list().slice(this.pageNow() * per, (this.pageNow() + 1) * per);
  });
  /** Completadas en una sola lista (retos semanales primero) para paginarlas. */
  private readonly hechasItems = computed(() => {
    const h = this.hechas();
    return [
      ...h.weekly.map((m) => ({ kind: 'w' as const, id: m.id, title: m.title, claim: null })),
      ...h.claimed.map((c) => ({ kind: 'c' as const, id: c.id, title: c.title, claim: c })),
    ];
  });
  protected readonly hechasVisible = computed(() => {
    const per = this.perPage();
    return this.hechasItems().slice(this.pageNow() * per, (this.pageNow() + 1) * per);
  });

  protected readonly totalCompleted = computed(() => this.missions.claims().length);
  /** Todas las misiones que hay ahora mismo: hechas + las de la lista + los peldaños que vienen detrás. */
  protected readonly totalAll = computed(() => {
    let n = this.totalCompleted();
    for (const m of this.all()) if (m.state !== 'hecha') n += 1 + (m.later ?? 0);
    return n;
  });
  /** Trofeos de misiones (los mismos del perfil). */
  protected readonly trophies = computed(() =>
    missionAchievements(this.missions.stats()).map((a) => ({
      id: a.id,
      title: a.title,
      tier: a.tier,
      got: a.done || a.medals > 0,
      medal: a.medal ? MEDAL_LABEL[a.medal] : a.done ? 'Conseguido' : 'Sin conseguir',
      next: a.done ? '' : a.levels > 1 ? `${a.progress.toLocaleString('es-ES')}/${a.target.toLocaleString('es-ES')}` : a.description,
    })),
  );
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

  // ── Ficha de una carta (encima del detalle: «Ver» no te saca de Misiones) ──
  protected readonly viewing = signal<{ list: readonly MissionCard[]; i: number; owned: boolean } | null>(null);
  protected readonly viewCard = computed(() => {
    const v = this.viewing();
    return v ? (v.list[v.i] ?? null) : null;
  });
  protected readonly viewNav = computed(() => {
    const v = this.viewing();
    return v ? cardNavOf(v.list, v.i, (c) => c.src, 'Misiones') : null;
  });
  private cardClosedAt = 0;

  protected openCard(card: MissionCard, list: readonly MissionCard[], owned: boolean): void {
    const i = list.findIndex((c) => c.cardId === card.cardId);
    this.viewing.set({ list, i: Math.max(0, i), owned });
  }

  protected openMissing(f: MissionStep, d: MissionView): void {
    if (!f.card) {
      if (f.go) this.go(f.go.route, f.go.query);
      return;
    }
    const list = d.missing.filter((x) => x.card).map((x) => x.card!);
    this.openCard(f.card, list, false);
  }

  protected viewStep(dir: -1 | 1): void {
    const v = this.viewing();
    if (!v) return;
    const next = stepIn(v.list, v.i, dir);
    if (next) this.viewing.set({ ...v, i: v.list.indexOf(next) });
  }

  protected closeCard(): void {
    this.viewing.set(null);
    this.cardClosedAt = Date.now();
  }

  protected entryOf(id: string) {
    return this.collection.entries().get(id);
  }

  // ── Premio ──
  protected readonly claiming = signal(false);
  protected readonly claimError = signal<string | null>(null);
  protected readonly celebrated = signal<{ title: string; reward: number; bonus: string | null } | null>(null);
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
      this.page.set(0);
    });
    effect(() => {
      const el = this.detail()?.nativeElement;
      if (el) queueMicrotask(() => el.querySelector<HTMLElement>('.det__close')?.focus());
    });
    const mq = typeof matchMedia === 'function' ? matchMedia('(min-width: 1024px)') : null;
    const onMq = (e: MediaQueryListEvent) => this.wide.set(e.matches);
    mq?.addEventListener('change', onMq);
    inject(DestroyRef).onDestroy(() => {
      this.doc.body.classList.remove('missions-lock');
      mq?.removeEventListener('change', onMq);
    });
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
    const base = m.reward > 0 ? `${m.reward.toLocaleString('es-ES')} polvo` : (m.rewardText ?? '');
    return m.bonus ? `${base} + ${bonusText(m.bonus)}` : base;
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

  protected goPage(p: number): void {
    const next = Math.max(0, Math.min(this.pages() - 1, p));
    if (next === this.pageNow()) return;
    this.page.set(next);
    // Vuelve al principio de la lista (no al principio de la página entera).
    queueMicrotask(() => this.doc.getElementById('mis-lista')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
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
    // La ficha de la carta se cierra sola con Escape: no cerrar también la misión.
    if (this.viewing() || Date.now() - this.cardClosedAt < 300) return;
    if (this.celebrated()) this.closeCelebration();
    else if (this.selectedId()) this.close();
  }

  protected go(route: string[], query?: Record<string, string>): void {
    this.close();
    void this.router.navigate(route, query ? { queryParams: query } : undefined);
  }

  protected readonly claimingAll = signal<number | null>(null);
  protected readonly claimAllMsg = signal<string | null>(null);

  protected async claimAll(): Promise<void> {
    if (this.claimingAll() !== null || this.claiming()) return;
    this.claimingAll.set(0);
    this.claimAllMsg.set(null);
    this.claimError.set(null);
    try {
      const r = await this.missions.claimAll((n) => this.claimingAll.set(n));
      const done = r.n === 1 ? 'Has reclamado 1 misión' : `Has reclamado ${r.n.toLocaleString('es-ES')} misiones`;
      const msg = `${done}: +${r.dust.toLocaleString('es-ES')} de polvo.` + (r.limited ? ' Has llegado al máximo de premios de hoy; mañana puedes seguir.' : '');
      this.claimAllMsg.set(r.n === 0 && r.limited ? 'Has llegado al máximo de premios de misiones de hoy; mañana puedes seguir.' : msg);
      this.live.set(this.claimAllMsg()!);
    } catch (e) {
      this.claimAllMsg.set(e instanceof Error ? e.message : 'No se ha podido reclamar');
    } finally {
      this.claimingAll.set(null);
    }
  }

  protected async claim(m: MissionView): Promise<void> {
    if (this.claiming()) return;
    this.claiming.set(true);
    this.claimError.set(null);
    try {
      await this.missions.claim(m);
      this.selectedId.set(null);
      this.celebrated.set({ title: m.title, reward: m.reward, bonus: m.bonus ? bonusText(m.bonus) : null });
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
  return !/^(gold|g8|g10|w|cx|gu|cp|rep|gj|r10|mc|gh|hc|cr|hx|et|g100):/.test(id);
}

/** Tipo de una misión reclamada, por su prefijo. */
function claimType(id: string): MissionType {
  const p = id.split(':')[0];
  if (p === 'era' || p === 'yr' || p === 'gj' || p === 'eh' || p === 'ef' || p === 'n20' || p === 'g100') return 'cruzada';
  if (p === 'ch' || p === 'cx' || p === 'ar' || p === 'ac') return 'personaje';
  if (p === 'gt' || p === 'rv' || p === 'gold' || p === 'g8' || p === 'g10' || p === 'gb' || p === 'gg' || p === 'hits' || p === 'rb' || p === 'rx' || p === 'r10' || p === 'mc' || p === 'gh' || p === 'hc') return 'rareza';
  if (p === 'w') return 'temporal';
  return 'juego';
}
