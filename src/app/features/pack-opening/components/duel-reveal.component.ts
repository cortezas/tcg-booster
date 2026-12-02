import { ChangeDetectionStrategy, Component, computed, HostListener, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { euros } from '../../../core/data/card-info.service';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { DuelCard, duelPairs, duelWinner } from '../duel-pairs';

/**
 * Duelo cara a cara (fase 8, `AperturaDuelo.dc.html`): pantalla partida, el rival arriba y tú abajo. Las cartas salen
 * por parejas (de peor a mejor) con "GANAS / PIERDES / EMPATE" en medio y la ganadora latiendo; marcador de parejas y
 * valor acumulado. Al final gana la mejor carta (como siempre; el resultado oficial lo da el servidor).
 */
@Component({
  selector: 'app-duel-reveal',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="side side--them" aria-label="Sobre de {{ rival() }}">
      <header class="who">
        <span class="avatar" aria-hidden="true">{{ initial(rival()) }}</span>
        <strong>{{ rival() }}</strong>
        <span class="num value">{{ eur(value().theirs) }}</span>
        <span class="num score" [attr.aria-label]="'Parejas ganadas por ' + rival() + ': ' + score().theirs">{{ score().theirs }}</span>
      </header>
      <div class="slot">
        @if (current(); as p) {
          @if (p.theirs; as c) {
            @for (k of [step()]; track k) {
              <span class="card" [attr.data-tier]="c.tier" [class.is-win]="p.result === 'lose'">
                <img [src]="c.imageSmall" alt="" />
              </span>
            }
          }
        } @else {
          <span class="card card--back" aria-hidden="true"></span>
        }
      </div>
    </section>

    <div class="mid" aria-live="polite">
      @if (done()) {
        <span class="verdict" [attr.data-result]="winner()">
          @switch (winner()) {
            @case ('win') { GANAS: MEJOR CARTA }
            @case ('lose') { GANA {{ rival().toUpperCase() }} }
            @default { EMPATE }
          }
        </span>
      } @else if (current(); as p) {
        <span class="verdict" [attr.data-result]="p.result">
          @switch (p.result) {
            @case ('win') { GANAS }
            @case ('lose') { PIERDES }
            @default { EMPATE }
          }
        </span>
      }
      <span class="num pairs">{{ step() }} / {{ pairs().length }}</span>
    </div>

    <section class="side side--you" aria-label="Tu sobre">
      <div class="slot">
        @if (current(); as p) {
          @if (p.mine; as c) {
            @for (k of [step()]; track k) {
              <span class="card" [attr.data-tier]="c.tier" [class.is-win]="p.result === 'win'">
                <img [src]="c.imageSmall" alt="" />
              </span>
            }
          }
        } @else {
          <span class="card card--back" aria-hidden="true"></span>
        }
      </div>
      <header class="who">
        <span class="avatar avatar--me" aria-hidden="true">{{ initial(me()) }}</span>
        <strong>Tú</strong>
        <span class="num value">{{ eur(value().mine) }}</span>
        <span class="num score" [attr.aria-label]="'Parejas ganadas por ti: ' + score().mine">{{ score().mine }}</span>
      </header>
    </section>

    <div class="actions">
      @if (!done()) {
        <button type="button" class="btn btn--primary" (click)="next()">{{ step() === 0 ? 'Abrir los dos sobres' : 'Siguiente pareja' }}</button>
      } @else {
        <a class="btn btn--primary" [routerLink]="['/social', rival()]" [queryParams]="{ retar: 1 }">Revancha</a>
        <a class="btn btn--ghost" routerLink="/social" [queryParams]="{ tab: 'duelos' }">Ver duelos</a>
        <button type="button" class="btn btn--ghost" (click)="finished.emit()">Ver mi sobre</button>
      }
    </div>
    <p class="note muted">Gana la mejor carta. El marcador de parejas es solo para disfrutarlo.</p>
  `,
  styleUrl: './duel-reveal.component.scss',
})
export class DuelRevealComponent {
  private readonly feedback = inject(FeedbackService);
  readonly mine = input.required<DuelCard[]>();
  readonly theirs = input.required<DuelCard[]>();
  readonly rival = input.required<string>();
  readonly me = input('Tú');
  readonly finished = output<void>();

  protected readonly pairs = computed(() => duelPairs(this.mine(), this.theirs()));
  /** Parejas ya enseñadas (0 = ninguna). */
  protected readonly step = signal(0);
  protected readonly current = computed(() => this.pairs()[this.step() - 1] ?? null);
  protected readonly done = computed(() => this.step() >= this.pairs().length);
  protected readonly winner = computed(() => duelWinner(this.mine(), this.theirs()));

  protected readonly score = computed(() => {
    const shown = this.pairs().slice(0, this.step());
    return { mine: shown.filter((p) => p.result === 'win').length, theirs: shown.filter((p) => p.result === 'lose').length };
  });
  protected readonly value = computed(() => {
    const shown = this.pairs().slice(0, this.step());
    const sum = (k: 'mine' | 'theirs') => shown.reduce((s, p) => s + (p[k]?.price ?? 0), 0);
    return { mine: sum('mine'), theirs: sum('theirs') };
  });

  protected next(): void {
    if (this.done()) return;
    this.step.update((s) => s + 1);
    const p = this.current();
    if (p?.mine) this.feedback.reveal(p.mine.tier);
  }

  protected eur(n: number): string {
    return euros(n);
  }
  protected initial(name: string): string {
    return name.slice(0, 1).toUpperCase();
  }

  /** Teclado: Espacio / Intro, siguiente pareja. */
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName)) return;
    // También con la tecla mantenida: si no, cada repetición de Espacio desplaza la pantalla.
    e.preventDefault();
    if (!e.repeat) this.next();
  }
}
