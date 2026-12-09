import { ChangeDetectionStrategy, Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CollectionService } from '../../core/collection/collection.service';
import { CardInfoService, euros } from '../../core/data/card-info.service';
import { CardLanguageService } from '../../core/data/card-language';
import { CatalogService } from '../../core/data/catalog.service';
import { gameAbbr } from '../../core/data/game-meta';
import { GAMES, isHiddenGame } from '../../core/data/games';
import { LegoSet, loadLegoSets } from '../../core/data/lego';
import { buildStats } from '../../core/data/lego-builds';
import { LegoBuildsService } from '../../core/data/lego-builds.service';
import { Achievement, computeAchievements, computeStreak, gradingStats, Medal, MEDAL_LABEL, MISSION_TROPHIES, medalCount } from '../../core/economy/achievements';
import { MissionsService } from '../../core/missions/missions.service';
import { Challenge, CHALLENGE_POINTS, weekKey, weekStart, weeklyChallenges } from '../../core/economy/challenges';
import { computePoints, countsFromEntries, tierCardsFromOpenings, totalsOf } from '../../core/economy/points';
import { MAX_LEVEL, XP } from '../../core/economy/season';
import { SeasonService } from '../../core/economy/season.service';
import { Card, Game, GameId, RARITY_TIER_ORDER, RarityTier, TIER_LABELS } from '../../core/models';
import { BinderCard, SocialExtrasService } from '../../core/social/extras.service';
import { GradingService } from '../../core/grading/grading.service';
import { GradedShowcaseComponent } from '../grading/graded-showcase.component';
import { PushService } from '../../core/social/push.service';
import { SocialService } from '../../core/social/social.service';
import { GameIconComponent } from '../../shared/components/game-icon/game-icon.component';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { FeedbackService } from '../../shared/services/feedback.service';
import { OpeningPrefsService } from '../../shared/services/opening-prefs.service';
import { uniqueTotal } from '../../core/collection/shared-cards';

/** Juego con tu progreso (cartas distintas / total de sus expansiones). */
interface GameProgress {
  game: Game;
  abbr: string;
  owned: number;
  total: number;
  pct: number;
  pctText: string;
}

/** Logros que se enseñan en el resumen (hexágonos). */
const SUMMARY_ACH = 8;

/**
 * Perfil (rediseño v2, fase 11; antes Estadísticas): ficha de jugador (nivel y anillo del pase, título, posición,
 * medallas, racha y polvo), Mi vitrina (top 9, con las fundidas), resumen en cifras, retos de la semana, logros, progreso
 * por juego y por rareza, y ajustes. Ordenador: 2 columnas (ficha y cifras a la izquierda, fija).
 */
const CROWN = 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z';
const STAR = 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z';
/** Trazos SVG (viewBox 24) de los iconos de los logros. */
const ACH_ICONS: Record<string, string> = {
  packs: 'M6 3h12l-1 4H7zM7 7v14h10V7',
  unique: 'M9 3h10v15H9zM5 7v14h10',
  complete: 'M5 13l4 4L19 7',
  half: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18v18',
  games: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3.5 3.5 3.5 14.5 0 18M12 3c-3.5 3.5-3.5 14.5 0 18',
  streak: 'M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z',
  dust: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  craft: 'M4 20l10-10M13 5l6 6M15 3l6 6-3 3-6-6z',
  points: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a4 4 0 0 0 4 4M16 6h4a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z',
  challenges: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2',
  duels: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 6.5L18 3h3v3l-3.5 8.5',
  first: 'M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 6 3-6',
  missions: 'M5 21V4M5 4h11l-2 4 2 4H5',
  graded: 'M7 3h10v18H7zM7 7h10M10 11h4M10 15h4',
  'graded-9': 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  'graded-10': 'M6 3h12l3 6-9 12L3 9zM3 9h18M9 3l3 6 3-6',
  'mission-dust': 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM4 21h16',
  'mission-max': 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z',
  'first-hyper': CROWN,
  'first-special': STAR,
  'god-1': 'M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
  master: CROWN,
};

@Component({
  selector: 'app-stats-page',
  imports: [RouterLink, HoloCardComponent, GameIconComponent, GradedShowcaseComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stats.page.html',
  styleUrl: './stats.page.scss',
})
export class StatsPage {
  protected readonly collection = inject(CollectionService);
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly feedback = inject(FeedbackService);
  protected readonly openingPrefs = inject(OpeningPrefsService);
  private readonly cardInfo = inject(CardInfoService);
  protected readonly cardLang = inject(CardLanguageService);
  protected readonly push = inject(PushService);
  protected readonly extras = inject(SocialExtrasService);
  protected readonly grading = inject(GradingService);
  private readonly social = inject(SocialService);
  protected readonly season = inject(SeasonService);
  private readonly missions = inject(MissionsService);
  private readonly legoBuilds = inject(LegoBuildsService);
  /** Sets de LEGO (para los logros de montaje), solo si LEGO está a la vista. */
  private readonly legoSets = signal<readonly LegoSet[] | null>(null);
  private readonly legoStats = computed(() => {
    const sets = this.legoSets();
    return sets ? buildStats(this.legoBuilds.builds(), sets) : undefined;
  });
  protected readonly pushError = signal<string | null>(null);
  protected readonly MAX_LEVEL = MAX_LEVEL;
  protected readonly XP = XP;

  /** `/ajustes`: la misma página enseña SOLO los ajustes (dato de la ruta); el perfil ya no los lleva. */
  readonly section = input<string>();

  constructor() {
    void this.season.load();
    void this.extras.loadClaims().catch(() => undefined);
    void this.extras.loadBinder().catch(() => undefined);
    if (this.grading.available()) this.grading.ensureLoaded();
    void this.missions.ensureClaims();
    // Logros de montaje: necesitan las piezas de cada set (solo con LEGO a la vista).
    void this.auth
      .whenReady()
      .then(() => (isHiddenGame('lego', this.auth.isAdmin()) ? null : loadLegoSets(this.catalog)))
      .then((r) => r && this.legoSets.set(r.sets))
      .catch(() => undefined);
  }

  // ── Ficha de jugador ──
  protected readonly name = computed(() => (this.auth.enabled ? this.auth.username() : null) ?? 'Invitado');
  protected readonly initial = computed(() => this.name().slice(0, 1).toUpperCase());
  protected readonly passPct = computed(() => {
    const i = this.season.info();
    return i.level >= MAX_LEVEL ? 100 : Math.min(100, (i.into / i.need) * 100);
  });
  /** Tu puesto entre los jugadores (por cartas distintas, como el ranking por defecto de antes). Solo con cuenta. */
  protected readonly rank = resource({
    loader: async () => {
      if (!this.social.enabled) return null;
      const [rows, me] = await Promise.all([this.social.leaderboard(), this.extras.uid()]);
      const sorted = [...rows].sort((a, b) => b.uniqueCards - a.uniqueCards);
      const pos = sorted.findIndex((r) => r.id === me);
      return pos < 0 ? null : { pos: pos + 1, of: sorted.length };
    },
  });
  protected readonly shareMsg = signal<string | null>(null);

  // ── Retos de la semana ──
  protected readonly week = weekKey();
  protected readonly CHALLENGE_POINTS = CHALLENGE_POINTS;
  protected readonly weekDaysLeft = Math.max(1, Math.ceil((weekStart().getTime() + 7 * 86_400_000 - Date.now()) / 86_400_000));
  protected readonly challenges = computed<Challenge[]>(() => weeklyChallenges(this.openings.hasValue() ? this.openings.value() : []));
  protected readonly claimError = signal<string | null>(null);
  protected isClaimed(c: Challenge): boolean {
    return this.extras.claims().has(`${this.week}/${c.id}`);
  }
  /** Reto que se está reclamando (el botón dice «Reclamando…» y no se puede pulsar dos veces). */
  protected readonly claiming = signal<string | null>(null);
  protected async claim(c: Challenge): Promise<void> {
    if (this.claiming()) return;
    this.claimError.set(null);
    this.claiming.set(c.id);
    try {
      await this.extras.claim(this.week, c.id, CHALLENGE_POINTS);
    } catch {
      this.claimError.set('No se pudo reclamar. Inténtalo otra vez.');
    } finally {
      this.claiming.set(null);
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

  // ── Mi vitrina (top 9) ──
  protected readonly editing = signal(false);
  protected readonly binderCards = resource({
    params: () => this.extras.binder(),
    loader: async ({ params }) => {
      const out: { ref: BinderCard; card: Card; tier: RarityTier }[] = [];
      for (const b of params) {
        const cards = await this.catalog.cards(b.gameId, b.expansionId).catch(() => [] as Card[]);
        const card = cards.find((c) => c.id === b.cardId);
        if (card) out.push({ ref: b, card, tier: this.catalog.adapter(b.gameId).rarityTier(card.rarity) });
      }
      return out;
    },
  });
  /** Huecos vacíos hasta 9. */
  protected readonly emptySlots = computed(() => Array.from({ length: Math.max(0, 9 - (this.binderCards.value()?.length ?? 0)) }, (_, i) => i));

  protected async removeFromBinder(cardId: string): Promise<void> {
    await this.extras.setBinder(this.extras.binder().filter((b) => b.cardId !== cardId)).catch(() => undefined);
  }

  protected async togglePush(on: boolean): Promise<void> {
    this.pushError.set(null);
    try {
      if (on) await this.push.enable();
      else await this.push.disable();
    } catch {
      this.pushError.set(this.push.permission() === 'denied' ? 'Has bloqueado los avisos en el navegador.' : 'No se pudieron activar. Inténtalo otra vez.');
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
  protected fmt(n: number): string {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  protected readonly confirmReset = signal(false);

  /** Se recarga cuando cambia el nº de sobres abiertos. */
  protected readonly openings = resource({
    params: () => this.collection.packsOpened(),
    loader: () => this.collection.allOpenings(),
  });

  /** Cartas sacadas por nivel de rareza (todas las aperturas). */
  protected readonly byTier = computed(() => {
    if (!this.openings.hasValue()) return [];
    const counts = new Map<RarityTier, number>();
    for (const o of this.openings.value()) for (const c of o.cards) counts.set(c.tier, (counts.get(c.tier) ?? 0) + 1);
    const max = Math.max(1, ...counts.values());
    // Ancho de cada tramo con raíz cuadrada: si no, las comunes se lo comen todo y las altas no se ven.
    return RARITY_TIER_ORDER.map((tier) => {
      const count = counts.get(tier) ?? 0;
      return { tier, label: TIER_LABELS[tier], count, w: count ? Math.max(1, Math.round(Math.sqrt(count / max) * 100)) : 0 };
    });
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

  // ── Rachas, logros y progreso por juego ──
  private readonly games = GAMES.filter((g) => g.enabled && (!g.adminOnly || this.auth.isAdmin()));
  /** Expansiones de todos los juegos activos (logros, puntos y progreso por juego). */
  private readonly expansions = resource({
    loader: async () => (await Promise.all(GAMES.filter((g) => g.enabled).map((g) => this.catalog.expansions(g.id).catch(() => [])))).flat(),
  });

  protected readonly byGame = computed<GameProgress[]>(() => {
    const owned = new Map<GameId, number>();
    for (const e of this.collection.entries().values()) owned.set(e.gameId, (owned.get(e.gameId) ?? 0) + 1);
    const totals = new Map<GameId, number>();
    const byGameExps = new Map<GameId, { id: string; totalCards: number }[]>();
    for (const x of this.expansions.value() ?? []) byGameExps.set(x.gameId, [...(byGameExps.get(x.gameId) ?? []), { id: x.id, totalCards: x.totalCards }]);
    for (const [g, list] of byGameExps) totals.set(g, uniqueTotal(g, list));
    return this.games
      .filter((g) => (owned.get(g.id) ?? 0) > 0)
      .map((game) => {
        const total = totals.get(game.id) ?? 0;
        const n = owned.get(game.id) ?? 0;
        const pct = total ? Math.min(100, (n / total) * 100) : 0;
        return { game, abbr: gameAbbr(game), owned: n, total, pct, pctText: pct > 0 && pct < 1 ? '<1' : String(Math.round(pct)) };
      })
      .sort((a, b) => b.owned - a.owned);
  });

  protected readonly streak = computed(() => computeStreak(this.openings.hasValue() ? this.openings.value().map((o) => o.openedAt) : []));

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
          missions: this.missions.stats(),
          grading: gradingStats(this.grading.list()),
          lego: this.legoStats(),
        })
      : [],
  );
  protected readonly medals = computed(() => medalCount(this.achievements()));
  protected readonly medalLabel = MEDAL_LABEL;
  protected readonly achDone = computed(() => this.achievements().filter((a) => a.done || a.medals > 0).length);
  protected readonly showAllAch = signal(false);
  /** Resumen: primero los de más medallas, luego los hechos y al final los que faltan. */
  protected readonly achSummary = computed(() =>
    [...this.achievements()]
      .sort((a, b) => b.medals - a.medals || Number(b.done) - Number(a.done) || b.progress / b.target - a.progress / a.target)
      .slice(0, SUMMARY_ACH),
  );
  protected achLabel(a: Achievement): string {
    const got = a.done || a.medals > 0;
    return `${got ? 'Logro conseguido' : 'Logro bloqueado'}: ${a.title}${a.medal ? ', medalla de ' + MEDAL_LABEL[a.medal].toLowerCase() : ''}`;
  }
  /** Icono propio de cada logro (como en el diseño): sobre, cartas, llama, corona… */
  protected achIcon(a: Achievement): string {
    const id = a.id.startsWith('master-') ? 'master' : a.id;
    return ACH_ICONS[id] ?? ACH_ICONS['first'];
  }

  /** Enlace de algunos trofeos: los de misiones llevan a Misiones y los de tasación, a tus fundas. */
  protected trophyLink(a: Achievement): { label: string; route: string; query?: Record<string, string> } | null {
    if (MISSION_TROPHIES.includes(a.id)) return { label: 'Ir a Misiones', route: '/misiones' };
    if (a.id.startsWith('graded')) return { label: 'Ver mis tasadas', route: '/inventario', query: { ver: 'tasadas' } };
    return null;
  }

  protected medalOf(a: Achievement): Medal | 'done' | 'locked' {
    return a.medal ?? (a.done ? 'done' : 'locked');
  }

  // ── Acciones ──
  protected async share(): Promise<void> {
    const name = this.auth.username();
    if (!name) return;
    const url = `${location.origin}/social/${encodeURIComponent(name)}`;
    try {
      if (navigator.share) await navigator.share({ title: `${name} en TCG Booster`, url });
      else {
        await navigator.clipboard.writeText(url);
        this.shareMsg.set('Enlace copiado');
        setTimeout(() => this.shareMsg.set(null), 2500);
      }
    } catch {
      /* cancelado */
    }
  }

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
