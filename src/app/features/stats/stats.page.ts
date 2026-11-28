import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { PulledCardRecord, RARITY_TIER_ORDER, RarityTier } from '../../core/models';
import { pullScore } from '../../core/pack/pack-opener';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';

interface BestPull extends PulledCardRecord {
  openedAt: number;
  expansionName: string;
}

@Component({
  selector: 'app-stats-page',
  imports: [DatePipe, RouterLink, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stats.page.html',
  styleUrl: './stats.page.scss',
})
export class StatsPage {
  protected readonly collection = inject(CollectionService);
  protected readonly auth = inject(AuthService);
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
