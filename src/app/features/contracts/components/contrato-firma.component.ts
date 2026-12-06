import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';

import { Card, RarityTier } from '../../../core/models';
import { SelloContratoComponent, SelloHueco, SelloPorcion, SelloVista } from '../../../shared/components/contracts/sello-contrato.component';
import { ArmaTileComponent } from '../../../shared/components/cs2/arma-tile.component';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { NUDGE_EASE, planSpin, SPIN_EASE, SPIN_TIMES } from '../contract-spin';

/** Lo que la página le pasa a la firma: el contrato tal cual está y lo que ha salido. */
export interface FirmaDatos {
  need: number;
  huecos: readonly (SelloHueco | null)[];
  inColor: string;
  outColor: string;
  porciones: readonly SelloPorcion[];
  /** Porción del anillo que gana (la de `card`). */
  winner: number;
  card: Card;
  tier: RarityTier;
  arma: boolean;
  /** «Restringido», «★ Excepcional», «Poco común»… */
  tierName: string;
  tierColor: string;
  /** Encubierto o ★ (cartas: ultra o mejor): temblor y vibración al sellar. */
  big: boolean;
  /** ★: rayos dorados en el resultado. */
  gold: boolean;
  expName: string;
  float: number | null;
  wearText: string | null;
  st: boolean;
}

type Fase = 'firma' | 'entrega' | 'espera' | 'sorteo' | 'sello' | 'resultado';

/**
 * Firmar un contrato (diseño `docs/diseno-contratos` → «Firma»): se dibuja la firma, lo metido se va al centro, el
 * anillo «Puede salir» gira y se para en lo que ha salido, cae el sello «Firmado» y sube el resultado. Como la ruleta
 * de las cajas, va aparte de la página. Quién gana ya viene decidido (`contract.ts`); el anillo solo gira cuando
 * `save` ha terminado bien. Si falla, emite `failed` y no se ve nada que no haya pasado. «Saltar» (o tocar) va al
 * resultado; con «reducir movimiento», directo.
 */
@Component({
  selector: 'app-contrato-firma',
  imports: [SelloContratoComponent, ArmaTileComponent, HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Firmando el contrato',
    '[style.--out]': 'd().tierColor',
    '(click)': 'skip()',
    '(document:keydown.escape)': 'skip()',
  },
  template: `
    @if (fase() !== 'resultado') {
      <div class="stage" [class.is-shake]="shake()">
        <p class="status" aria-live="polite">{{ status() }}</p>
        <app-sello-contrato [v]="vista()" />
        <div class="firma" aria-hidden="true">
          <svg viewBox="0 0 260 60" preserveAspectRatio="none">
            <path d="M6 44c18-30 30-34 34-20s-8 22 2 10 22-30 28-16-6 22 6 12 18-20 30-18 4 16 16 10 26-16 40-14 10 10 22 8 26-8 46-10" />
          </svg>
          <span>Firma</span>
        </div>
      </div>
      <button type="button" class="btn btn--ghost skip" (click)="$event.stopPropagation(); skip()">Saltar</button>
    } @else {
      <div class="win" [class.is-gold]="d().gold" (click)="$event.stopPropagation()">
        @if (d().gold) { <div class="rays" aria-hidden="true"></div> }
        <div class="win__card" [class.is-arma]="d().arma">
          @if (d().arma) {
            <app-arma-tile [card]="d().card" [float]="d().float" [stattrak]="d().st" />
          } @else {
            <app-holo-card [card]="d().card" [tier]="d().tier" [interactive]="false" [gyro]="false" />
          }
        </div>
        <p class="win__tier">{{ d().tierName }}</p>
        <h2 class="win__name">{{ d().card.name }}</h2>
        <p class="win__meta">
          {{ d().expName }}
          @if (d().wearText) { · {{ d().wearText }} }
          @if (d().st) { · <span class="st">StatTrak™</span> }
        </p>
        <div class="win__actions">
          <button type="button" class="btn btn--primary" (click)="inspect.emit()">Inspeccionar</button>
          <button type="button" class="btn btn--ghost" (click)="again.emit()">Otro contrato</button>
          <button type="button" class="btn btn--ghost" (click)="inventory.emit()">Ver en el inventario</button>
        </div>
      </div>
    }
  `,
  styleUrl: './contrato-firma.component.scss',
})
export class ContratoFirmaComponent implements OnInit {
  private readonly feedback = inject(FeedbackService);

  readonly d = input.required<FirmaDatos>();
  /** El guardado (`tradeUp`), que empieza a la vez que la firma. */
  readonly save = input.required<Promise<unknown>>();
  /** Diámetro del sello firmando (móvil 320, ordenador 520). */
  readonly size = input(320);

  readonly failed = output<unknown>();
  readonly inspect = output<void>();
  readonly again = output<void>();
  readonly inventory = output<void>();

  protected readonly fase = signal<Fase>('firma');
  private readonly rot = signal(0);
  private readonly rotTrans = signal('none');
  private readonly tick = signal(0);
  private readonly count = signal(0);
  private readonly flood = signal(false);
  protected readonly shake = signal(false);
  private saved = false;
  private skipping = false;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  protected readonly vista = computed<SelloVista>(() => {
    const d = this.d();
    const f = this.fase();
    const flood = this.flood();
    return {
      size: this.size(),
      need: d.need,
      huecos: d.huecos,
      inColor: d.inColor,
      outColor: d.outColor,
      porciones: d.porciones,
      centro: flood ? 'tier' : f === 'sorteo' || f === 'espera' ? 'q' : 'count',
      sub: 'por entregar',
      count: f === 'firma' ? d.need : this.count(),
      interactive: false,
      rot: this.rot(),
      rotTrans: this.rotTrans(),
      absorb: f !== 'firma',
      tick: this.tick(),
      tierName: d.tierName,
      tierColor: d.tierColor,
      stamp: f === 'sello',
      stampColor: d.tierColor,
      glow: flood ? `color-mix(in srgb, ${d.tierColor} 35%, transparent)` : 'rgba(244,241,234,.05)',
      date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '·'),
    };
  });

  protected readonly status = computed(() => {
    switch (this.fase()) {
      case 'firma':
        return 'Firmando el contrato…';
      case 'entrega':
        return `Entregando ${this.d().need} ${this.d().arma ? 'armas' : 'cartas'}…`;
      case 'espera':
        return 'Guardando…';
      case 'sorteo':
        return this.flood() ? `Sale ${this.d().tierName}` : 'Sorteando…';
      default:
        return `Sale ${this.d().tierName}: ${this.d().card.name}`;
    }
  });

  ngOnInit(): void {
    void this.run();
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(fn, Math.max(0, ms)));
  }
  private clear(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }
  private reduced(): boolean {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  private async run(): Promise<void> {
    const d = this.d();
    const plan = planSpin(d.need, d.porciones.map((p) => p.p), d.winner, Math.random);
    const t0 = performance.now();
    this.count.set(d.need);
    if (!this.reduced()) {
      this.after(SPIN_TIMES.sign, () => this.fase.set('entrega'));
      plan.slotTicks.forEach((t) =>
        this.after(t, () => {
          this.tick.update((n) => n + 1);
          this.count.update((n) => Math.max(0, n - 1));
          this.feedback.tick();
        }),
      );
    }
    try {
      await this.save();
    } catch (err) {
      this.clear();
      this.failed.emit(err);
      return;
    }
    this.saved = true;
    if (this.skipping || this.reduced()) {
      this.toResult();
      return;
    }
    // El sorteo empieza cuando toca o, si el guardado ha tardado más, en cuanto termina.
    const late = performance.now() - t0 - plan.spinAt;
    if (late > 0) this.fase.set('espera');
    const base = Math.max(0, -late) - plan.spinAt;
    this.after(base + plan.spinAt, () => {
      this.fase.set('sorteo');
      this.rot.set(plan.rot1);
      this.rotTrans.set(`transform ${SPIN_TIMES.spin}ms ${SPIN_EASE}`);
    });
    plan.spinTicks.forEach((t) => this.after(base + plan.spinAt + t, () => (this.tick.update((n) => n + 1), this.feedback.tick())));
    if (plan.rot2 !== null) {
      const rot2 = plan.rot2;
      this.after(base + plan.spinAt + SPIN_TIMES.spin + SPIN_TIMES.nudgeWait, () => {
        this.rot.set(rot2);
        this.rotTrans.set(`transform ${SPIN_TIMES.nudge}ms ${NUDGE_EASE}`);
      });
    }
    this.after(base + plan.floodAt, () => this.flood.set(true));
    this.after(base + plan.stampAt, () => {
      this.fase.set('sello');
      this.feedback.reveal(d.tier);
      if (d.big) {
        this.shake.set(true);
        try {
          navigator.vibrate?.([60, 40, 100]);
        } catch {
          /* sin vibración */
        }
      }
    });
    this.after(base + plan.resultAt, () => this.toResult());
  }

  private toResult(): void {
    this.clear();
    this.flood.set(true);
    if (this.fase() !== 'resultado' && this.fase() !== 'sello') this.feedback.reveal(this.d().tier);
    this.fase.set('resultado');
  }

  /** Saltar: al resultado (si aún se está guardando, en cuanto termine). */
  protected skip(): void {
    if (this.fase() === 'resultado') return;
    this.skipping = true;
    if (this.saved) this.toResult();
  }
}
