import { LegoBuildsService } from '../data/lego-builds.service';
import { Injectable, Injector, computed, effect, inject, signal, untracked } from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { SupabaseClientProvider } from '../auth/supabase-client';
import { CollectionService } from '../collection/collection.service';
import { isDemoMode } from '../config/demo-mode';
import { CatalogService } from '../data/catalog.service';
import { isHiddenGame } from '../data/games';
import { SeasonService } from '../economy/season.service';
import { weekKey, weekStart, weeklyChallenges } from '../economy/challenges';
import { GradingService } from '../grading/grading.service';
import { Card, GameId, PackOpening } from '../models';
import { isMissingObject, knownMissing, markMissing } from '../social/db-missing';
import { GameCatalog, Mission, MissionState, generateMissions, missionState } from './missions';

/** Misión reclamada (lo que se guarda: la escalera ya no la vuelve a generar). */
export interface MissionClaim {
  id: string;
  title: string;
  reward: number;
  at: number;
}

export interface MissionView extends Mission {
  state: MissionState;
}

/** Aviso «¡Misión completada!» (tarjeta flotante de la shell, en verde). */
export interface MissionNotice {
  id: string;
  title: string;
  count: number;
  reward: number;
}

/** Sin cuenta: lo reclamado, aparte en el modo demo (su colección también va aparte). */
const LOCAL_KEY = isDemoMode() ? 'tb-missions-demo' : 'tb-missions';
/** Expansiones que se cargan a la vez. */
const CONCURRENCY = 6;

/**
 * Misiones (fase 4): carga el catálogo de lo empezado, calcula las misiones (`missions.ts`, puro), reclama premios
 * (polvo: con cuenta en el servidor, `mission_claim`; sin cuenta en localStorage) y avisa al completar una.
 */
@Injectable({ providedIn: 'root' })
export class MissionsService {
  private readonly collection = inject(CollectionService);
  private readonly grading = inject(GradingService);
  private readonly supabase = inject(SupabaseClientProvider);
  private readonly auth = inject(AuthService);
  private readonly legoBuilds = inject(LegoBuildsService);
  /** Sets de LEGO montados alguna vez (misiones de montaje). */
  private readonly legoBuilt = computed(() => new Set([...this.legoBuilds.builds()].filter(([, b]) => !!b.best).map(([id]) => id)));
  /** El catálogo necesita HttpClient: se pide al usarlo (los tests de la shell no lo tienen). */
  private readonly injector = inject(Injector);

  /** Catálogo cargado por juego. */
  private readonly catalogs = signal<ReadonlyMap<GameId, GameCatalog>>(new Map());
  private readonly loadedExps = new Set<string>();
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  private readonly claimList = signal<readonly MissionClaim[]>([]);
  private claimsLoaded = false;
  readonly claimed = computed(() => new Set(this.claimList().map((c) => c.id)));
  readonly claims = computed(() => [...this.claimList()].sort((a, b) => b.at - a.at));
  /** Para los trofeos: misiones reclamadas, polvo ganado y el mayor premio. */
  readonly stats = computed(() => {
    let dust = 0;
    let best = 0;
    for (const c of this.claimList()) {
      dust += c.reward;
      best = Math.max(best, c.reward);
    }
    return { count: this.claimList().length, dust, best };
  });

  /** Sobres de esta semana (retos semanales como misiones temporales). */
  private readonly weekOpenings = signal<readonly PackOpening[]>([]);

  readonly missions = computed<MissionView[]>(() => {
    const claimed = this.claimed();
    const generated = generateMissions({
      games: [...this.catalogs().values()],
      entries: this.collection.entries(),
      golden: this.collection.golden(),
      gradings: this.grading.list(),
      claimed,
      crafted: this.collection.wallet().crafted,
      legoBuilt: this.legoBuilt(),
    });
    const weekly = this.weekly();
    return [...generated, ...weekly].map((m) => ({ ...m, state: missionState(m, claimed) }));
  });

  /**
   * Por reclamar: solo con todo cargado. A medio cargar (lo reclamado o parte del catálogo aún sin leer) salían
   * misiones como completas que no lo eran o ya estaban cobradas («9 por canjear» y al momento 0).
   */
  readonly claimable = computed(() => (this.loaded() ? this.missions().filter((m) => m.state === 'reclamar') : []));
  readonly claimableCount = computed(() => this.claimable().length);

  readonly notice = signal<MissionNotice | null>(null);
  /** Estado anterior de cada misión, para avisar solo de las que pasan de «en curso» a «por reclamar». */
  private prevStates: ReadonlyMap<string, MissionState> | null = null;
  /** Ya estaba todo cargado en el cálculo anterior (si no, ese cálculo es solo la base). */
  private wasReady = false;

  constructor() {
    // Al abrir un sobre: carga esa expansión (si es nueva) y suma el sobre a los de la semana.
    effect(() => {
      const o = this.collection.lastOpening();
      if (!o) return;
      untracked(() => {
        const start = weekStart().getTime();
        if (o.openedAt >= start) this.weekOpenings.update((list) => (list.includes(o) ? list : [...list, o]));
        if (this.loaded()) void this.loadExpansions(o.gameId, [o.expansionId]);
      });
    });
    // Títulos y dorsos de misiones: el pase los da según las misiones reclamadas.
    effect(() => {
      const n = this.claimList().length;
      untracked(() => this.season().missionCount.set(n));
    });
    // Aviso al completar una misión.
    effect(() => {
      const list = this.missions();
      // También al terminar de cargar: ese cálculo pasa a ser la base.
      this.loaded();
      this.grading.loaded();
      untracked(() => this.checkCompleted(list));
    });
  }

  private catalog(): CatalogService {
    return this.injector.get(CatalogService);
  }

  /** El pase guarda los sobres de premio y da los títulos y dorsos de misiones (perezoso: el pase no depende de esto). */
  private season(): SeasonService {
    return this.injector.get(SeasonService);
  }

  private visible(gameId: string): boolean {
    return !isHiddenGame(gameId, this.auth.isAdmin());
  }

  /** Carga claims, sobres de la semana y el catálogo de los juegos y expansiones empezados. */
  ensureLoaded(): Promise<void> {
    this.loadPromise ??= this.load().catch((e) => {
      this.loadPromise = undefined;
      this.error.set(e instanceof Error ? e.message : 'No se han podido cargar las misiones');
    });
    return this.loadPromise;
  }
  private loadPromise?: Promise<void>;

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.collection.load();
      this.grading.ensureLoaded();
      await Promise.all([this.loadClaims(), this.loadWeek()]);
      const byGame = new Map<GameId, Set<string>>();
      for (const e of this.collection.entries().values()) {
        if (e.count <= 0 || !this.visible(e.gameId)) continue;
        const set = byGame.get(e.gameId) ?? new Set<string>();
        set.add(e.expansionId);
        byGame.set(e.gameId, set);
      }
      await Promise.all([...byGame].map(([g, exps]) => this.loadExpansions(g, [...exps])));
      this.loaded.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** Añade al catálogo las expansiones que falten de un juego. */
  private async loadExpansions(gameId: GameId, expansionIds: readonly string[]): Promise<void> {
    const catalog = this.catalog();
    const game = catalog.game(gameId);
    if (!game) return;
    const todo = expansionIds.filter((id) => !this.loadedExps.has(`${gameId}/${id}`));
    if (todo.length === 0 && this.catalogs().has(gameId)) return;
    todo.forEach((id) => this.loadedExps.add(`${gameId}/${id}`));
    const expansions = await catalog.expansions(gameId).catch(() => []);
    const adapter = catalog.adapter(gameId);
    const got = new Map<string, Card[]>();
    for (let i = 0; i < todo.length; i += CONCURRENCY) {
      const chunk = todo.slice(i, i + CONCURRENCY);
      const res = await Promise.all(chunk.map((id) => catalog.cards(gameId, id).catch(() => [] as Card[])));
      chunk.forEach((id, k) => got.set(id, res[k]));
    }
    this.catalogs.update((map) => {
      const next = new Map(map);
      const prev = map.get(gameId);
      const cards = new Map(prev?.cards ?? []);
      for (const [id, list] of got) if (list.length) cards.set(id, list);
      next.set(gameId, {
        gameId,
        gameName: shortName(game.name),
        expansions,
        cards,
        tierOf: (c) => adapter.rarityTier(c.rarity),
      });
      return next;
    });
  }

  private async loadWeek(): Promise<void> {
    try {
      this.weekOpenings.set(await this.collection.getOpeningsSince(weekStart().getTime()));
    } catch {
      this.weekOpenings.set([]);
    }
  }

  /** Retos semanales del pase como misiones temporales (se recogen en el pase). */
  private readonly weekly = computed<Mission[]>(() => {
    if (!this.loaded()) return [];
    const week = weekKey();
    const next = weekStart().getTime() + 7 * 86_400_000;
    const days = Math.max(1, Math.ceil((next - Date.now()) / 86_400_000));
    return weeklyChallenges([...this.weekOpenings()]).map((c) => ({
      id: `w:${week}:${c.id}`,
      title: `Semana: ${c.title.charAt(0).toLowerCase()}${c.title.slice(1)}`,
      desc: 'Reto semanal del pase: se cumple con los sobres de esta semana (de lunes a domingo).',
      type: 'temporal' as const,
      games: ['*' as const],
      have: c.value,
      total: c.target,
      reward: 0,
      rewardText: 'Reto semanal · XP y puntos del pase',
      missing: c.done ? [] : [{ key: 'sobres', name: `Te faltan ${c.target - c.value}`, info: 'Abre sobres esta semana', go: { label: 'Ir a Juegos', route: ['/'] } }],
      owned: [],
      deadline: days === 1 ? 'Acaba hoy' : `Quedan ${days} días`,
      claimElsewhere: { label: 'Recoger en el pase', route: ['/temporada'] },
      shortcut: { label: 'Ver el pase de temporada', route: ['/temporada'] },
    }));
  });

  // ── Reclamar ──

  private get remote(): boolean {
    return this.supabase.enabled;
  }

  /** ¿Se pueden reclamar premios? (con cuenta, si la migración está aplicada). */
  canClaim(): boolean {
    return !this.remote || !knownMissing('mission_claims');
  }

  /** Solo lo reclamado (el perfil lo usa para los trofeos sin cargar el catálogo). */
  ensureClaims(): Promise<void> {
    return this.loadClaims().catch(() => undefined);
  }

  private async loadClaims(): Promise<void> {
    if (this.claimsLoaded) return;
    if (!this.remote) {
      this.claimList.set(readLocal());
      this.claimsLoaded = true;
      return;
    }
    if (knownMissing('mission_claims')) return;
    // Con la sesión ya restaurada: antes de eso la consulta iba sin usuario, volvía vacía y se daba por buena
    // (todo lo reclamado volvía a salir «por reclamar»).
    await this.auth.whenReady();
    if (!this.auth.user()) throw new Error('Sin sesión');
    const db = await this.supabase.client();
    // PostgREST da como mucho 1000 filas: hay quien ya pasa de 1000 misiones, así que se pagina
    // (si no, las reclamadas a partir de la 1000 volvían a salir como «por reclamar» al recargar).
    type Row = { mission_id: string; title: string; reward: number; claimed_at: string };
    const data: Row[] = [];
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data: rows, error } = await db
        .from('mission_claims')
        .select('mission_id, title, reward, claimed_at')
        .order('mission_id')
        .range(from, from + PAGE - 1);
      if (error) {
        if (isMissingObject(error)) return markMissing('mission_claims');
        // Sin lo reclamado no se puede saber qué falta por cobrar: mejor fallar (se reintenta) que darlo por vacío.
        throw error;
      }
      data.push(...((rows as Row[]) ?? []));
      if (!rows || rows.length < PAGE) break;
    }
    this.claimList.set(
      data.map((r) => ({
        id: r.mission_id,
        title: r.title,
        reward: r.reward,
        at: Date.parse(r.claimed_at),
      })),
    );
    this.claimsLoaded = true;
  }

  /**
   * Reclama todas las completadas (y los peldaños que se van desbloqueando), de la de más polvo a la de menos.
   * `onStep` recibe cuántas lleva (para el texto del botón).
   */
  async claimAll(onStep?: (n: number) => void): Promise<{ n: number; dust: number; limited: boolean }> {
    const next = () =>
      this.claimable()
        .filter((m) => !m.claimElsewhere && !this.claimed().has(m.id))
        .sort((a, b) => b.reward - a.reward);
    let n = 0;
    let dust = 0;
    let limited = false;
    // Lo reclamado se apunta de 25 en 25: cada apunte recalcula todas las misiones (con cientos, la página se atascaba).
    const pending: MissionClaim[] = [];
    const flush = () => {
      if (!pending.length) return;
      const add = pending.splice(0);
      this.claimList.update((l) => [...l, ...add]);
      if (!this.remote) writeLocal(this.claimList());
    };
    try {
      // Al reclamar un peldaño sale el siguiente de la escalera, que puede estar ya hecho: se sigue con esos (máx. 20 vueltas).
      for (let round = 0; round < 20 && !limited; round++) {
        flush();
        const list = next();
        if (!list.length) break;
        for (const m of list) {
          try {
            pending.push(await this.claim(m, false, true));
            if (pending.length >= 25) flush();
          } catch (e) {
            if (e instanceof MissionLimitError) {
              limited = true;
              break;
            }
            throw e;
          }
          n++;
          dust += m.reward;
          onStep?.(n);
        }
      }
    } finally {
      flush();
      if (this.remote && n > 0) await this.collection.refresh();
    }
    return { n, dust, limited };
  }

  /** Reclama el premio de una misión completada. */
  async claim(m: Mission, refresh = true, deferList = false): Promise<MissionClaim> {
    if (m.claimElsewhere) throw new Error('Este premio se recoge en el pase');
    if (m.have < m.total) throw new Error('Aún no está completa');
    const done: MissionClaim = { id: m.id, title: m.title, reward: m.reward, at: Date.now() };
    if (this.claimed().has(m.id)) return done;
    if (this.remote) {
      const db = await this.supabase.client();
      const params: Record<string, unknown> = { p_id: m.id, p_title: m.title, p_reward: m.reward };
      if (m.bonus) Object.assign(params, { p_pack: m.bonus.kind, p_pack_n: m.bonus.amount });
      const { error } = await db.rpc('mission_claim', params);
      if (error) {
        if (isMissingObject(error)) {
          markMissing('mission_claims');
          throw new Error('Los premios de misiones aún no están disponibles');
        }
        if (error.hint === 'daily') throw new MissionLimitError(error.message);
        if (error.hint !== 'already') throw new Error(error.message || 'No se ha podido reclamar');
      }
      if (refresh) await this.collection.refresh();
    } else {
      await this.collection.addDust(m.reward);
    }
    if (m.bonus) this.season().addMissionItem(m.id, m.bonus.kind, m.bonus.amount);
    const n = this.notice();
    if (n?.id === m.id) this.notice.set(null);
    if (deferList) return done;
    this.claimList.update((list) => [...list, done]);
    if (!this.remote) writeLocal(this.claimList());
    return done;
  }

  dismissNotice(): void {
    this.notice.set(null);
  }

  private checkCompleted(list: readonly MissionView[]): void {
    const now = new Map(list.map((m) => [m.id, m.state]));
    const prev = this.prevStates;
    this.prevStates = now;
    // Mientras llegan datos (catálogo, tasaciones…) los cambios no son misiones recién completadas: solo marcan la base.
    const ready = this.loaded() && (this.grading.loaded() || !this.grading.available());
    if (!ready || !this.wasReady) {
      this.wasReady = ready;
      return;
    }
    if (!prev) return;
    // Solo las que existían y estaban en curso: las que aparecen ya completas al cargar más catálogo no avisan.
    const fresh = list.filter((m) => m.state === 'reclamar' && prev.get(m.id) === 'curso');
    if (fresh.length === 0) return;
    const cur = this.notice();
    const count = (cur?.count ?? 0) + fresh.length;
    this.notice.set({ id: fresh[0].id, title: fresh[0].title, count, reward: fresh.reduce((s, m) => s + m.reward, cur?.reward ?? 0) });
  }
}

/** El servidor no deja reclamar más polvo de misiones hoy. */
export class MissionLimitError extends Error {}

function shortName(name: string): string {
  return name.replace(/ (TCG|Card Game|Trading Card Game)$/i, '').replace(/^Magic: The Gathering$/, 'Magic');
}

function readLocal(): MissionClaim[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as MissionClaim[];
  } catch {
    return [];
  }
}

function writeLocal(list: readonly MissionClaim[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    /* sin almacenamiento */
  }
}
