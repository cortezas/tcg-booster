import { LegoSetsComponent } from '../../shared/components/lego-sets/lego-sets.component';
import { legoCover } from '../../core/pack/pack-art';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, resource, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PackThumbComponent } from '../../shared/components/pack-thumb/pack-thumb.component';

import { AuthService } from '../../core/auth/auth.service';
import { isHiddenGame } from '../../core/data/games';
import { SupabaseClientProvider } from '../../core/auth/supabase-client';
import { CatalogService } from '../../core/data/catalog.service';
import { GAME_CATEGORIES, GameCategory, gameAbbr, gameCategory } from '../../core/data/game-meta';
import { SHOWCASE } from '../../core/data/showcase';
import { CollectionService } from '../../core/collection/collection.service';
import { Game, GameId } from '../../core/models';
import { activeEvent, upcomingHitsHour } from '../../core/economy/events';
import { boostExpansion, boostGame, dailyExpansion, dailyGame, todayKey } from '../../core/economy/daily';
import { SeasonService } from '../../core/economy/season.service';
import { HitBoostsService } from '../../core/economy/hit-boosts.service';
import { CardFanComponent, FanCard } from '../../shared/components/card-fan/card-fan.component';
import { showcaseFan } from './showcase';
import { pullScore } from '../../core/pack/pack-opener';

/** Expansión de "Seguir": las últimas que abriste. */
interface RecentExpansion {
  gameId: GameId;
  expansionId: string;
  name: string;
  game: Game;
  abbr: string;
  pct: number | null;
  /** La mejor carta que te ha salido en esa expansión (de los últimos sobres). */
  art: string | null;
  artScore: number;
}

/** Ficha de un juego en "Mis juegos" y "Todos los juegos". */
interface GameTile {
  game: Game;
  abbr: string;
  category: GameCategory;
  expansions: number | null;
  total: number;
  owned: number;
  pct: number;
  fan: FanCard[] | null;
  /** Carta destacada del juego (la del centro del escaparate) para la ficha. */
  art: string | null;
  soon: boolean;
}

/**
 * Portada (rediseño v2): recompensa diaria, "Seguir" (últimas expansiones), "Mis juegos" (los que tienen cartas tuyas)
 * y "Todos los juegos" con categorías y buscador (atajo "/" en el ordenador).
 */
@Component({
  selector: 'app-games-list-page',
  imports: [LegoSetsComponent, RouterLink, CardFanComponent, NgTemplateOutlet, PackThumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './games-list.page.html',
  styleUrl: './games-list.page.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class GamesListPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);
  /** Skeletons mientras llegan los datos (sin huecos que aparecen de golpe). */
  protected readonly collectionLoaded = this.collection.loaded;
  protected readonly recentLoading = computed(() => !this.collection.loaded() || this.recentOpenings.isLoading());
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly auth = inject(AuthService);
  protected readonly season = inject(SeasonService);

  /** Evento de hoy (hora de hits, miércoles flashback). */
  private readonly boosts = inject(HitBoostsService);
  /** Se recalculan cada minuto (`tick`): las horas x2 del admin pueden empezar con la portada abierta. */
  protected readonly event = computed(() => (this.boosts.tick(), activeEvent()));
  protected readonly hitsSoon = computed(() => (this.boosts.tick(), upcomingHitsHour()));
  protected readonly socialEnabled = inject(SupabaseClientProvider).enabled;
  private readonly allCategories = ['Todos', ...GAME_CATEGORIES] as const;
  /** Solo las categorías con algún juego visible (sin Fútbol ni NBA, «Deportes» se quedaría vacía). */
  protected readonly categories = computed(() => {
    const used = new Set(this.tiles().map((t) => t.category));
    return this.allCategories.filter((c) => c === 'Todos' || used.has(c));
  });

  /**
   * Sobres que quedan hoy (límite diario). Al entrar se lee el contador (una vez al día; luego CollectionService lo
   * lleva en memoria y lo sube con cada sobre). null = aún sin leer: la barra no se enseña.
   */
  protected readonly packLimit = this.collection.packLimitToday;
  protected readonly packsLeft = computed(() => {
    const n = this.collection.packsToday();
    return n === null ? null : Math.max(0, this.packLimit() - n);
  });
  protected readonly packsLeftPct = computed(() => ((this.packsLeft() ?? 0) / this.packLimit()) * 100);
  private readonly _readLimit = void this.collection.packsLeftToday();
  /** Miles con punto siempre (es-ES no agrupa los números de 4 cifras). */
  protected fmt(n: number): string {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /** Recompensa diaria (de momento, el sobre del día): juego y expansión de hoy y si ya lo has abierto. */
  protected readonly daily = resource({
    params: () => this.collection.packsOpened(),
    loader: async () => {
      const gameId = dailyGame(this.catalog.games);
      const expansion = dailyExpansion(await this.catalog.expansions(gameId));
      const done = await this.collection.hasDaily(todayKey()).catch(() => false);
      const game = this.catalog.game(gameId)!;
      return expansion ? { gameId, game, abbr: gameAbbr(game), expansion, done } : null;
    },
  });

  /** Expansión del día con doble de hits (sale en el sitio del sobre del día cuando ya lo has abierto). */
  protected readonly boost = resource({
    loader: async () => {
      const gameId = boostGame(this.catalog.games);
      const expansion = boostExpansion(await this.catalog.expansions(gameId));
      const game = this.catalog.game(gameId)!;
      return expansion ? { gameId, game, expansion } : null;
    },
  });

  /** Juegos visibles: los "adminOnly" (en pruebas) solo para el admin. */
  private readonly visible = computed(() => this.catalog.games.filter((g) => !g.adminOnly || this.auth.isAdmin()));

  /** Expansiones de cada juego (nº y cartas totales), cargadas en paralelo. */
  private readonly totals = resource({
    params: () => this.visible(),
    loader: async ({ params }) => {
      const out = new Map<GameId, { count: number; total: number }>();
      await Promise.all(
        params
          .filter((g) => g.enabled)
          .map(async (g) => {
            const list = await this.catalog.expansions(g.id).catch(() => []);
            out.set(g.id, { count: list.length, total: list.reduce((n, e) => n + e.totalCards, 0) });
          }),
      );
      return out;
    },
  });

  /** Cartas distintas por juego. */
  private readonly ownedByGame = computed(() => {
    const map = new Map<string, number>();
    for (const e of this.collection.entries().values()) map.set(e.gameId, (map.get(e.gameId) ?? 0) + 1);
    return map;
  });

  protected readonly tiles = computed((): GameTile[] => {
    const totals = this.totals.value();
    const owned = this.ownedByGame();
    return this.visible().map((game) => {
      const t = totals?.get(game.id);
      const mine = owned.get(game.id) ?? 0;
      return {
        game,
        abbr: gameAbbr(game),
        category: gameCategory(game),
        expansions: t?.count ?? null,
        total: t?.total ?? 0,
        owned: mine,
        pct: t?.total ? Math.floor((mine / t.total) * 100) : 0,
        fan: this.showcase(game.id),
        art: SHOWCASE[game.id]?.[0]?.[1]?.imageSmall ?? SHOWCASE[game.id]?.[0]?.[0]?.imageSmall ?? null,
        soon: !game.enabled,
      };
    });
  });

  /** Mis juegos: con cartas tuyas, los de más cartas primero (máx. 4). */
  protected readonly mine = computed(() =>
    this.tiles()
      .filter((t) => t.owned > 0)
      .sort((a, b) => b.owned - a.owned)
      .slice(0, 4),
  );

  // ── Todos los juegos: categoría y buscador ──
  protected readonly category = signal<(typeof this.allCategories)[number]>('Todos');
  protected readonly query = signal('');
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');

  protected readonly filtered = computed(() => {
    const cat = this.category();
    const q = normalize(this.query());
    return this.tiles().filter((t) => (cat === 'Todos' || t.category === cat) && (!q || normalize(t.game.name).includes(q)));
  });

  /** Últimas expansiones que abriste (distintas, máx. 12; en el ordenador, de 4 en 4 con paginador). */
  private readonly recentOpenings = resource({
    params: () => this.collection.packsOpened(),
    // 40 y no 120: usa las cartas (foto de cada expansión) y era de lo más pesado; si faltan, se completa con la colección.
    loader: () => this.collection.recentOpenings(40),
  });

  /** LEGO visible (hoy solo para admin): la tira de sets listos para montar. */
  protected readonly legoOn = computed(() => !isHiddenGame('lego', this.auth.isAdmin()));

  protected readonly recent = computed((): RecentExpansion[] => {
    const seen = new Set<string>();
    const out: RecentExpansion[] = [];
    const byKey = new Map<string, RecentExpansion>();
    for (const o of this.recentOpenings.value() ?? []) {
      const key = `${o.gameId}/${o.expansionId}`;
      const game = this.catalog.game(o.gameId);
      if (!game || isHiddenGame(o.gameId, this.auth.isAdmin())) continue;
      let r = byKey.get(key);
      if (!r) {
        if (out.length === 12) continue;
        r = { gameId: o.gameId, expansionId: o.expansionId, name: o.expansionName, game, abbr: gameAbbr(game), pct: null, art: null, artScore: -1 };
        byKey.set(key, r);
        out.push(r);
      }
      // Foto: la mejor carta de los sobres recientes de esa expansión.
      for (const c of o.cards) {
        const score = pullScore(c);
        if (c.imageSmall && score > r.artScore) {
          r.art = c.imageSmall;
          r.artScore = score;
        }
      }
    }
    // Si los últimos sobres son de pocas expansiones, se completa con las que más recientemente te dieron una carta nueva.
    if (out.length < 12) {
      const last = new Map<string, { gameId: GameId; expansionId: string; at: number }>();
      for (const e of this.collection.entries().values()) {
        const key = `${e.gameId}/${e.expansionId}`;
        const cur = last.get(key);
        if (!cur || e.firstObtainedAt > cur.at) last.set(key, { gameId: e.gameId, expansionId: e.expansionId, at: e.firstObtainedAt });
      }
      for (const x of [...last.entries()].sort((a, b) => b[1].at - a[1].at)) {
        if (out.length === 12) break;
        if (byKey.has(x[0])) continue;
        const game = this.catalog.game(x[1].gameId);
        if (!game || isHiddenGame(x[1].gameId, this.auth.isAdmin())) continue;
        const r: RecentExpansion = { gameId: x[1].gameId, expansionId: x[1].expansionId, name: '', game, abbr: gameAbbr(game), pct: null, art: null, artScore: -1 };
        byKey.set(x[0], r);
        out.push(r);
      }
    }
    // LEGO: la placa de tacos de su tema (una bolsa recortada quedaba fea).
    for (const r of out) if (r.gameId === 'lego') r.art = legoCover(r.expansionId);
    return out;
  });

  /** % de cada expansión de "Seguir". */
  private readonly recentTotals = resource({
    params: () => this.recent(),
    loader: async ({ params }) => {
      const out = new Map<string, { total: number; name: string; cover: string | null }>();
      await Promise.all(
        params.map(async (r) => {
          const exp = await this.catalog.expansion(r.gameId, r.expansionId).catch(() => null);
          if (exp?.totalCards) out.set(r.expansionId, { total: exp.totalCards, name: exp.name, cover: exp.coverUrl ?? null });
        }),
      );
      return out;
    },
  });

  protected readonly recentTotalsLoading = computed(() => this.recentTotals.isLoading() || !this.collection.loaded());

  /** Seguir: primero las que te quedan por completar; las completas, al final y con su marco. */
  protected readonly follow = computed(() => {
    const done = (r: RecentExpansion) => this.recentPct(r) === 100;
    const list = this.recent();
    return [...list.filter((r) => !done(r)), ...list.filter(done)];
  });
  protected readonly followPerPage = 4;
  protected readonly followPage = signal(0);
  protected readonly followPages = computed(() => Math.max(1, Math.ceil(this.follow().length / this.followPerPage)));
  /** Página visible (se ajusta sola si la lista encoge). */
  protected readonly followPageNow = computed(() => Math.min(this.followPage(), this.followPages() - 1));
  protected followOnPage(i: number): boolean {
    return Math.floor(i / this.followPerPage) === this.followPageNow();
  }
  protected moveFollow(d: number): void {
    const n = this.followPages();
    this.followPage.set((this.followPageNow() + d + n) % n);
  }

  /** Nombre y foto de respaldo (para las que no salen de tus últimos sobres). */
  protected recentName(r: RecentExpansion): string {
    return r.name || this.recentTotals.value()?.get(r.expansionId)?.name || '';
  }
  protected recentArt(r: RecentExpansion): string | null {
    return r.art || this.recentTotals.value()?.get(r.expansionId)?.cover || null;
  }

  protected recentPct(r: RecentExpansion): number | null {
    const total = this.recentTotals.value()?.get(r.expansionId)?.total;
    if (!total) return null;
    return Math.min(100, Math.floor(((this.collection.uniqueByExpansion().get(r.expansionId) ?? 0) / total) * 100));
  }

  /** Primer trío del escaparate (abanico de las fichas de "Mis juegos"). */
  private showcase(gameId: GameId): FanCard[] | null {
    const trio = SHOWCASE[gameId]?.[0];
    return trio ? showcaseFan(trio, (r) => this.catalog.adapter(gameId).rarityTier(r)) : null;
  }

  /** Intro en el buscador: busca cartas con ese nombre en todos los juegos (pantalla Buscar). */
  protected submitSearch(): void {
    const q = this.query().trim();
    if (q) void this.router.navigate(['/buscar'], { queryParams: { q } });
  }

  /** "/" lleva al buscador (si no estás escribiendo en otro campo). */
  protected onKey(e: KeyboardEvent): void {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const input = this.search()?.nativeElement;
    if (!input || !input.offsetParent) return;
    e.preventDefault();
    input.focus();
  }

  protected readonly still = this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
