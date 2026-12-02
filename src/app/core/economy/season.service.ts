import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { CollectionRepository } from '../collection/collection.repository';
import { CollectionService } from '../collection/collection.service';
import { GameId, PackOpening } from '../models';
import { SocialExtrasService } from '../social/extras.service';
import { weekStart } from './challenges';
import { addToDay, DailyChallenge, dailyChallengeXp, dailyChallenges, DayStats, EMPTY_DAY } from './daily-challenges';
import { activeSeasonBack, setSeasonBack } from './season-cosmetics';
import {
  cappedDay,
  ELITE_CHALLENGES,
  ELITE_PRICE,
  levelFromXp,
  localDay,
  packXp,
  Reward,
  REWARDS,
  RewardKind,
  SEASON,
  seasonEndMs,
  seasonStartMs,
  WILDCARD_MAX,
  XP,
} from './season';

type ItemKind = 'wild_rare' | 'wild_ultra' | 'wild_special' | 'wild_star' | 'hit_pack' | 'gold_pack';
const ITEMS: readonly ItemKind[] = ['wild_rare', 'wild_ultra', 'wild_special', 'wild_star', 'hit_pack', 'gold_pack'];

interface Claim {
  rewardId: string;
  kind: RewardKind;
  amount: number;
}

interface LocalState {
  claims: Claim[];
  uses: ItemKind[];
}

const LOCAL_KEY = `tb-season-${SEASON.id}`;
const SEEN_KEY = `tb-season-seen-${SEASON.id}`;
const TITLE_KEY = 'tb-season-title';

/** Aviso dentro de la app al subir de nivel. */
export interface LevelNotice {
  level: number;
  claimable: number;
  key: number;
}

/**
 * Pase de temporada: experiencia (del histórico de sobres de la temporada + retos + duelos ganados), nivel, premios
 * reclamados e inventario (comodines y sobres especiales). Con cuenta usa `season_*` en Supabase; sin ella, localStorage.
 */
@Injectable({ providedIn: 'root' })
export class SeasonService {
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly collection = inject(CollectionService);
  private readonly extras = inject(SocialExtrasService);
  private readonly repo = inject(CollectionRepository);
  readonly season = SEASON;
  readonly rewards = REWARDS;

  /** XP en bruto de sobres por día local. */
  private readonly dayRaw = signal<ReadonlyMap<string, number>>(new Map());
  /** Cuentas de cada día (para los retos diarios). */
  private readonly dayStats = signal<ReadonlyMap<string, DayStats>>(new Map());
  /** Pase Élite comprado con polvo. */
  readonly eliteBought = signal(false);
  private readonly duelWins = signal(0);
  private readonly seenIds = new Set<number>();
  readonly loaded = signal(false);

  readonly claims = signal<readonly Claim[]>([]);
  private readonly uses = signal<readonly ItemKind[]>([]);

  /** Retos semanales reclamados durante la temporada. */
  readonly seasonChallenges = computed(() => {
    const start = weekStart(new Date(seasonStartMs())).getTime();
    let n = 0;
    for (const key of this.extras.claims()) {
      const week = key.split('/')[0];
      const [y, m, d] = week.split('-').map(Number);
      if (new Date(y, m - 1, d).getTime() >= start) n++;
    }
    return n;
  });
  readonly eliteUnlocked = computed(() => this.eliteBought() || this.seasonChallenges() >= ELITE_CHALLENGES);
  readonly elitePrice = ELITE_PRICE;

  /** XP de los retos diarios cumplidos en la temporada (no cuentan para el tope diario). */
  readonly dailyChallengesXp = computed(() => {
    let xp = 0;
    for (const [day, st] of this.dayStats()) xp += dailyChallengeXp(day, st);
    return xp;
  });
  /** Retos de hoy con su progreso. */
  readonly todayChallenges = computed<DailyChallenge[]>(() => {
    const day = localDay(Date.now());
    return dailyChallenges(day, this.dayStats().get(day) ?? EMPTY_DAY);
  });

  readonly totalXp = computed(() => {
    let xp = 0;
    for (const raw of this.dayRaw().values()) xp += cappedDay(raw);
    return xp + this.dailyChallengesXp() + this.seasonChallenges() * XP.challenge + this.duelWins() * XP.duelWin;
  });
  readonly info = computed(() => levelFromXp(this.totalXp()));
  /** XP de sobres hoy (para enseñar el tope diario). */
  /** Días (locales) de la temporada en los que has abierto algún sobre. */
  readonly activeDays = computed(() => new Set([...this.dayRaw()].filter(([, raw]) => raw > 0).map(([day]) => day)));
  /** Días seguidos abriendo sobres (dentro de la temporada; cuenta hoy o, si aún no has abierto, desde ayer). */
  readonly streak = computed(() => {
    const days = this.activeDays();
    const d = new Date();
    if (!days.has(localDay(d.getTime()))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days.has(localDay(d.getTime()))) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  });
  readonly todayRaw = computed(() => this.dayRaw().get(localDay(Date.now())) ?? 0);
  /** XP ganada hoy (sobres con el tope + retos de hoy). */
  readonly todayXp = computed(() => cappedDay(this.todayRaw()) + this.todayChallenges().reduce((s, c) => s + (c.done ? c.xp : 0), 0));

  readonly claimed = computed(() => new Set(this.claims().map((c) => c.rewardId)));
  readonly claimable = computed(() =>
    REWARDS.filter((r) => r.level <= this.info().level && !this.claimed().has(r.id) && (r.lane === 'free' || this.eliteUnlocked())),
  );

  /** Unidades disponibles de cada comodín / sobre especial. */
  readonly items = computed(() => {
    const out: Partial<Record<ItemKind, number>> = {};
    for (const c of this.claims()) if ((ITEMS as readonly string[]).includes(c.kind)) out[c.kind as ItemKind] = (out[c.kind as ItemKind] ?? 0) + c.amount;
    for (const u of this.uses()) out[u] = (out[u] ?? 0) - 1;
    return out;
  });

  /** Dorsos y títulos conseguidos, y la carta exclusiva. */
  readonly ownedBacks = computed(() => REWARDS.filter((r) => r.kind === 'back' && this.claimed().has(r.id)).map((r) => r.value!));
  readonly ownedTitles = computed(() => REWARDS.filter((r) => r.kind === 'title' && this.claimed().has(r.id)).map((r) => r.value!));
  readonly hasSeasonCard = computed(() => this.claims().some((c) => c.kind === 'card'));

  readonly activeBack = activeSeasonBack;
  readonly title = signal<string | null>(null);

  readonly notice = signal<LevelNotice | null>(null);
  readonly active = computed(() => Date.now() < seasonEndMs());

  constructor() {
    // Cada sobre nuevo suma su XP al momento (sin volver a leer el histórico).
    effect(() => {
      const o = this.collection.lastOpening();
      if (!o || !this.loaded()) return;
      untracked(() => this.addOpening(o));
    });
    // Aviso al subir de nivel (se recuerda el último nivel visto en este dispositivo).
    effect(() => {
      const level = this.info().level;
      if (!this.loaded()) return;
      untracked(() => {
        const seen = readLocal<number>(SEEN_KEY, 0);
        if (seen && level > seen) {
          const key = Date.now();
          this.notice.set({ level, claimable: this.claimable().length, key });
          // Se va sola a los 9 s (si no la ha cerrado nadie ni ha llegado otra).
          setTimeout(() => {
            if (this.notice()?.key === key) this.notice.set(null);
          }, 9000);
        }
        if (level !== seen) writeLocal(SEEN_KEY, level);
      });
    });
  }

  /** Carga la temporada (una vez). */
  async load(): Promise<void> {
    if (this.loaded()) return;
    const openings = await this.collection.getOpeningsSince(seasonStartMs()).catch(() => []);
    for (const o of openings) this.addOpening(o, false);
    this.dayRaw.set(new Map(this.dayRaw()));
    this.dayStats.set(new Map(this.dayStats()));
    this.eliteBought.set(await this.repo.getSeasonElite(SEASON.id).catch(() => false));
    await this.extras.loadClaims().catch(() => undefined);
    await this.loadClaims().catch(() => undefined);
    if (this.supabase.enabled) {
      void this.loadDuelWins();
      void this.loadTitle();
    } else {
      this.title.set(readLocal<string | null>(TITLE_KEY, null));
    }
    this.loaded.set(true);
  }

  private addOpening(o: Pick<PackOpening, 'id' | 'openedAt' | 'cards' | 'kind' | 'gameId'>, publish = true): void {
    if (o.openedAt < seasonStartMs() || o.openedAt >= seasonEndMs()) return;
    if (o.id !== undefined) {
      if (this.seenIds.has(o.id)) return;
      this.seenIds.add(o.id);
    }
    const day = localDay(o.openedAt);
    const map = publish ? new Map(this.dayRaw()) : (this.dayRaw() as Map<string, number>);
    map.set(day, (map.get(day) ?? 0) + packXp(o));
    const stats = publish ? new Map(this.dayStats()) : (this.dayStats() as Map<string, DayStats>);
    stats.set(day, addToDay(stats.get(day) ?? EMPTY_DAY, o));
    if (publish) {
      this.dayRaw.set(map);
      this.dayStats.set(stats);
    }
  }

  private async loadDuelWins(): Promise<void> {
    try {
      const me = await this.extras.uid();
      const wins = (await this.extras.duels()).filter((d) => {
        if (d.status !== 'done' || d.createdAt < seasonStartMs()) return false;
        const mine = d.challenger.id === me ? d.challengerScore : d.opponentScore;
        const theirs = d.challenger.id === me ? d.opponentScore : d.challengerScore;
        return (mine ?? 0) > (theirs ?? 0);
      }).length;
      this.duelWins.set(wins);
    } catch {
      /* sin duelos */
    }
  }

  private async loadClaims(): Promise<void> {
    if (!this.supabase.enabled) {
      const st = readLocal<LocalState>(LOCAL_KEY, { claims: [], uses: [] });
      this.claims.set(st.claims);
      this.uses.set(st.uses);
      return;
    }
    const db = await this.db();
    const [c, u] = await Promise.all([
      db.from('season_claims').select('reward_id, kind, amount').eq('season', SEASON.id),
      db.from('season_uses').select('kind').eq('season', SEASON.id),
    ]);
    if (c.error) throw c.error;
    if (u.error) throw u.error;
    this.claims.set((c.data as { reward_id: string; kind: RewardKind; amount: number }[]).map((r) => ({ rewardId: r.reward_id, kind: r.kind, amount: r.amount })));
    this.uses.set((u.data as { kind: ItemKind }[]).map((r) => r.kind));
  }

  /** Reclama un premio. En el 50 gratis se elige: la carta exclusiva o el comodín estelar. */
  async claim(reward: Reward, choice?: 'card' | 'wild_star'): Promise<void> {
    if (!this.claimable().some((r) => r.id === reward.id)) throw new Error('Aún no se puede reclamar');
    const kind: RewardKind = reward.kind === 'choice' ? (choice ?? 'card') : reward.kind;
    const amount = reward.amount;
    if (this.supabase.enabled) {
      const { error } = await (await this.db()).rpc('season_claim', { p_season: SEASON.id, p_reward: reward.id, p_kind: kind, p_amount: amount });
      if (error && error.hint !== 'already') throw error;
      if (kind === 'dust') await this.collection.refresh();
    } else {
      if (kind === 'dust') await this.collection.addDust(amount);
    }
    this.claims.update((list) => [...list, { rewardId: reward.id, kind, amount }]);
    this.saveLocal();
  }

  /** Gasta un sobre con hit / dorado. Devuelve false si no quedaba. */
  async usePack(kind: 'hit_pack' | 'gold_pack'): Promise<boolean> {
    if ((this.items()[kind] ?? 0) < 1) return false;
    if (this.supabase.enabled) {
      const { error } = await (await this.db()).rpc('season_use_pack', { p_season: SEASON.id, p_kind: kind });
      if (error) return false;
    }
    this.uses.update((u) => [...u, kind]);
    this.saveLocal();
    return true;
  }

  /** Canjea un comodín por una carta que te falte. */
  async redeem(kind: keyof typeof WILDCARD_MAX, card: { cardId: string; gameId: GameId; expansionId: string }): Promise<void> {
    if ((this.items()[kind] ?? 0) < 1) throw new Error('No te quedan comodines de ese tipo');
    if (this.supabase.enabled) {
      const { error } = await (await this.db()).rpc('season_redeem_wildcard', {
        p_season: SEASON.id,
        p_kind: kind,
        p_card_id: card.cardId,
        p_game_id: card.gameId,
        p_expansion_id: card.expansionId,
      });
      if (error) throw error;
      await this.collection.refresh();
    } else {
      await this.collection.grantCard(card);
    }
    this.uses.update((u) => [...u, kind]);
    this.saveLocal();
  }

  /** Compra el Pase Élite con polvo (incluye lo ya alcanzado). Lanza `InsufficientDustError` si no llega. */
  async buyElite(): Promise<void> {
    if (this.eliteUnlocked()) return;
    const wallet = await this.repo.buySeasonElite(SEASON.id, ELITE_PRICE);
    this.collection.setWallet(wallet);
    this.eliteBought.set(true);
  }

  useBack(back: string | null): void {
    setSeasonBack(back);
  }

  async useTitle(title: string | null): Promise<void> {
    this.title.set(title);
    if (!this.supabase.enabled) {
      writeLocal(TITLE_KEY, title);
      return;
    }
    const db = await this.db();
    const { data } = await db.auth.getUser();
    if (data.user) await db.from('profiles').update({ title }).eq('id', data.user.id);
  }

  dismissNotice(): void {
    this.notice.set(null);
  }

  private async loadTitle(): Promise<void> {
    try {
      const db = await this.db();
      const { data } = await db.auth.getUser();
      if (!data.user) return;
      const res = await db.from('profiles').select('title').eq('id', data.user.id).single();
      this.title.set((res.data as { title: string | null } | null)?.title ?? null);
    } catch {
      /* sin título */
    }
  }

  private saveLocal(): void {
    if (this.supabase.enabled) return;
    writeLocal(LOCAL_KEY, { claims: [...this.claims()], uses: [...this.uses()] } satisfies LocalState);
  }

  private db(): Promise<SupabaseClient> {
    return this.supabase.client();
  }
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* sin almacenamiento */
  }
}
