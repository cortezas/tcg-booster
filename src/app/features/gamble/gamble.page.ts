import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { CollectionService } from '../../core/collection/collection.service';
import { FreeSpinUsedError, InsufficientDustError } from '../../core/collection/collection.repository';
import { GambleService } from '../../core/economy/gamble.service';
import {
  clock,
  easeOutCubic,
  finalRotation,
  GambleMode,
  GambleSpin,
  landingAngle,
  msToMadridMidnight,
  probTable,
  revealKind,
  Segment,
  segmentAt,
  segmentOf,
  spinEase,
  SPIN_COST,
  thousands,
  tierRank,
  WheelId,
  WHEELS,
} from '../../core/economy/gamble';
import { ToastService } from '../../shared/services/toast.service';
import { FeedbackService } from '../../shared/services/feedback.service';
import { drawWheel, TIER_HEX } from './gamble-wheel';

type Reveal = 'low' | 'good' | 'jackpot' | 'sum';

const TIER_ES: Record<string, string> = {
  common: 'Común',
  uncommon: 'Poco común',
  rare: 'Rara',
  holo: 'Holo',
  ultra: 'Ultra',
  illustration: 'Ilustración',
  special: 'Especial',
  hyper: 'Hiper',
};

/**
 * Ruleta «Gambling» (09-12-2026; diseño en el lienzo de Claude Design). El resultado llega del servidor y aquí solo se
 * anima la rueda hasta esa casilla: requestAnimationFrame + transform fuera de Angular (sin señales por fotograma).
 */
@Component({
  selector: 'app-gamble-page',
  imports: [RouterLink],
  templateUrl: './gamble.page.html',
  styleUrl: './gamble.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEsc()' },
})
export class GamblePage {
  protected readonly g = inject(GambleService);
  private readonly collection = inject(CollectionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly fx = inject(FeedbackService);

  private readonly wheelEl = viewChild<ElementRef<HTMLElement>>('wheel');
  private readonly wboxEl = viewChild<ElementRef<HTMLElement>>('wbox');
  private readonly ptrEl = viewChild<ElementRef<SVGElement>>('ptr');

  protected readonly fmt = thousands;
  protected readonly tierEs = TIER_ES;
  protected readonly tierHex = TIER_HEX;
  protected readonly cost = SPIN_COST;
  private readonly rm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  protected readonly reduced = this.rm;

  protected readonly mode = signal<GambleMode>('gratis');
  protected readonly x5 = signal(false);
  protected readonly spinning = signal(false);
  protected readonly reveal = signal<Reveal | null>(null);
  protected readonly spins = signal<readonly GambleSpin[]>([]);
  /** Rueda que está girando (no cambia aunque cambies de modo a mitad). */
  private readonly spinWheel = signal<WheelId | null>(null);
  protected readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  protected readonly probs = signal<WheelId | null>(null);
  protected readonly now = signal(Date.now());
  protected readonly announce = signal('');
  protected readonly jpCount = signal(0);
  protected readonly histOpen = signal(typeof matchMedia !== 'undefined' && matchMedia('(min-width: 1024px)').matches);
  private rot = 0;
  /** Enseña lo que queda de la tirada en curso (si sales a mitad, al salir). */
  private settle: (() => void) | null = null;
  /** Tiradas que aún no han terminado de girar: fuera del historial para no destripar el premio. */
  private readonly hidden = signal<ReadonlySet<string>>(new Set());

  constructor() {
    void this.g.ensureLoaded().then(
      () => {
        if (!this.g.freeReady()) this.mode.set('polvo');
      },
      () => undefined,
    );
    const tick = setInterval(() => this.now.set(Date.now()), 1000);
    const on = () => this.online.set(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    inject(DestroyRef).onDestroy(() => {
      this.settle?.();
      clearInterval(tick);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    });
  }

  // ── Estado ──
  protected readonly wheelId = computed<WheelId>(() => {
    const sw = this.spinWheel();
    if (sw) return sw;
    if (this.mode() === 'premium') return 'premium';
    if (this.mode() === 'gratis' && this.g.freePremium()) return 'premium';
    return 'normal';
  });
  protected readonly prem = computed(() => this.wheelId() === 'premium');
  protected readonly drawing = computed(() => drawWheel(WHEELS[this.wheelId()], { gold: 'gw-gold', rainbow: 'gw-rain' }));
  protected readonly countdown = computed(() => {
    this.now();
    return clock(msToMadridMidnight());
  });
  protected readonly qty = computed<1 | 5>(() => (this.mode() !== 'gratis' && this.x5() ? 5 : 1));
  protected readonly price = computed(() => (this.mode() === 'gratis' ? 0 : SPIN_COST[this.mode() as 'polvo' | 'premium'] * this.qty()));
  protected readonly dust = computed(() => this.collection.wallet().dust);
  protected readonly falta = computed(() => Math.max(0, this.price() - this.dust()));
  protected readonly canN = computed(() => (this.mode() === 'gratis' ? 0 : Math.floor(this.dust() / SPIN_COST[this.mode() as 'polvo' | 'premium'])));
  protected readonly freeSpent = computed(() => this.mode() === 'gratis' && this.g.loaded() && !this.g.freeReady());

  /** Lo que enseña la línea de estado (y el botón central). */
  protected readonly status = computed(() => {
    if (!this.online()) return 'off';
    if (this.spinning()) return 'spin';
    if (this.reveal()) return 'won';
    if (this.freeSpent()) return 'count';
    if (this.falta() > 0) return 'falta';
    if (this.mode() === 'gratis') return this.prem() ? 'prem' : 'ready';
    if (this.mode() === 'premium') return 'prem';
    return 'polvo';
  });
  protected readonly hubDisabled = computed(() => {
    const st = this.status();
    return st === 'off' || st === 'spin' || st === 'count' || this.freeSpent() || this.falta() > 0 || !this.g.loaded();
  });
  protected readonly hubSub = computed(() => {
    if (this.mode() === 'gratis') return this.prem() ? 'Gratis premium' : 'Gratis';
    return `✦ ${thousands(this.price())}`;
  });
  protected readonly hubAria = computed(() => {
    if (this.status() === 'count') return `Siguiente tirada gratis en ${this.countdown()}`;
    if (this.status() === 'falta') return `Girar: te faltan ${thousands(this.falta())} de polvo`;
    return `Girar la ruleta (${this.hubSub()}${this.qty() === 5 ? ', 5 tiradas' : ''})`;
  });

  protected readonly modes = computed(() => [
    { id: 'gratis' as const, t: 'Gratis diaria', sub: this.g.freeReady() ? 'Lista' : this.countdown(), rdy: this.g.freeReady() },
    { id: 'polvo' as const, t: 'Tirada', sub: `✦ ${thousands(SPIN_COST.polvo)}`, rdy: false },
    { id: 'premium' as const, t: 'Premium', sub: `✦ ${thousands(SPIN_COST.premium)}`, rdy: false },
  ]);

  // ── Premio que se enseña ──
  protected readonly last = computed(() => {
    const list = this.spins();
    if (!list.length) return null;
    // En ×5 se destaca el mejor.
    const best = [...list].sort((a, b) => this.score(segmentOf(b)) - this.score(segmentOf(a)))[0];
    return this.prize(list.length === 1 ? list[0] : best);
  });
  protected readonly summary = computed(() => {
    const list = this.spins();
    if (list.length < 2) return null;
    const best = this.last();
    let dust = 0;
    let packs = 0;
    for (const sp of list) {
      const r = segmentOf(sp).reward;
      dust += r.dust ?? 0;
      packs += (r.pack ? 1 : 0) + (r.bonus ?? 0);
    }
    const chips = [dust ? `✦ ${thousands(dust)}` : '', packs ? `${packs} ${packs === 1 ? 'sobre' : 'sobres'}` : ''].filter(Boolean);
    return {
      cost: thousands(SPIN_COST[list[0].wheel === 'premium' ? 'premium' : 'polvo'] * list.length),
      rows: list.map((sp, i) => ({ n: i + 1, ...this.prize(sp), best: best?.id === sp.id })),
      chips,
    };
  });
  protected readonly tray = computed(() => {
    const done = this.spins();
    return Array.from({ length: 5 }, (_, i) => (done[i] ? TIER_HEX[segmentOf(done[i]).tier] : ''));
  });

  private score(s: Segment): number {
    return (s.jackpot ? 100 : 0) + tierRank(s.tier) * 10 - s.prob / 100;
  }

  private prize(sp: GambleSpin) {
    const s = segmentOf(sp);
    const r = s.reward;
    const table = probTable(WHEELS[sp.wheel]);
    const one = table.find((x) => x.name === s.name)?.one ?? Math.round(100 / s.prob);
    const kind: 'dust' | 'pack' | 'packs' | 'card' = r.wild ? 'card' : r.pack ? 'pack' : r.bonus ? 'packs' : 'dust';
    const packName = r.pack === 'legend' ? 'LEYENDA' : r.pack === 'gold' ? 'DORADO' : r.pack === 'mega' ? 'MEGA' : 'HIT';
    const sub = s.jackpot
      ? r.wild
        ? 'Un comodín para la carta estelar que elijas y 50.000 de polvo.'
        : 'Ábrelo en la expansión que quieras. Y 50.000 de polvo al monedero.'
      : kind === 'dust'
        ? 'Ya está en tu monedero.'
        : kind === 'pack'
          ? 'Lo tienes en «Tus sobres»: ábrelo en la expansión que quieras.'
          : kind === 'packs'
            ? `Hoy puedes abrir ${r.bonus} sobres más del límite.`
            : 'Elige la carta que te falte en el pase de temporada.';
    const cta = kind === 'card' ? 'Elegir carta' : kind === 'pack' ? 'Abrir sobre' : kind === 'packs' ? 'Abrir sobres' : '';
    const route = kind === 'card' ? '/temporada' : kind === 'pack' ? '/tienda' : '/';
    return {
      id: sp.id,
      seg: s,
      name: s.name,
      tier: s.tier,
      raTxt: s.jackpot ? 'Jackpot' : TIER_ES[s.tier],
      one,
      kind,
      dust: r.dust ?? 0,
      bonus: r.bonus ?? 0,
      pack: r.pack ?? null,
      packName,
      sub,
      cta,
      route,
      wheel: sp.wheel,
    };
  }

  /** Chispas que flotan en la bóveda. */
  protected readonly motes = Array.from({ length: 16 }, () => ({
    l: (Math.random() * 96 + 2).toFixed(1) + '%',
    d: (7 + Math.random() * 7).toFixed(1) + 's',
    dl: (-Math.random() * 12).toFixed(1) + 's',
    s: [9, 11, 13, 16][Math.floor(Math.random() * 4)] + 'px',
  }));

  /** Confeti del jackpot (fijo por sesión). */
  protected readonly confetti = Array.from({ length: 38 }, () => ({
    left: (Math.random() * 96 + 2).toFixed(1) + '%',
    s: [12, 14, 16, 18, 22, 26][Math.floor(Math.random() * 6)] + 'px',
    c: ['#f4f1ea', '#e9b949', '#f7d774', '#f2c14e', '#fff1c2'][Math.floor(Math.random() * 5)],
    d: (2.7 + Math.random() * 1.7).toFixed(2) + 's',
    dl: (0.3 + Math.random() * 1.8).toFixed(2) + 's',
    dx: Math.round(Math.random() * 160 - 80) + 'px',
  }));

  protected readonly probRows = computed(() => {
    const w = this.probs();
    return w ? probTable(WHEELS[w]) : [];
  });

  // ── Acciones ──
  protected pickMode(m: GambleMode): void {
    if (this.spinning()) return;
    this.mode.set(m);
    if (m === 'gratis') this.x5.set(false);
  }
  protected toggleX5(on: boolean): void {
    this.x5.set(on && this.mode() !== 'gratis');
  }

  protected async spin(): Promise<void> {
    if (this.hubDisabled() || this.spinning()) return;
    this.closeOverlays();
    // El sonido arranca dentro del toque (antes del await): si no, el navegador no deja crear el audio.
    this.fx.wheelStart(this.prem());
    this.fx.buzz(12);
    const mode = this.mode();
    const qty = this.qty();
    this.spinning.set(true);
    this.spins.set([]);
    this.announce.set(qty === 5 ? 'Girando 5 veces…' : 'Girando…');
    let result: GambleSpin[];
    let show: (sp: GambleSpin) => void;
    try {
      const res = await this.g.spin(mode, qty);
      result = res.spins;
      show = res.reveal;
      this.settle = res.settle;
    } catch (err) {
      this.spinning.set(false);
      if (err instanceof InsufficientDustError) this.toast.show('No tienes polvo suficiente.', 'dust');
      else if (err instanceof FreeSpinUsedError) {
        this.toast.show('Ya has usado la tirada gratis de hoy.', 'star');
        void this.g.load().catch(() => undefined);
      } else this.toast.show(navigator.onLine ? 'No se pudo girar. Inténtalo otra vez.' : 'Sin conexión: la ruleta no puede girar.', 'star');
      return;
    }
    this.hidden.set(new Set(result.map((r) => r.id)));
    this.spinWheel.set(result[0].wheel);
    const wheel = WHEELS[result[0].wheel];
    const multi = result.length > 1;
    for (let i = 0; i < result.length; i++) {
      const sp = result[i];
      const target = landingAngle(wheel, sp.seg, Math.random());
      if (this.rm) await this.animate(target, 1, 450, wheel);
      else if (multi) await this.animate(target, 3, 2400, wheel);
      else await this.animate(target, 6, 6600, wheel);
      this.spins.update((list) => [...list, sp]);
      // El polvo de esta tirada sube ahora, con la rueda ya parada.
      show(sp);
      if (multi) {
        const sg = segmentOf(sp);
        this.fx.wheelWin(sg.tier, false, !!sg.reward.dust && !sg.jackpot);
      }
      if (multi && i < result.length - 1) await new Promise((r) => setTimeout(r, 380));
    }
    this.settle?.();
    this.settle = null;
    this.spinning.set(false);
    this.spinWheel.set(null);
    this.hidden.set(new Set());
    if (mode === 'gratis') this.mode.set('polvo');
    const p = this.last()!;
    this.announce.set(`Has ganado: ${multi ? this.summary()!.rows.map((r) => r.name).join(', ') : p.name}`);
    if (multi) {
      this.reveal.set('sum');
      this.focusSoon(300);
      return;
    }
    const kind = revealKind(p.seg);
    const jp = WHEELS[p.wheel].findIndex((x) => x.jackpot);
    const n = WHEELS[p.wheel].length;
    const seg = result[0].seg;
    if (kind !== 'jackpot' && (seg === (jp + 1) % n || seg === (jp - 1 + n) % n)) this.fx.nearMiss();
    this.fx.wheelWin(p.tier, kind === 'jackpot', p.dust > 0);
    if (kind === 'jackpot') {
      this.reveal.set('jackpot');
      this.countUp(p.dust);
      this.focusSoon(this.rm ? 250 : 1800);
    } else if (kind === 'good') {
      this.reveal.set('good');
      this.focusSoon(this.rm ? 250 : 1050);
    } else {
      this.reveal.set('low');
      this.focusSoon(this.rm ? 250 : 600);
    }
  }

  protected again(): void {
    this.closeOverlays();
    void this.spin();
  }
  protected go(route: string): void {
    this.closeOverlays();
    void this.router.navigateByUrl(route);
  }
  protected closeOverlays(): void {
    this.reveal.set(null);
  }
  protected onEsc(): void {
    if (this.probs()) this.probs.set(null);
    else if (this.reveal() && !this.spinning()) this.reveal.set(null);
  }
  protected retry(): void {
    this.online.set(navigator.onLine);
    void this.g.load().catch(() => undefined);
  }
  protected openProbs(): void {
    this.probs.set(this.wheelId());
    this.focusSoon(80);
  }

  private focusSoon(ms: number): void {
    setTimeout(() => (this.host.nativeElement.querySelector('[data-focus]') as HTMLElement | null)?.focus(), ms);
  }

  /** Contador del jackpot: de 0 al premio en 1,8 s, empezando a los 0,65 s (directo con reducir movimiento). */
  private countUp(to: number): void {
    if (this.rm || !to) {
      this.jpCount.set(to);
      return;
    }
    this.jpCount.set(0);
    const start = performance.now() + 650;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1800));
      this.jpCount.set(Math.round(to * easeOutCubic(t)));
      if (t < 1 && this.reveal() === 'jackpot') requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** Gira la rueda hasta `target` (grados bajo el puntero) con la curva del diseño. */
  private animate(target: number, turns: number, ms: number, wheel: readonly Segment[]): Promise<void> {
    const el = this.wheelEl()?.nativeElement;
    const box = this.wboxEl()?.nativeElement;
    const ptr = this.ptrEl()?.nativeElement;
    const from = this.rot;
    const to = finalRotation(from, target, turns);
    this.rot = to;
    if (!el) return Promise.resolve();
    return new Promise((resolve) => {
      this.zone.runOutsideAngular(() => {
        const t0 = performance.now();
        let prev = from;
        let lastSeg = segmentAt(wheel, from);
        const frame = (now: number) => {
          const t = Math.min(1, (now - t0) / ms);
          const a = from + (to - from) * (this.rm ? easeOutCubic(t) : spinEase(t));
          el.style.transform = `rotate(${a}deg)`;
          const v = a - prev;
          prev = a;
          if (!this.rm) box?.classList.toggle('fast', v > 7);
          const seg = segmentAt(wheel, a);
          if (seg !== lastSeg) {
            lastSeg = seg;
            this.fx.wheelTick(v / 22);
            if (!this.rm && v < 9 && ptr) {
              ptr.animate([{ transform: 'rotate(-16deg)' }, { transform: 'rotate(0deg)' }], { duration: 120, easing: 'ease-out' });
              this.fx.buzz(6);
            }
          }
          if (t < 1) requestAnimationFrame(frame);
          else {
            box?.classList.remove('fast');
            resolve();
          }
        };
        requestAnimationFrame(frame);
      });
    });
  }

  // ── Historial y amigos ──
  protected readonly history = computed(() =>
    this.g.recent().filter((sp) => !this.hidden().has(sp.id)).map((sp) => {
      const s = segmentOf(sp);
      const d = new Date(sp.at);
      const today = new Date().toDateString() === d.toDateString();
      return {
        id: sp.id,
        tag: sp.mode === 'gratis' ? 'Gratis' : sp.mode === 'premium' ? 'Premium' : `✦ ${thousands(SPIN_COST.polvo)}`,
        tagCls: sp.mode === 'premium' ? 'g' : sp.mode === 'gratis' ? 'f' : '',
        name: s.name,
        tier: s.tier,
        when: today
          ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
          : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      };
    }),
  );
  protected readonly friends = computed(() =>
    this.g.feed().map((f, i) => {
      const s = segmentOf(f);
      return { key: `${f.username}-${f.at}-${i}`, who: f.username, ini: f.username.slice(0, 2).toUpperCase(), prize: s.name, tier: s.tier, gordo: !!s.jackpot, when: ago(f.at, this.now()) };
    }),
  );
}

function ago(at: number, now: number): string {
  const m = Math.max(1, Math.round((now - at) / 60000));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
}

