import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, resource, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/data/catalog.service';
import { GameId, PulledCardRecord } from '../../core/models';
import { Duel, extrasErrorMessage, SocialExtrasService } from '../../core/social/extras.service';
import { CardSpreadComponent, SpreadCard } from '../../shared/components/card-spread/card-spread.component';
import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { timeAgo } from '../../shared/pipes/time-ago.pipe';
import { ToastService } from '../../shared/services/toast.service';
import { XP } from '../../core/economy/season';
import { bestCard, duelGroups, duelistMedal, duelRecord, DuelView } from './duels';
import { SOCIAL_GAMES, storedSocialGame } from './social-game';

export interface DuelFriend {
  id: string;
  username: string;
}

/**
 * Social → Duelos (rediseño fase 12, `DuelosEscritorio/Movil.dc.html`): marcador y medalla Duelista, retos que esperan
 * tu sobre, duelos en curso y terminados como tarjetas VS, y la hoja «Retar a un amigo» (amigo + expansión).
 * `sample` + `sampleCards` + `me` pintan duelos de prueba sin servidor (página /piezas).
 */
@Component({
  selector: 'app-duels-tab',
  imports: [CardSpreadComponent, DropdownComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duels-tab.component.html',
  styleUrl: './duels-tab.component.scss',
  host: { '(document:keydown)': 'onSheetKey($event)' },
})
export class DuelsTabComponent {
  private readonly extras = inject(SocialExtrasService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Amigos a los que se puede retar. */
  readonly friends = input<readonly DuelFriend[]>([]);
  /** Duelos de prueba (sin servidor). */
  readonly sample = input<Duel[] | null>(null);
  /** Cartas de los sobres de prueba (id del sobre → cartas). */
  readonly sampleCards = input<ReadonlyMap<number, PulledCardRecord[]> | null>(null);
  /** Tu id en los duelos de prueba. */
  readonly me = input<string | null>(null);

  protected readonly list = resource({
    params: () => ({ sample: this.sample() }),
    loader: ({ params }) => (params.sample ? Promise.resolve(params.sample) : this.extras.duels()),
  });
  /** Duelos de prueba ya rechazados. */
  private readonly declined = signal<ReadonlySet<number>>(new Set());

  private readonly myId = computed(() => this.me() ?? this.auth.user()?.id ?? '');
  private readonly all = computed<Duel[]>(() => {
    if (!this.list.hasValue()) return [];
    const gone = this.declined();
    return this.list.value().map((d) => (gone.has(d.id) ? { ...d, status: 'declined' as const } : d));
  });
  protected readonly groups = computed(() => duelGroups(this.all(), this.myId()));
  protected readonly record = computed(() => duelRecord(this.all(), this.myId()));
  protected readonly medal = computed(() => duelistMedal(this.record().wins));
  protected readonly loading = computed(() => this.list.isLoading() && !this.list.hasValue());
  protected readonly failed = computed(() => !!this.list.error() && !this.list.hasValue());
  protected readonly empty = computed(() => !this.loading() && !this.failed() && !this.all().length);
  protected readonly duelXp = XP.duelWin;

  /** Cartas de los sobres de los duelos (para enseñar la mejor de cada uno). */
  protected readonly cards = resource({
    params: () => {
      const ids = this.all().flatMap((d) => [d.challengerOpening, d.opponentOpening]).filter((x): x is number => x !== null);
      return ids.length ? { ids, sample: this.sampleCards() } : undefined;
    },
    loader: ({ params }) =>
      params.sample ? Promise.resolve(params.sample as ReadonlyMap<number, PulledCardRecord[]>) : this.extras.duelOpenings(params.ids),
  });

  protected myCard(v: DuelView): PulledCardRecord | null {
    return this.best(v.iChallenged ? v.duel.challengerOpening : v.duel.opponentOpening);
  }
  protected theirCard(v: DuelView): PulledCardRecord | null {
    return this.best(v.iChallenged ? v.duel.opponentOpening : v.duel.challengerOpening);
  }
  private best(opening: number | null): PulledCardRecord | null {
    if (opening === null || !this.cards.hasValue()) return null;
    return bestCard(this.cards.value().get(opening) ?? []);
  }

  /** Ordenador: cartas de 58 px; móvil: 44 px. */
  protected readonly fanW = typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches ? 58 : 44;
  protected readonly backs: SpreadCard[] = [0, 1, 2].map((i) => ({ key: `b${i}`, card: { name: '', imageSmall: '' }, tier: 'common', faceDown: true }));

  // ── Acciones ──
  protected readonly busy = signal<number | null>(null);
  protected readonly msg = signal<string | null>(null);

  protected open(v: DuelView): void {
    if (this.sample()) {
      this.toast.show(`Abrirías tu sobre de ${v.duel.expansionName}`, 'trophy');
      return;
    }
    void this.router.navigate(['/', v.duel.gameId, v.duel.expansionId, 'open'], { queryParams: { modo: 'duelo', duelo: v.duel.id } });
  }

  protected async decline(v: DuelView): Promise<void> {
    this.busy.set(v.duel.id);
    this.msg.set(null);
    try {
      if (this.sample()) this.declined.update((s) => new Set(s).add(v.duel.id));
      else {
        await this.extras.declineDuel(v.duel.id);
        this.list.reload();
      }
      this.toast.show(`Reto de ${v.rival.username} rechazado`, 'check');
    } catch (err) {
      this.msg.set(extrasErrorMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  /** Recarga (tiempo real desde Social). */
  reload(): void {
    if (!this.sample()) this.list.reload();
  }

  protected retry(): void {
    this.list.reload();
  }

  // ── Hoja «Retar a un amigo» ──
  protected readonly sheet = signal(false);
  protected readonly friend = signal<DuelFriend | null>(null);
  protected readonly game = signal<GameId>(storedSocialGame());
  protected readonly expansion = signal<string | null>(null);
  protected readonly creating = signal(false);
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

  /** Abre la hoja (con un amigo ya elegido si viene de su perfil). */
  openSheet(friend: DuelFriend | null = null): void {
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.friend.set(friend ?? this.friends()[0] ?? null);
    this.msg.set(null);
    this.sheet.set(true);
    // Foco dentro de la hoja (primer amigo o cerrar).
    setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('.rsheet .opt.on, .rsheet .icon-btn')?.focus());
  }
  protected closeSheet(): void {
    this.sheet.set(false);
    this.returnFocus?.focus();
  }
  private returnFocus: HTMLElement | null = null;

  /** Esc cierra la hoja; Tab no sale de ella. */
  protected onSheetKey(e: KeyboardEvent): void {
    if (!this.sheet()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.closeSheet();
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

  protected async challenge(): Promise<void> {
    const f = this.friend();
    const exp = this.expChosen();
    if (!f || !exp) return;
    if (this.sample()) {
      this.closeSheet();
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

  // ── Textos ──
  protected initial(name: string): string {
    return name.slice(0, 1).toUpperCase();
  }
  protected ago(ms: number): string {
    return timeAgo(ms);
  }
  protected num(n: number | null): string {
    return n === null ? '—' : n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
  }
  protected resultText(v: DuelView): { text: string; cls: string } {
    if (v.duel.status === 'declined') return { text: 'Rechazado', cls: '' };
    if (v.result === 'win') return { text: 'Victoria', cls: 'badge--ok' };
    if (v.result === 'lose') return { text: 'Derrota', cls: 'badge--ko' };
    return { text: 'Empate', cls: '' };
  }
  protected ongoingText(v: DuelView): string {
    return v.mine === null ? 'Te toca abrir tu sobre' : `Esperando a ${v.rival.username}`;
  }
}
