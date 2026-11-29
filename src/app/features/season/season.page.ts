import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { daysLeft, DAILY_CAP, ELITE_CHALLENGES, MAX_LEVEL, Reward, REWARDS, WILDCARD_NAME, XP } from '../../core/economy/season';
import { SeasonService } from '../../core/economy/season.service';

/** Pase de temporada: nivel, pista de 50 niveles (normal y élite), reclamar premios e inventario. */
@Component({
  selector: 'app-season-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './season.page.html',
  styleUrl: './season.page.scss',
})
export class SeasonPage {
  protected readonly s = inject(SeasonService);
  protected readonly XP = XP;
  protected readonly DAILY_CAP = DAILY_CAP;
  protected readonly ELITE_CHALLENGES = ELITE_CHALLENGES;
  protected readonly MAX_LEVEL = MAX_LEVEL;
  protected readonly days = daysLeft();
  protected readonly levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
  protected readonly free = new Map(REWARDS.filter((r) => r.lane === 'free').map((r) => [r.level, r]));
  protected readonly elite = new Map(REWARDS.filter((r) => r.lane === 'elite').map((r) => [r.level, r]));
  protected readonly WILDCARD_NAME = WILDCARD_NAME;

  protected readonly msg = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);
  /** Premio del 50 con elección (carta exclusiva o comodín estelar). */
  protected readonly choosing = signal<Reward | null>(null);
  protected readonly sparkKey = signal<{ id: string; key: number } | null>(null);

  protected readonly pct = computed(() => {
    const i = this.s.info();
    return i.level >= MAX_LEVEL ? 100 : Math.min(100, (i.into / i.need) * 100);
  });

  protected readonly wildcards = computed(() =>
    (['wild_rare', 'wild_ultra', 'wild_special', 'wild_star'] as const)
      .map((k) => ({ kind: k, name: WILDCARD_NAME[k], n: this.s.items()[k] ?? 0 }))
      .filter((w) => w.n > 0),
  );

  constructor() {
    void this.s.load();
  }

  protected state(r: Reward | undefined): 'none' | 'claimed' | 'ready' | 'locked' | 'elite-locked' {
    if (!r) return 'none';
    if (this.s.claimed().has(r.id)) return 'claimed';
    if (r.level > this.s.info().level) return 'locked';
    if (r.lane === 'elite' && !this.s.eliteUnlocked()) return 'elite-locked';
    return 'ready';
  }

  protected icon(r: Reward): string {
    if (r.kind === 'dust') return 'dust';
    if (r.kind.startsWith('wild')) return 'wild';
    if (r.kind === 'hit_pack') return 'hit';
    if (r.kind === 'gold_pack') return 'gold';
    if (r.kind === 'back') return 'back';
    if (r.kind === 'title') return 'title';
    return 'star';
  }

  protected async tap(r: Reward | undefined): Promise<void> {
    if (!r || this.state(r) !== 'ready' || this.busy()) return;
    if (r.kind === 'choice') {
      this.choosing.set(r);
      return;
    }
    await this.doClaim(r);
  }

  protected async doClaim(r: Reward, choice?: 'card' | 'wild_star'): Promise<void> {
    this.busy.set(r.id);
    this.msg.set(null);
    try {
      await this.s.claim(r, choice);
      this.choosing.set(null);
      this.sparkKey.set({ id: r.id, key: Date.now() });
      this.msg.set(choice === 'wild_star' ? 'Reclamado: Comodín estelar' : choice === 'card' ? 'Reclamada: Guardiana Estelar' : `Reclamado: ${r.name}`);
    } catch {
      this.msg.set('No se pudo reclamar. Inténtalo otra vez.');
    } finally {
      this.busy.set(null);
    }
  }

  protected async claimAll(): Promise<void> {
    for (const r of this.s.claimable()) {
      if (r.kind === 'choice') continue;
      await this.doClaim(r);
    }
  }
}
