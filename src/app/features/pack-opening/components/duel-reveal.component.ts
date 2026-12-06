import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { XP } from '../../../core/economy/season';
import { pullScore } from '../../../core/pack/pack-opener';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { duelScore } from '../../social/duels';
import { DuelCard, duelPairs, duelWinner } from '../duel-pairs';
import { VinylComponent } from '../../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../../shared/pipes/is-vinyl.pipe';

/** Una pareja nueva cada 750 ms (el diseño). */
const STEP_MS = 750;

/**
 * Duelo cara a cara (rediseño fase 12, `DuelosEscritorio/Movil.dc.html`): tras rasgar tu sobre, si el rival ya abrió el
 * suyo, las parejas salen solas de peor a mejor cada 750 ms con GANAS / PIERDES / EMPATE, el marcador sube y al final
 * una banda con el resultado (la misma cuenta que `submit_duel`: mejor carta ×100 + la suma) y la XP. «Ver resultado»
 * salta al final. El resultado oficial lo guarda el servidor.
 */
@Component({
  selector: 'app-duel-reveal',
  imports: [VinylComponent, IsVinylPipe, RouterLink, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duel-reveal.component.html',
  styleUrl: './duel-reveal.component.scss',
})
export class DuelRevealComponent {
  private readonly feedback = inject(FeedbackService);
  readonly mine = input.required<DuelCard[]>();
  readonly theirs = input.required<DuelCard[]>();
  readonly rival = input.required<string>();
  readonly me = input('Tú');
  readonly expansion = input<string>('');
  readonly finished = output<void>();

  protected readonly pairs = computed(() => duelPairs(this.mine(), this.theirs()));
  /** Parejas ya enseñadas. */
  protected readonly step = signal(0);
  protected readonly done = computed(() => this.step() >= this.pairs().length);
  protected readonly winner = computed(() => duelWinner(this.mine(), this.theirs()));
  protected readonly xp = XP.duelWin;

  /** Marcador que sube con cada pareja (suma de las cartas); al final, la puntuación oficial. */
  protected readonly running = computed(() => {
    if (this.done()) return { mine: duelScore(this.mine()), theirs: duelScore(this.theirs()) };
    const shown = this.pairs().slice(0, this.step());
    const sum = (k: 'mine' | 'theirs') => shown.reduce((s, p) => s + (p[k] ? pullScore(p[k]!) : 0), 0);
    return { mine: sum('mine'), theirs: sum('theirs') };
  });
  /** Lo que suma la mejor carta (×100) a cada lado, para la banda final. */
  protected readonly bonus = computed(() => {
    const best = (cards: readonly DuelCard[]) => (cards.length ? Math.max(...cards.map((c) => pullScore(c))) * 100 : 0);
    return { mine: best(this.mine()), theirs: best(this.theirs()) };
  });
  /** La última pareja es la de las mejores cartas: la que decide. */
  protected readonly lastIndex = computed(() => this.pairs().length - 1);

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      // Sin movimiento: todo de golpe.
      queueMicrotask(() => this.step.set(this.pairs().length));
    } else {
      this.timer = setInterval(() => this.next(), STEP_MS);
      queueMicrotask(() => this.next());
    }
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected next(): void {
    if (this.done()) return this.stop();
    this.step.update((s) => s + 1);
    const p = this.pairs()[this.step() - 1];
    if (p?.mine) this.feedback.reveal(p.mine.tier);
    if (this.done()) this.stop();
  }

  /** «Ver resultado»: todas las parejas de golpe. */
  protected skip(): void {
    this.stop();
    this.step.set(this.pairs().length);
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  protected initial(name: string): string {
    return name.slice(0, 1).toUpperCase();
  }
  protected num(n: number): string {
    return n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
  }
  protected resText(r: 'win' | 'lose' | 'tie'): string {
    return r === 'win' ? 'GANAS' : r === 'lose' ? 'PIERDES' : 'EMPATE';
  }

  /** Teclado: Espacio / Intro salta al resultado; al final, sigue. */
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName)) return;
    // También con la tecla mantenida: si no, cada repetición de Espacio desplaza la pantalla.
    e.preventDefault();
    if (e.repeat) return;
    if (this.done()) this.finished.emit();
    else this.skip();
  }
}
