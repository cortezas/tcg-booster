import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, resource, signal } from '@angular/core';
import { Router } from '@angular/router';

import { CatalogService } from '../../core/data/catalog.service';
import { GameId } from '../../core/models';
import { extrasErrorMessage, SocialExtrasService } from '../../core/social/extras.service';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { ToastService } from '../../shared/services/toast.service';
import { SOCIAL_GAMES, storedSocialGame } from './social-game';

export interface DuelFriend {
  id: string;
  username: string;
}

/**
 * Hoja «Retar a un amigo» (fase 12; sacada de Duelos en la 13.3 para usarla también en el perfil del amigo).
 * `open(friend)` la abre; con `fixed` el amigo viene dado (perfil) y no se elige. `sample` = sin servidor (/piezas).
 */
@Component({
  selector: 'app-duel-sheet',
  imports: [DropdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './duel-sheet.component.scss',
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    @if (sheet()) {
      <div class="sheet-backdrop" aria-hidden="true" (click)="close()"></div>
      <section class="rsheet" role="dialog" aria-modal="true" aria-labelledby="retar-h">
        <header class="rsheet__head">
          @if (fixed() && friend(); as f) {
            <div class="rsheet__who">
              <span class="avatar avatar--lg" aria-hidden="true">{{ initial(f.username) }}</span>
              <div>
                <h2 id="retar-h" class="display">Retar a {{ f.username }}</h2>
                <p class="dim small">Un sobre gratis para cada uno, de la misma expansión. Gana la mejor carta.</p>
              </div>
            </div>
          } @else {
            <div>
              <h2 id="retar-h" class="display">Retar a un amigo</h2>
              <p class="dim small">Un sobre gratis para cada uno, de la misma expansión. Gana la mejor carta.</p>
            </div>
          }
          <button type="button" class="icon-btn" aria-label="Cerrar" (click)="close()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        @if (!fixed()) {
          <span class="eyebrow">Amigo</span>
          @if (friends().length) {
            <div class="friends" role="radiogroup" aria-label="Amigo">
              @for (f of friends(); track f.id) {
                <button type="button" class="opt" role="radio" [attr.aria-checked]="friend()?.id === f.id" [class.on]="friend()?.id === f.id" (click)="friend.set(f)">
                  <span class="avatar avatar--lg" aria-hidden="true">{{ initial(f.username) }}</span>
                  <b>{{ f.username }}</b>
                </button>
              }
            </div>
          } @else {
            <p class="faint small">Aún no hay más jugadores.</p>
          }
        }
        <span class="eyebrow">Expansión</span>
        <div class="pickers">
          <app-dropdown label="Juego" [options]="gameOptions" [value]="game()" (changed)="setGame($event)" />
          <app-dropdown label="Expansión" [options]="expOptions()" [value]="expChosen()?.value ?? null" (changed)="expansion.set($event)" />
        </div>
        @if (msg(); as e) { <p class="msg-err" role="alert">{{ e }}</p> }
        <button type="button" class="btn btn--primary rsheet__go" [disabled]="!friend() || !expChosen() || creating()" (click)="challenge()">
          @if (creating()) { Creando el duelo… } @else { Retar a {{ friend()?.username ?? '…' }}@if (expChosen(); as e) { en {{ e.label }} } }
        </button>
      </section>
    }
  `,
})
export class DuelSheetComponent {
  private readonly extras = inject(SocialExtrasService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Amigos a los que se puede retar (si no es `fixed`). */
  readonly friends = input<readonly DuelFriend[]>([]);
  /** El amigo viene dado (perfil): no se elige. */
  readonly fixed = input(false);
  /** Sin servidor: solo un aviso. */
  readonly sample = input(false);

  protected readonly sheet = signal(false);
  protected readonly friend = signal<DuelFriend | null>(null);
  protected readonly game = signal<GameId>(storedSocialGame());
  protected readonly expansion = signal<string | null>(null);
  protected readonly creating = signal(false);
  protected readonly msg = signal<string | null>(null);
  protected readonly gameOptions: DropdownOption[] = SOCIAL_GAMES.map((g) => ({ value: g.id, label: g.name }));
  private readonly expansions = resource({
    params: () => (this.sheet() ? this.game() : undefined),
    loader: ({ params }) => this.catalog.expansions(params),
  });
  /** De la más nueva a la más vieja. */
  protected readonly expOptions = computed((): DropdownOption[] =>
    [...(this.expansions.value() ?? [])]
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
      .map((e) => ({ value: e.id, label: e.name })),
  );
  protected readonly expChosen = computed((): DropdownOption | null => {
    const opts = this.expOptions();
    return opts.find((o) => o.value === this.expansion()) ?? opts[0] ?? null;
  });
  private returnFocus: HTMLElement | null = null;

  /** Abre la hoja (con un amigo ya elegido si viene de su perfil); `game` = juego con el que empieza. */
  open(friend: DuelFriend | null = null, game?: GameId): void {
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.friend.set(friend ?? this.friends()[0] ?? null);
    if (game && SOCIAL_GAMES.some((g) => g.id === game)) this.setGame(game);
    this.msg.set(null);
    this.sheet.set(true);
    setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('.rsheet .opt.on, .rsheet .icon-btn')?.focus());
  }
  protected close(): void {
    this.sheet.set(false);
    this.returnFocus?.focus();
  }

  /** Esc cierra la hoja; Tab no sale de ella. */
  protected onKey(e: KeyboardEvent): void {
    if (!this.sheet()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...this.el.nativeElement.querySelectorAll<HTMLElement>('.rsheet button:not([disabled])')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  protected setGame(id: string): void {
    this.game.set(id as GameId);
    this.expansion.set(null);
  }
  protected initial(name: string): string {
    return name.slice(0, 1).toUpperCase();
  }

  protected async challenge(): Promise<void> {
    const f = this.friend();
    const exp = this.expChosen();
    if (!f || !exp) return;
    if (this.sample()) {
      this.close();
      this.toast.show(`Retarías a ${f.username} en ${exp.label}`, 'trophy');
      return;
    }
    this.creating.set(true);
    this.msg.set(null);
    try {
      const duel = await this.extras.createDuel(f.id, this.game(), exp.value, exp.label);
      this.sheet.set(false);
      void this.router.navigate(['/', this.game(), exp.value, 'open'], { queryParams: { modo: 'duelo', duelo: duel.id } });
    } catch (err) {
      this.msg.set(extrasErrorMessage(err));
    } finally {
      this.creating.set(false);
    }
  }
}
