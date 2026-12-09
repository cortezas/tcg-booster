import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

import { AuthService } from '../auth/auth.service';
import { SupabaseClientProvider } from '../auth/supabase-client';
import { CollectionRepository } from '../collection/collection.repository';
import { CollectionService } from '../collection/collection.service';
import { GameId, PackOpening } from '../models';
import { SocialExtrasService } from '../social/extras.service';
import { weekStart } from './challenges';
import { addDigestToDay, DailyChallenge, dailyChallengeXp, dailyChallenges, DayStats, EMPTY_DAY } from './daily-challenges';
import { activeSeasonBack, setSeasonBack } from './season-cosmetics';
import { MISSION_COSMETICS } from '../missions/missions';
import { digestOf, OpeningDigest } from './opening-digest';
import {
  ALL_REWARDS,
  cappedDay,
  ELITE_CHALLENGES,
  ELITE_PRICE,
  levelCost,
  levelFromXp,
  localDay,
  digestXp,
  Reward,
  REWARDS,
  RewardKind,
  SEASON,
  SEASONS,
  seasonEndMs,
  seasonStartMs,
  WILDCARD_MAX,
  XP,
} from './season';

type ItemKind = 'wild_rare' | 'wild_ultra' | 'wild_special' | 'wild_star' | 'hit_pack' | 'gold_pack';
const ITEMS: readonly ItemKind[] = ['wild_rare', 'wild_ultra', 'wild_special', 'wild_star', 'hit_pack', 'gold_pack'];
/** «Temporada» de los sobres que dan las misiones (no caduca; se gasta después de los del pase). */
export const MISSION_SEASON = 'misiones';
/** «Temporada» de los comodines que da la ruleta (no caduca). */
export const GAMBLE_SEASON = 'ruleta';
/** Temporadas con objetos: las del pase, la de misiones y la de la ruleta. */
const ITEM_SEASONS: readonly string[] = [...SEASONS.map((s) => s.id), MISSION_SEASON, GAMBLE_SEASON];

interface Claim {
  rewardId: string;
  kind: RewardKind;
  amount: number;
}

/** Lo reclamado y lo gastado, con su temporada (lo de las anteriores se sigue pudiendo usar). */
interface SeasonClaim extends Claim {
  season: string;
}
interface SeasonUse {
  season: string;
  kind: ItemKind;
}

interface LocalState {
  claims: Claim[];
  uses: ItemKind[];
}

const localKey = (season: string) => `tb-season-${season}`;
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
  private readonly auth = inject(AuthService);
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

  /** Todo lo reclamado y gastado, de todas las temporadas. */
  private readonly allClaims = signal<readonly SeasonClaim[]>([]);
  private readonly uses = signal<readonly SeasonUse[]>([]);
  /** Lo reclamado en la temporada actual. */
  readonly claims = computed<readonly Claim[]>(() => this.allClaims().filter((c) => c.season === SEASON.id));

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

  /** Niveles del pase ganados en la ruleta esta temporada (los pone `GambleService`). */
  readonly gambleLevels = signal(0);

  readonly totalXp = computed(() => {
    let xp = 0;
    for (const raw of this.dayRaw().values()) xp += cappedDay(raw);
    xp += this.dailyChallengesXp() + this.seasonChallenges() * XP.challenge + this.duelWins() * XP.duelWin;
    // Cada nivel de la ruleta vale lo que cuesta el siguiente nivel en ese momento.
    const lv = levelFromXp(xp).level;
    for (let i = 0; i < this.gambleLevels(); i++) xp += levelCost(lv + i);
    return xp;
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

  /** Unidades disponibles de cada comodín / sobre especial, por temporada (se guardan y se gastan en la suya). */
  private readonly itemsBySeason = computed(() => {
    const out = new Map<string, Partial<Record<ItemKind, number>>>();
    const of = (season: string) => out.get(season) ?? (out.set(season, {}), out.get(season)!);
    for (const c of this.allClaims()) {
      if (!(ITEMS as readonly string[]).includes(c.kind)) continue;
      const m = of(c.season);
      m[c.kind as ItemKind] = (m[c.kind as ItemKind] ?? 0) + c.amount;
    }
    for (const u of this.uses()) {
      const m = of(u.season);
      m[u.kind] = (m[u.kind] ?? 0) - 1;
    }
    return out;
  });
  /** Unidades disponibles de cada comodín / sobre especial (de todas las temporadas). */
  readonly items = computed(() => {
    const out: Partial<Record<ItemKind, number>> = {};
    for (const m of this.itemsBySeason().values()) for (const [k, n] of Object.entries(m)) out[k as ItemKind] = (out[k as ItemKind] ?? 0) + Math.max(0, n);
    return out;
  });
  /** De qué temporada se gasta uno (las más antiguas primero). */
  private seasonOf(kind: ItemKind): string | null {
    for (const s of ITEM_SEASONS) if ((this.itemsBySeason().get(s)?.[kind] ?? 0) > 0) return s;
    return null;
  }

  /** Dorsos y títulos conseguidos (de cualquier temporada), y la carta exclusiva de esta. */
  private readonly claimedAll = computed(() => new Set(this.allClaims().map((c) => `${c.season}/${c.rewardId}`)));
  /** Misiones reclamadas (lo pone `MissionsService`): desbloquean títulos y dorsos de misiones. */
  readonly missionCount = signal(0);
  private readonly missionCosmetics = computed(() => MISSION_COSMETICS.filter((c) => this.missionCount() >= c.at));
  readonly ownedBacks = computed(() => [
    ...ALL_REWARDS.filter((r) => r.kind === 'back' && this.claimedAll().has(`${r.season}/${r.id}`)).map((r) => r.value!),
    ...this.missionCosmetics().filter((c) => c.kind === 'back').map((c) => c.value),
  ]);
  readonly ownedTitles = computed(() => [
    ...ALL_REWARDS.filter((r) => r.kind === 'title' && this.claimedAll().has(`${r.season}/${r.id}`)).map((r) => r.value!),
    ...this.missionCosmetics().filter((c) => c.kind === 'title').map((c) => c.value),
  ]);

  /** Comodín que da la ruleta (el servidor ya lo ha guardado; aquí solo se suma). */
  addGambleItem(rewardId: string, kind: 'wild_ultra' | 'wild_special' | 'wild_star'): void {
    if (this.allClaims().some((c) => c.season === GAMBLE_SEASON && c.rewardId === rewardId)) return;
    this.allClaims.update((list) => [...list, { season: GAMBLE_SEASON, rewardId, kind, amount: 1 }]);
    this.saveLocal();
  }

  /** Sobres que da una misión al reclamarla (el servidor ya los ha guardado; aquí solo se suman). */
  addMissionItem(rewardId: string, kind: 'hit_pack' | 'gold_pack', amount: number): void {
    if (this.allClaims().some((c) => c.season === MISSION_SEASON && c.rewardId === rewardId)) return;
    this.allClaims.update((list) => [...list, { season: MISSION_SEASON, rewardId, kind, amount }]);
    this.saveLocal();
  }
  readonly hasSeasonCard = computed(() => this.claims().some((c) => c.kind === 'card'));
  /** Cartas exclusivas recogidas (de todas las temporadas): salen en el inventario con la rareza «Exclusiva». */
  readonly seasonCards = computed(() => {
    const out: { season: string; seasonName: string; name: string; image: string; number: string }[] = [];
    for (const c of this.allClaims()) {
      if (c.kind !== 'card') continue;
      const s = SEASONS.find((x) => x.id === c.season);
      if (s?.card && !out.some((x) => x.season === s.id)) out.push({ season: s.id, seasonName: s.name, name: s.card, image: s.cardImage ?? '', number: s.cardNumber ?? '' });
    }
    return out;
  });

  readonly activeBack = activeSeasonBack;
  readonly title = signal<string | null>(null);

  readonly notice = signal<LevelNotice | null>(null);
  readonly active = computed(() => Date.now() < seasonEndMs());

  constructor() {
    // Cada sobre nuevo suma su XP al momento (sin volver a leer el histórico).
    effect(() => {
      const o = this.collection.lastOpening();
      if (!o || !this.loaded()) return;
      untracked(() => this.addOpening(digestOf(o)));
    });
    // Aviso al subir de nivel (se recuerda el último nivel visto en este dispositivo). Solo con toda la XP cargada
    // (sobres y duelos): con media carga salía «¡Has subido al nivel 8!» con un nivel que no era el tuyo. El nivel
    // visto solo sube: una carga incompleta ya no lo baja (si lo bajaba, al cargar bien avisaba de una subida falsa).
    effect(() => {
      const level = this.info().level;
      if (!this.xpReady()) return;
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
        if (level > seen) writeLocal(SEEN_KEY, level);
      });
    });
  }

  /** Toda la XP cargada (sobres y duelos): hasta entonces no se avisa de subir de nivel. */
  private readonly xpReady = signal(false);
  private loading: Promise<void> | null = null;

  /**
   * Carga la temporada (una vez; las llamadas a la vez comparten la misma carga). Espera a la sesión: si se pedía antes
   * (entrando directo en /temporada) la consulta iba sin usuario, volvía vacía y el nivel salía bajo. Si los sobres no
   * se pueden leer, se reintenta y, mientras, el nivel es provisional (sin aviso de subida).
   */
  load(): Promise<void> {
    return (this.loading ??= this.loadOnce().catch(() => {
      this.loading = null;
    }));
  }

  private async loadOnce(): Promise<void> {
    if (this.loaded()) return;
    await this.auth.whenReady();
    if (this.auth.enabled && !this.auth.user()) {
      // Sin sesión todavía: se volverá a pedir al entrar.
      this.loading = null;
      return;
    }
    const openings = await this.fetchOpenings();
    for (const o of openings ?? []) this.addOpening(o, false);
    this.dayRaw.set(new Map(this.dayRaw()));
    this.dayStats.set(new Map(this.dayStats()));
    const [elite] = await Promise.all([
      this.repo.getSeasonElite(SEASON.id).catch(() => false),
      this.extras.loadClaims().catch(() => undefined),
      this.loadClaims().catch(() => undefined),
    ]);
    this.eliteBought.set(elite);
    let duels: Promise<void> = Promise.resolve();
    if (this.supabase.enabled) {
      duels = this.loadDuelWins();
      void this.loadTitle();
      void this.loadBack();
    } else {
      this.title.set(readLocal<string | null>(TITLE_KEY, null));
    }
    this.loaded.set(true);
    if (openings) void duels.then(() => this.xpReady.set(true));
    else this.retryOpenings(1);
  }

  /** Sobres de la temporada, con dos reintentos (null si no se pudieron leer). */
  private async fetchOpenings(): Promise<OpeningDigest[] | null> {
    for (let i = 0; i < 3; i++) {
      try {
        return await this.collection.getOpeningDigestsSince(seasonStartMs());
      } catch {
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
    return null;
  }

  /** Sin sobres (fallo de red): se vuelven a pedir más tarde y se rehace la XP desde cero. */
  private retryOpenings(n: number): void {
    if (n > 5) return;
    setTimeout(async () => {
      const openings = await this.fetchOpenings();
      if (!openings) return this.retryOpenings(n + 1);
      this.seenIds.clear();
      this.dayRaw.set(new Map());
      this.dayStats.set(new Map());
      for (const o of openings) this.addOpening(o, false);
      this.dayRaw.set(new Map(this.dayRaw()));
      this.dayStats.set(new Map(this.dayStats()));
      this.xpReady.set(true);
    }, 15_000 * n);
  }

  private addOpening(o: OpeningDigest, publish = true): void {
    if (o.openedAt < seasonStartMs() || o.openedAt >= seasonEndMs()) return;
    if (o.id !== undefined) {
      if (this.seenIds.has(o.id)) return;
      this.seenIds.add(o.id);
    }
    const day = localDay(o.openedAt);
    const map = publish ? new Map(this.dayRaw()) : (this.dayRaw() as Map<string, number>);
    map.set(day, (map.get(day) ?? 0) + digestXp(o));
    const stats = publish ? new Map(this.dayStats()) : (this.dayStats() as Map<string, DayStats>);
    stats.set(day, addDigestToDay(stats.get(day) ?? EMPTY_DAY, o));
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
      const claims: SeasonClaim[] = [];
      const uses: SeasonUse[] = [];
      for (const s of ITEM_SEASONS) {
        const st = readLocal<LocalState>(localKey(s), { claims: [], uses: [] });
        claims.push(...st.claims.map((c) => ({ ...c, season: s })));
        uses.push(...st.uses.map((kind) => ({ season: s, kind })));
      }
      this.allClaims.set(claims);
      this.uses.set(uses);
      return;
    }
    const db = await this.db();
    const [c, u] = await Promise.all([
      db.from('season_claims').select('season, reward_id, kind, amount'),
      db.from('season_uses').select('season, kind'),
    ]);
    if (c.error) throw c.error;
    if (u.error) throw u.error;
    this.allClaims.set(
      (c.data as { season: string; reward_id: string; kind: RewardKind; amount: number }[]).map((r) => ({ season: r.season, rewardId: r.reward_id, kind: r.kind, amount: r.amount })),
    );
    this.uses.set(u.data as SeasonUse[]);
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
    this.allClaims.update((list) => [...list, { season: SEASON.id, rewardId: reward.id, kind, amount }]);
    this.saveLocal();
  }

  /** Gasta un sobre con hit / dorado. Devuelve false si no quedaba. */
  async usePack(kind: 'hit_pack' | 'gold_pack'): Promise<boolean> {
    const season = this.seasonOf(kind);
    if (!season) return false;
    if (this.supabase.enabled) {
      const { error } = await (await this.db()).rpc('season_use_pack', { p_season: season, p_kind: kind });
      if (error) return false;
    }
    this.uses.update((u) => [...u, { season, kind }]);
    this.saveLocal();
    return true;
  }

  /** Canjea un comodín por una carta que te falte. */
  async redeem(kind: keyof typeof WILDCARD_MAX, card: { cardId: string; gameId: GameId; expansionId: string }): Promise<void> {
    const season = this.seasonOf(kind);
    if (!season) throw new Error('No te quedan comodines de ese tipo');
    if (this.supabase.enabled) {
      const { error } = await (await this.db()).rpc('season_redeem_wildcard', {
        p_season: season,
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
    this.uses.update((u) => [...u, { season, kind }]);
    this.saveLocal();
  }

  /** Compra el Pase Élite con polvo (incluye lo ya alcanzado). Lanza `InsufficientDustError` si no llega. */
  async buyElite(): Promise<void> {
    if (this.eliteUnlocked()) return;
    const wallet = await this.repo.buySeasonElite(SEASON.id, ELITE_PRICE);
    this.collection.setWallet(wallet);
    this.eliteBought.set(true);
  }

  /**
   * Dorso en uso. Se guarda en este dispositivo y en la cuenta (`profiles.card_back`): antes solo se guardaba en el
   * dispositivo, así que quitarlo en uno (o en Safari) no lo quitaba en la app instalada. '' en la cuenta = sin dorso.
   */
  useBack(back: string | null): void {
    setSeasonBack(back);
    if (this.supabase.enabled) void this.saveBack(back);
  }

  private async saveBack(back: string | null): Promise<void> {
    try {
      const db = await this.db();
      const uid = await this.supabase.userId();
      if (uid) await db.from('profiles').update({ card_back: back ?? '' }).eq('id', uid);
    } catch {
      /* se queda solo en este dispositivo */
    }
  }

  /** Dorso guardado en la cuenta. null = nunca elegido desde que se guarda en la cuenta: se deja el del dispositivo. */
  private async loadBack(): Promise<void> {
    try {
      const db = await this.db();
      const uid = await this.supabase.userId();
      if (!uid) return;
      const res = await db.from('profiles').select('card_back').eq('id', uid).single();
      if (res.error) return; // p. ej. la columna aún no existe en el servidor
      const remote = (res.data as { card_back: string | null } | null)?.card_back ?? null;
      if (remote === null) return;
      const back = remote === '' ? null : remote;
      if (back !== activeSeasonBack()) setSeasonBack(back);
    } catch {
      /* sin dorso de la cuenta */
    }
  }

  async useTitle(title: string | null): Promise<void> {
    this.title.set(title);
    if (!this.supabase.enabled) {
      writeLocal(TITLE_KEY, title);
      return;
    }
    const db = await this.db();
    const uid = await this.supabase.userId();
    if (uid) await db.from('profiles').update({ title }).eq('id', uid);
  }

  dismissNotice(): void {
    this.notice.set(null);
  }

  private async loadTitle(): Promise<void> {
    try {
      const db = await this.db();
      const uid = await this.supabase.userId();
      if (!uid) return;
      const res = await db.from('profiles').select('title').eq('id', uid).single();
      this.title.set((res.data as { title: string | null } | null)?.title ?? null);
    } catch {
      /* sin título */
    }
  }

  private saveLocal(): void {
    if (this.supabase.enabled) return;
    for (const s of ITEM_SEASONS) {
      const claims = this.allClaims().filter((c) => c.season === s).map(({ rewardId, kind, amount }) => ({ rewardId, kind, amount }));
      const uses = this.uses().filter((u) => u.season === s).map((u) => u.kind);
      if (claims.length || uses.length) writeLocal(localKey(s), { claims, uses } satisfies LocalState);
    }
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
