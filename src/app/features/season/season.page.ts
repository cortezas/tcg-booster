import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, resource, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import { InsufficientDustError } from '../../core/collection/collection.repository';
import { CollectionService } from '../../core/collection/collection.service';
import { Challenge, CHALLENGE_POINTS, weekKey, weekStart, weeklyChallenges } from '../../core/economy/challenges';
import { daysLeft, DAILY_CAP, ELITE_CHALLENGES, isBigLevel, MAX_LEVEL, Reward, REWARDS, RewardKind, SEASON, SEASONS, WILDCARD_NAME, XP } from '../../core/economy/season';
import { SeasonService } from '../../core/economy/season.service';
import { SocialExtrasService } from '../../core/social/extras.service';

type CellState = 'claimed' | 'ready' | 'locked' | 'elite-locked';

/** Nivel de la pista con sus dos premios (gratis y élite; puede faltar alguno). */
interface LevelRow {
  n: number;
  big: boolean;
  free: Reward | null;
  elite: Reward | null;
}

/** Reto para pintar (diario o semanal). */
interface ChallengeView {
  id: string;
  title: string;
  value: number;
  target: number;
  xp: number;
  done: boolean;
  /** Semanal hecho y sin reclamar. */
  claimable: boolean;
  claimed: boolean;
  weekly?: Challenge;
}

/** Iconos de premio (trazos de 24×24, los del diseño). */
const ICONS: Record<string, string> = {
  pack: 'M6 3h12v18H6zM6 7h12M6 17h12M10 12h4',
  dust: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
  back: 'M6 3h12v18H6zM12 8l3 4-3 4-3-4z',
  title: 'M4 7h16M4 12h10M4 17h7',
  wild: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
};

/** Niveles por página en el carril del ordenador. */
const PAGE = 10;

/**
 * Pase de temporada (rediseño v2, fase 10): cabecera con nivel y XP, Pase Élite (con polvo), recompensas por nivel
 * (móvil: línea vertical Gratis | Élite; ordenador: carril de 10 niveles con flechas y "Recoger todo") y retos de hoy
 * y de la semana. Debajo: inventario, dorsos y títulos, y cómo se gana XP.
 */
@Component({
  selector: 'app-season-page',
  imports: [RouterLink, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './season.page.html',
  styleUrl: './season.page.scss',
})
export class SeasonPage {
  protected readonly s = inject(SeasonService);
  private readonly collection = inject(CollectionService);
  private readonly extras = inject(SocialExtrasService);
  protected readonly XP = XP;
  protected readonly DAILY_CAP = DAILY_CAP;
  protected readonly ELITE_CHALLENGES = ELITE_CHALLENGES;
  protected readonly MAX_LEVEL = MAX_LEVEL;
  protected readonly seasonNo = SEASONS.findIndex((x) => x.id === SEASON.id) + 1;
  protected readonly days = daysLeft();
  protected readonly WILDCARD_NAME = WILDCARD_NAME;

  protected readonly tab = signal<'premios' | 'retos'>('premios');
  protected readonly msg = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);
  /** Premio del último nivel con elección (carta exclusiva o comodín estelar). */
  protected readonly choosing = signal<Reward | null>(null);
  protected readonly sparkKey = signal<{ id: string; key: number } | null>(null);
  /** Compra del Élite: primer toque pide confirmación (se cancela a los 4 s). */
  protected readonly eliteConfirm = signal(false);
  private eliteTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly free = new Map(REWARDS.filter((r) => r.lane === 'free').map((r) => [r.level, r]));
  private readonly elite = new Map(REWARDS.filter((r) => r.lane === 'elite').map((r) => [r.level, r]));
  protected readonly allLevels: LevelRow[] = Array.from({ length: MAX_LEVEL }, (_, i) => {
    const n = i + 1;
    return { n, big: isBigLevel(n), free: this.free.get(n) ?? null, elite: this.elite.get(n) ?? null };
  });
  /** Móvil: solo los niveles con premio (y el tuyo, para ver dónde estás). */
  protected readonly mobileLevels = computed(() => {
    const lvl = this.s.info().level;
    return this.allLevels.filter((l) => l.free || l.elite || l.n === lvl);
  });

  // ── Carril del ordenador ──
  protected readonly page = signal(0);
  protected readonly pages = Math.ceil(MAX_LEVEL / PAGE);
  protected readonly railLevels = computed(() => this.allLevels.slice(this.page() * PAGE, this.page() * PAGE + PAGE));
  private pagePlaced = false;

  protected readonly pct = computed(() => {
    const i = this.s.info();
    return i.level >= MAX_LEVEL ? 100 : Math.min(100, (i.into / i.need) * 100);
  });
  protected readonly pctInt = computed(() => Math.round(this.pct()));
  protected readonly readyCount = computed(() => this.s.claimable().filter((r) => r.kind !== 'choice').length + (this.s.claimable().some((r) => r.kind === 'choice') ? 1 : 0));

  protected readonly wildcards = computed(() =>
    (['wild_rare', 'wild_ultra', 'wild_special', 'wild_star'] as const)
      .map((k) => ({ kind: k, name: WILDCARD_NAME[k], n: this.s.items()[k] ?? 0 }))
      .filter((w) => w.n > 0),
  );

  // ── Retos ──
  private readonly week = weekKey();
  private readonly weekOpenings = resource({
    params: () => this.collection.packsOpened(),
    loader: () => this.collection.getOpeningsSince(weekStart().getTime()),
  });
  protected readonly today = computed<ChallengeView[]>(() =>
    this.s.todayChallenges().map((c) => ({ ...c, claimable: false, claimed: c.done })),
  );
  protected readonly weekly = computed<ChallengeView[]>(() =>
    weeklyChallenges(this.weekOpenings.hasValue() ? this.weekOpenings.value() : []).map((c) => {
      const claimed = this.extras.claims().has(`${this.week}/${c.id}`);
      return { id: c.id, title: c.title, value: c.value, target: c.target, xp: XP.challenge, done: c.done, claimable: c.done && !claimed, claimed, weekly: c };
    }),
  );
  /** "se renuevan en N h" (medianoche local). */
  protected readonly hoursLeft = (() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    return Math.max(1, Math.ceil((end - now.getTime()) / 3_600_000));
  })();
  protected readonly weekDaysLeft = Math.max(1, Math.ceil((weekStart().getTime() + 7 * 86_400_000 - Date.now()) / 86_400_000));

  constructor() {
    void this.s.load();
    void this.extras.loadClaims().catch(() => undefined);
    // Al cargar, el carril del ordenador abre en la página del primer premio por recoger (o la de tu nivel).
    effect(() => {
      if (!this.s.loaded() || this.pagePlaced) return;
      this.pagePlaced = true;
      untracked(() => {
        const first = this.s.claimable()[0]?.level ?? this.s.info().level;
        this.page.set(Math.min(this.pages - 1, Math.floor((first - 1) / PAGE)));
      });
    });
  }

  protected state(r: Reward): CellState {
    if (this.s.claimed().has(r.id)) return 'claimed';
    if (r.level > this.s.info().level) return 'locked';
    if (r.lane === 'elite' && !this.s.eliteUnlocked()) return 'elite-locked';
    return 'ready';
  }

  protected icon(kind: RewardKind): string {
    if (kind === 'dust') return ICONS['dust'];
    if (kind.startsWith('wild')) return ICONS['wild'];
    if (kind === 'hit_pack' || kind === 'gold_pack') return ICONS['pack'];
    if (kind === 'back') return ICONS['back'];
    if (kind === 'title') return ICONS['title'];
    return ICONS['box'];
  }

  protected stateText(st: CellState): string {
    return st === 'ready' ? 'Recoger' : st === 'claimed' ? 'Recogido' : '';
  }

  protected aria(r: Reward): string {
    const st = this.state(r);
    const lane = r.lane === 'free' ? 'gratis' : 'Élite';
    const tail = st === 'ready' ? ', listo para recoger' : st === 'claimed' ? ', recogido' : st === 'elite-locked' ? ', requiere Pase Élite' : ', bloqueado';
    return `Nivel ${r.level}, ${lane}: ${r.name}${tail}`;
  }

  protected prev(): void {
    this.page.update((p) => Math.max(0, p - 1));
  }
  protected next(): void {
    this.page.update((p) => Math.min(this.pages - 1, p + 1));
  }

  protected async tap(r: Reward | null): Promise<void> {
    if (!r || this.state(r) !== 'ready' || this.busy()) return;
    if (r.kind === 'choice') {
      this.choosing.set(r);
      return;
    }
    await this.doClaim(r);
  }

  protected async doClaim(r: Reward, choice?: 'card' | 'wild_star', quiet = false): Promise<void> {
    this.busy.set(r.id);
    if (!quiet) this.msg.set(null);
    try {
      await this.s.claim(r, choice);
      this.choosing.set(null);
      this.sparkKey.set({ id: r.id, key: Date.now() });
      if (!quiet) this.msg.set(choice === 'wild_star' ? 'Recogido: Comodín estelar' : choice === 'card' ? `Recogida: ${SEASON.card}` : `Recogido: ${r.name}`);
    } catch {
      this.msg.set('No se pudo recoger. Inténtalo otra vez.');
    } finally {
      this.busy.set(null);
    }
  }

  protected async claimAll(): Promise<void> {
    const list = this.s.claimable().filter((r) => r.kind !== 'choice');
    for (const r of list) await this.doClaim(r, undefined, true);
    if (list.length) this.msg.set(`Recogidos ${list.length} ${list.length === 1 ? 'premio' : 'premios'}.`);
    const choice = this.s.claimable().find((r) => r.kind === 'choice');
    if (choice) this.choosing.set(choice);
  }

  protected async buyElite(): Promise<void> {
    if (this.busy()) return;
    if (!this.eliteConfirm()) {
      this.eliteConfirm.set(true);
      clearTimeout(this.eliteTimer);
      this.eliteTimer = setTimeout(() => this.eliteConfirm.set(false), 4000);
      return;
    }
    clearTimeout(this.eliteTimer);
    this.eliteConfirm.set(false);
    this.busy.set('elite');
    this.msg.set(null);
    try {
      await this.s.buyElite();
      this.msg.set('¡Pase Élite activado! Ya puedes recoger los premios de la columna Élite.');
    } catch (err) {
      this.msg.set(err instanceof InsufficientDustError ? 'Te falta polvo para el Pase Élite.' : 'No se pudo comprar. Inténtalo otra vez.');
    } finally {
      this.busy.set(null);
    }
  }

  protected async claimWeekly(c: ChallengeView): Promise<void> {
    if (!c.weekly || !c.claimable || this.busy()) return;
    this.busy.set(`w-${c.id}`);
    try {
      await this.extras.claim(this.week, c.id, CHALLENGE_POINTS);
      this.msg.set(`Reto completado: +${XP.challenge} XP`);
    } catch {
      this.msg.set('No se pudo reclamar el reto. Inténtalo otra vez.');
    } finally {
      this.busy.set(null);
    }
  }

  protected fmt(n: number): string {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
}
