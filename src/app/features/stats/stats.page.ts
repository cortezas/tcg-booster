import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { GAMES } from '../../core/data/games';
import { CatalogService } from '../../core/data/catalog.service';
import { CardInfoService, euros } from '../../core/data/card-info.service';
import { CardLanguageService } from '../../core/data/card-language';
import { PushService } from '../../core/social/push.service';
import { computeAchievements, computeStreak, MEDAL_LABEL, medalCount } from '../../core/economy/achievements';
import { computePoints, countsFromEntries, tierCardsFromOpenings, totalsOf } from '../../core/economy/points';
import { Card, GameId, PulledCardRecord, RARITY_TIER_ORDER, RarityTier } from '../../core/models';
import { Challenge, CHALLENGE_POINTS, weekKey, weeklyChallenges } from '../../core/economy/challenges';
import { SocialExtrasService } from '../../core/social/extras.service';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { pullScore } from '../../core/pack/pack-opener';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { FeedbackService } from '../../shared/services/feedback.service';

interface BestPull extends PulledCardRecord {
  openedAt: number;
  expansionName: string;
}

@Component({
  selector: 'app-stats-page',
  imports: [DatePipe, RouterLink, RarityLabelPipe, HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stats.page.html',
  styleUrl: './stats.page.scss',
})
export class StatsPage {
  protected readonly collection = inject(CollectionService);
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly feedback = inject(FeedbackService);
  private readonly cardInfo = inject(CardInfoService);
  protected readonly cardLang = inject(CardLanguageService);
  protected readonly push = inject(PushService);
  protected readonly pushError = signal<string | null>(null);
  protected readonly extras = inject(SocialExtrasService);

  constructor() {
    void this.extras.loadClaims().catch(() => undefined);
    void this.extras.loadBinder().catch(() => undefined);
  }

  // ── Retos de la semana ──
  protected readonly week = weekKey();
  protected readonly CHALLENGE_POINTS = CHALLENGE_POINTS;
  protected readonly challenges = computed<Challenge[]>(() =>
    weeklyChallenges(this.openings.hasValue() ? this.openings.value() : []),
  );
  protected readonly claimError = signal<string | null>(null);
  protected isClaimed(c: Challenge): boolean {
    return this.extras.claims().has(`${this.week}/${c.id}`);
  }
  protected async claim(c: Challenge): Promise<void> {
    this.claimError.set(null);
    try {
      await this.extras.claim(this.week, c.id, CHALLENGE_POINTS);
    } catch {
      this.claimError.set('No se pudo reclamar. Inténtalo otra vez.');
    }
  }

  /** Duelos ganados (solo con cuenta). */
  private readonly duelWins = resource({
    loader: async () => {
      if (!this.extras.enabled) return 0;
      const me = await this.extras.uid();
      return (await this.extras.duels()).filter((d) => {
        if (d.status !== 'done') return false;
        const mine = d.challenger.id === me ? d.challengerScore : d.opponentScore;
        const theirs = d.challenger.id === me ? d.opponentScore : d.challengerScore;
        return (mine ?? 0) > (theirs ?? 0);
      }).length;
    },
  });

  // ── Mi top 9 (binder) ──
  protected readonly binderCards = resource({
    params: () => this.extras.binder(),
    loader: async ({ params }) => {
      const out: { card: Card; tier: RarityTier; gameId: GameId; expansionId: string }[] = [];
      for (const b of params) {
        const cards = await this.catalog.cards(b.gameId, b.expansionId).catch(() => [] as Card[]);
        const card = cards.find((c) => c.id === b.cardId);
        if (card) out.push({ card, tier: this.catalog.adapter(b.gameId).rarityTier(card.rarity), gameId: b.gameId, expansionId: b.expansionId });
      }
      return out;
    },
  });

  protected async togglePush(on: boolean): Promise<void> {
    this.pushError.set(null);
    try {
      if (on) await this.push.enable();
      else await this.push.disable();
    } catch {
      this.pushError.set(
        this.push.permission() === 'denied'
          ? 'Has bloqueado los avisos en el navegador.'
          : 'No se pudieron activar. Inténtalo otra vez.',
      );
    }
  }

  /** Valor de mercado de toda la colección (precios de Cardmarket descargados). */
  protected readonly value = resource({
    params: () => [...this.collection.entries().values()],
    loader: ({ params }) => this.cardInfo.valueOf(params),
  });

  protected eur(n: number): string {
    return euros(n);
  }
  protected readonly confirmReset = signal(false);

  /** Se recarga cuando cambia el nº de sobres abiertos. */
  protected readonly openings = resource({
    params: () => this.collection.packsOpened(),
    loader: () => this.collection.getOpenings(),
  });

  protected readonly bestPulls = computed<BestPull[]>(() => {
    if (!this.openings.hasValue()) return [];
    const all: BestPull[] = [];
    for (const o of this.openings.value()) {
      for (const c of o.cards) all.push({ ...c, openedAt: o.openedAt, expansionName: o.expansionName });
    }
    // Mejores primero; a igualdad, la más reciente. Sin repetir carta.
    all.sort((a, b) => pullScore(b) - pullScore(a) || b.openedAt - a.openedAt);
    const seen = new Set<string>();
    return all.filter((c) => !seen.has(c.cardId) && seen.add(c.cardId)).slice(0, 12);
  });

  protected readonly byExpansion = computed(() => {
    if (!this.openings.hasValue()) return [];
    const map = new Map<string, { name: string; packs: number }>();
    for (const o of this.openings.value()) {
      const e = map.get(o.expansionId) ?? { name: o.expansionName, packs: 0 };
      e.packs++;
      map.set(o.expansionId, e);
    }
    return [...map.values()].sort((a, b) => b.packs - a.packs);
  });

  /** Cartas obtenidas por nivel de rareza (todas las aperturas). */
  protected readonly byTier = computed(() => {
    if (!this.openings.hasValue()) return [];
    const counts = new Map<RarityTier, number>();
    for (const o of this.openings.value()) for (const c of o.cards) counts.set(c.tier, (counts.get(c.tier) ?? 0) + 1);
    return RARITY_TIER_ORDER.map((tier) => ({ tier, label: TIER_LABELS[tier], count: counts.get(tier) ?? 0 }));
  });

  protected readonly pulledTotal = computed(() => this.byTier().reduce((n, t) => n + t.count, 0));

  protected readonly newCardsRate = computed(() => {
    if (!this.openings.hasValue()) return 0;
    let total = 0;
    let fresh = 0;
    for (const o of this.openings.value()) {
      total += o.cards.length;
      fresh += o.cards.filter((c) => c.isNew).length;
    }
    return total ? Math.round((fresh / total) * 100) : 0;
  });

  // ── Rachas y logros (se calculan del histórico; no se guardan) ──
  /** Expansiones de todos los juegos activos (para logros de expansiones completas). */
  private readonly expansions = resource({
    loader: async () =>
      (await Promise.all(GAMES.filter((g) => g.enabled).map((g) => this.catalog.expansions(g.id).catch(() => [])))).flat(),
  });

  protected readonly streak = computed(() =>
    computeStreak(this.openings.hasValue() ? this.openings.value().map((o) => o.openedAt) : []),
  );

  /** Puntos para el ranking (mismo cálculo que el de los amigos en Social). */
  protected readonly points = computed(() =>
    computePoints(
      countsFromEntries([...this.collection.entries().values()]),
      totalsOf(this.expansions.value() ?? []),
      tierCardsFromOpenings(this.openings.hasValue() ? this.openings.value() : []),
      this.extras.claims().size * CHALLENGE_POINTS,
    ),
  );

  protected readonly achievements = computed(() =>
    this.openings.hasValue()
      ? computeAchievements({
          openings: this.openings.value(),
          entries: [...this.collection.entries().values()],
          expansions: this.expansions.value() ?? [],
          wallet: this.collection.wallet(),
          streak: this.streak(),
          points: this.points().total,
          games: GAMES.filter((g) => g.enabled && !g.adminOnly && !g.auto),
          challenges: this.extras.claims().size,
          duelWins: this.duelWins.value() ?? 0,
        })
      : [],
  );

  protected readonly medals = computed(() => medalCount(this.achievements()));
  protected readonly medalLabel = MEDAL_LABEL;

  /** Etiquetas de los 7 días de la racha (L M X J V S D), terminando hoy. */
  protected readonly weekLabels = computed(() => {
    const letters = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    return Array.from({ length: 7 }, (_, i) => letters[new Date(Date.now() - (6 - i) * 86_400_000).getDay()]);
  });

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    // Recarga completa para vaciar la colección en memoria.
    window.location.assign('/login');
  }

  protected async reset(): Promise<void> {
    await this.collection.reset();
    this.confirmReset.set(false);
  }
}

const TIER_LABELS: Record<RarityTier, string> = {
  common: 'Común',
  uncommon: 'Poco común',
  rare: 'Rara',
  holo: 'Holo',
  ultra: 'Ultra rara',
  illustration: 'Ilustración',
  special: 'Especial',
  hyper: 'Hiper',
};
