import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CatalogService } from '../../core/data/catalog.service';
import { GameId, PulledCardRecord } from '../../core/models';
import { Duel, extrasErrorMessage, SocialExtrasService } from '../../core/social/extras.service';
import { CardSpreadComponent, SpreadCard } from '../../shared/components/card-spread/card-spread.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { timeAgo } from '../../shared/pipes/time-ago.pipe';
import { ToastService } from '../../shared/services/toast.service';
import { XP } from '../../core/economy/season';
import { bestCard, duelGroups, duelistMedal, duelRecord, DuelView } from './duels';
import { DuelFriend, DuelSheetComponent } from './duel-sheet.component';
import { VinylComponent } from '../../shared/components/vinyl/vinyl.component';
import { IsVinylPipe } from '../../shared/pipes/is-vinyl.pipe';

export type { DuelFriend } from './duel-sheet.component';

/**
 * Social → Duelos (rediseño fase 12, `DuelosEscritorio/Movil.dc.html`): marcador y medalla Duelista, retos que esperan
 * tu sobre, duelos en curso y terminados como tarjetas VS, y la hoja «Retar a un amigo» (amigo + expansión).
 * `sample` + `sampleCards` + `me` pintan duelos de prueba sin servidor (página /piezas).
 */
@Component({
  selector: 'app-duels-tab',
  imports: [VinylComponent, IsVinylPipe, CardSpreadComponent, DuelSheetComponent, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duels-tab.component.html',
  styleUrl: './duels-tab.component.scss',
})
export class DuelsTabComponent {
  private readonly extras = inject(SocialExtrasService);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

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

  // ── Hoja «Retar a un amigo» (componente propio: también la usa el perfil del amigo) ──
  private readonly duelSheet = viewChild(DuelSheetComponent);
  /** Abre la hoja (con un amigo ya elegido si se pasa). */
  openSheet(friend: DuelFriend | null = null): void {
    this.duelSheet()?.open(friend);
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
