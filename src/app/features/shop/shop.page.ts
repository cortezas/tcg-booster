import { DropdownComponent, DropdownOption } from '../../shared/components/dropdown/dropdown.component';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, HostListener, inject, linkedSignal, resource, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { InsufficientDustError } from '../../core/collection/collection.repository';
import { CollectionService } from '../../core/collection/collection.service';
import { isDemoMode } from '../../core/config/demo-mode';
import { CatalogService } from '../../core/data/catalog.service';
import { dailyExpansion, dailyGame } from '../../core/economy/daily';
import { DUST_VALUE } from '../../core/economy/dust';
import { SHOP_MAX_QTY, SHOP_PACKS, ShopKind, ShopPack, shopDiscount, shopPack, shopTotal } from '../../core/economy/shop';
import { ShopService } from '../../core/economy/shop.service';
import { Expansion, GameId } from '../../core/models';
import { PackThumbComponent } from '../../shared/components/pack-thumb/pack-thumb.component';

const TARGET_KEY = 'tb-shop-target';
/** Cuántos sobres trae la caja de la oferta del día. */
const OFFER_QTY = 10;

interface PremiumItem {
  gameId: GameId;
  gameName: string;
  expansion: Expansion;
  missing: number;
}

interface Sheet {
  kind: ShopKind;
  /** Premium: la expansión es la de la tarjeta. Especiales: se elige en la hoja (la última usada). */
  gameId: GameId;
  expansionId: string | null;
}

/**
 * Tienda (rediseño v2, fase 9): todo con polvo, sin dinero real. Oferta del día (caja de 10 premium de la expansión del
 * día), sobres premium por expansión (holo o mejor asegurada), sobres especiales (Jumbo… Leyenda) y tus sobres sin
 * abrir. Hoja de compra con cantidad (−6 % con 5, −10 % con 10): "Comprar y abrir" o "Guardar en el inventario".
 */
@Component({
  selector: 'app-shop-page',
  imports: [DropdownComponent, PackThumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shop.page.html',
  styleUrl: './shop.page.scss',
})
export class ShopPage {
  protected readonly shop = inject(ShopService);
  protected readonly collection = inject(CollectionService);
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly premium = shopPack('premium')!;
  protected readonly specials = SHOP_PACKS.filter((p) => p.kind !== 'premium');
  protected readonly maxQty = SHOP_MAX_QTY;
  protected readonly demo = isDemoMode();
  protected readonly dust = computed(() => this.collection.wallet().dust);
  protected readonly busy = signal(false);
  protected readonly msg = signal<{ text: string; ok: boolean } | null>(null);

  protected readonly games = computed(() =>
    this.catalog.games.filter((g) => g.enabled && (!g.adminOnly || this.auth.isAdmin())),
  );
  protected readonly gameOpts = computed((): DropdownOption[] => this.games().map((g) => ({ value: g.id, label: g.name })));
  protected readonly expOpts = computed((): DropdownOption[] => (this.expansions.value() ?? []).map((e) => ({ value: e.id, label: e.name })));

  protected gameName(id: GameId): string {
    return this.catalog.game(id)?.name ?? '';
  }

  // ── Destino de los sobres especiales y de los guardados (última expansión usada) ──
  private readonly saved = readTarget();
  protected readonly gameId = signal<GameId>((this.saved?.gameId as GameId) ?? 'pokemon');
  protected readonly expansionId = signal<string | null>(this.saved?.expansionId ?? null);
  protected readonly expansions = resource({
    params: () => this.gameId(),
    loader: async ({ params }) => [...(await this.catalog.expansions(params))].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)),
  });
  protected readonly target = computed((): Expansion | null => {
    const list = this.expansions.value() ?? [];
    return list.find((e) => e.id === this.expansionId()) ?? list[0] ?? null;
  });

  // ── Oferta del día: caja de 10 premium de la expansión del día, hasta medianoche ──
  protected readonly offer = resource({
    loader: async () => {
      const game = dailyGame(this.catalog.games);
      const exp = dailyExpansion(await this.catalog.expansions(game));
      return exp ? { gameId: game, expansion: exp } : null;
    },
  });
  protected readonly offerQty = OFFER_QTY;
  protected readonly offerFull = this.premium.price * OFFER_QTY;
  protected readonly offerPrice = shopTotal(this.premium.price, OFFER_QTY);
  private readonly now = signal(Date.now());
  protected readonly countdown = computed(() => {
    const now = new Date(this.now());
    const end = new Date(now);
    end.setHours(24, 0, 0, 0);
    const mins = Math.max(0, Math.round((end.getTime() - now.getTime()) / 60000));
    return `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')} min`;
  });

  // ── Sobres premium: tus expansiones recientes o las más nuevas de un juego ──
  protected readonly filter = signal<'recent' | GameId>('recent');
  /** Todos los juegos: primero en los que tienes cartas, luego el resto (los de la ingesta automática al final). */
  protected readonly filterGames = computed(() => {
    const mine = new Set([...this.collection.entries().values()].map((e) => e.gameId));
    const rank = (g: { id: string; auto?: boolean }) => (g.auto ? 2 : mine.has(g.id as GameId) ? 0 : 1);
    return [...this.games()].sort((a, b) => rank(a) - rank(b));
  });
  protected readonly premiumFilterOpts = computed((): DropdownOption[] => [
    { value: 'recent', label: 'Tus expansiones recientes' },
    ...this.filterGames().map((g) => ({ value: g.id, label: g.name })),
  ]);
  protected setPremiumFilter(v: string | null): void {
    this.filter.set((v || 'recent') as 'recent' | GameId);
  }
  private readonly recent = resource({
    loader: async () => {
      const openings = await this.collection.getOpenings(150).catch(() => []);
      const seen = new Map<string, { gameId: GameId; expansionId: string }>();
      for (const o of openings) {
        if (!seen.has(o.expansionId)) seen.set(o.expansionId, { gameId: o.gameId as GameId, expansionId: o.expansionId });
        if (seen.size >= 12) break;
      }
      return [...seen.values()];
    },
  });
  protected readonly premiumItems = resource({
    params: () => ({ filter: this.filter(), recent: this.recent.value() }),
    loader: async ({ params }): Promise<Omit<PremiumItem, 'missing'>[]> => {
      if (params.filter === 'recent') {
        const out: Omit<PremiumItem, 'missing'>[] = [];
        for (const r of params.recent ?? []) {
          const exp = await this.catalog.expansion(r.gameId, r.expansionId).catch(() => undefined);
          if (exp) out.push({ gameId: r.gameId, gameName: this.gameName(r.gameId), expansion: exp });
        }
        return out;
      }
      const game = params.filter;
      const list = [...(await this.catalog.expansions(game))].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
      return list.map((expansion) => ({ gameId: game, gameName: this.gameName(game), expansion }));
    },
  });
  /** Con cuántas te faltan (se recalcula al comprar/abrir). */
  protected readonly premiumList = computed((): PremiumItem[] => {
    const owned = this.collection.uniqueByExpansion();
    return (this.premiumItems.value() ?? []).map((i) => ({ ...i, missing: Math.max(0, i.expansion.totalCards - (owned.get(i.expansion.id) ?? 0)) }));
  });
  /** Paginador de los premium: tantas como quepan en 2 filas (3 en el móvil) de la rejilla. */
  private readonly premiumGrid = viewChild<ElementRef<HTMLElement>>('pgrid');
  private readonly gridCols = signal(2);
  protected readonly premiumPage = linkedSignal({ source: this.filter, computation: () => 0 });
  protected readonly premiumPageSize = computed(() => this.gridCols() * (this.gridCols() <= 2 ? 3 : 2));
  protected readonly premiumPages = computed(() => Math.max(1, Math.ceil(this.premiumList().length / this.premiumPageSize())));
  protected readonly premiumPageItems = computed(() => {
    const size = this.premiumPageSize();
    const page = Math.min(this.premiumPage(), this.premiumPages() - 1);
    return this.premiumList().slice(page * size, page * size + size);
  });
  protected readonly premiumPageList = computed(() => Array.from({ length: this.premiumPages() }, (_, i) => i));
  protected goPremiumPage(p: number): void {
    this.premiumPage.set(Math.max(0, Math.min(this.premiumPages() - 1, p)));
  }
  private readonly watchGrid = effect((onCleanup) => {
    const el = this.premiumGrid()?.nativeElement;
    if (!el || typeof ResizeObserver !== 'function') return;
    const measure = () => this.gridCols.set(Math.max(1, getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    onCleanup(() => ro.disconnect());
  });

  protected missingOf(expansion: Expansion): number {
    return Math.max(0, expansion.totalCards - (this.collection.uniqueByExpansion().get(expansion.id) ?? 0));
  }

  /** Tus sobres sin abrir. */
  protected readonly unopened = computed(() => SHOP_PACKS.filter((p) => this.shop.count(p.kind) > 0));

  /** Cómo conseguir polvo (ordenador). */
  protected readonly earn = [
    { l: 'Convertir repetidas', v: `${DUST_VALUE.common}–${DUST_VALUE.hyper} por carta` },
    { l: 'Vender en el mercadillo', v: 'lo que pidas' },
    { l: 'Premios del pase', v: 'polvo y comodines' },
  ];

  constructor() {
    void this.shop.load();
    const t = setInterval(() => this.now.set(Date.now()), 30000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
    // Sin destino guardado: la expansión del último sobre que abriste.
    if (!this.saved) {
      void this.collection
        .getOpenings(1)
        .then(([last]) => {
          if (last && !this.expansionId()) {
            this.gameId.set(last.gameId as GameId);
            this.expansionId.set(last.expansionId);
          }
        })
        .catch(() => undefined);
    }
  }

  protected async testDust(): Promise<void> {
    await this.collection.addDust(50000);
  }

  protected setGame(id: string): void {
    this.gameId.set(id as GameId);
    this.expansionId.set(null);
    this.remember();
  }
  protected setExpansion(id: string): void {
    this.expansionId.set(id);
    this.remember();
  }
  private remember(): void {
    try {
      localStorage.setItem(TARGET_KEY, JSON.stringify({ gameId: this.gameId(), expansionId: this.expansionId() }));
    } catch {
      /* sin almacenamiento */
    }
  }

  // ── Hoja de compra ──
  protected readonly sheet = signal<Sheet | null>(null);
  protected readonly qty = signal(1);
  protected readonly sheetPack = computed(() => {
    const s = this.sheet();
    return s ? shopPack(s.kind)! : null;
  });
  /** Expansión donde se abrirá lo que compres en la hoja. */
  protected readonly sheetExpansion = resource({
    params: () => {
      const s = this.sheet();
      return s?.expansionId ? { gameId: s.gameId, expansionId: s.expansionId } : undefined;
    },
    loader: ({ params }) => this.catalog.expansion(params.gameId, params.expansionId),
  });
  /** ¿Tiene cartas de nivel holo? Si no (Escarlata y Púrpura…), el premium lleva doble de hit en vez de holo asegurada. */
  protected readonly sheetHasHolo = resource({
    params: () => {
      const s = this.sheet();
      return s?.expansionId && s.kind === 'premium' ? { gameId: s.gameId, expansionId: s.expansionId } : undefined;
    },
    loader: async ({ params }) => {
      const adapter = this.catalog.adapter(params.gameId);
      const cards = await this.catalog.cards(params.gameId, params.expansionId);
      return cards.some((c) => adapter.rarityTier(c.rarity) === 'holo');
    },
  });
  protected readonly total = computed(() => (this.sheetPack() ? shopTotal(this.sheetPack()!.price, this.qty()) : 0));
  protected readonly discount = computed(() => Math.round(shopDiscount(this.qty()) * 100));
  protected readonly left = computed(() => this.dust() - this.total());

  protected openPremium(item: { gameId: GameId; expansion: Expansion }, qty = 1): void {
    this.openSheet({ kind: 'premium', gameId: item.gameId, expansionId: item.expansion.id }, qty);
  }
  protected openSpecial(p: ShopPack): void {
    this.openSheet({ kind: p.kind, gameId: this.gameId(), expansionId: this.target()?.id ?? null }, 1);
  }
  private openSheet(s: Sheet, qty: number): void {
    this.msg.set(null);
    this.qty.set(qty);
    this.sheet.set(s);
  }
  protected closeSheet(): void {
    if (!this.busy()) this.sheet.set(null);
  }
  protected step(d: number): void {
    this.qty.update((q) => Math.max(1, Math.min(SHOP_MAX_QTY, q + d)));
  }
  /** En la hoja de un especial: cambia el juego o la expansión donde se abrirá (y se recuerda). */
  protected sheetGame(id: string): void {
    this.setGame(id);
    this.sheet.update((s) => (s ? { ...s, gameId: id as GameId, expansionId: null } : s));
    void this.catalog.expansions(id as GameId).then((list) => {
      const newest = [...list].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))[0];
      if (newest) this.sheetExpansionPick(newest.id);
    });
  }
  protected sheetExpansionPick(id: string): void {
    this.setExpansion(id);
    this.sheet.update((s) => (s ? { ...s, expansionId: id } : s));
  }

  @HostListener('document:keydown.escape')
  protected onEsc(): void {
    this.closeSheet();
  }

  protected async buy(andOpen: boolean): Promise<void> {
    const s = this.sheet();
    const p = this.sheetPack();
    if (!s || !p || this.busy() || this.left() < 0) return;
    this.busy.set(true);
    this.msg.set(null);
    const qty = this.qty();
    try {
      await this.shop.buy(p.kind, qty);
      this.sheet.set(null);
      if (andOpen && s.expansionId) {
        void this.router.navigate(['/', s.gameId, s.expansionId, 'open'], {
          queryParams: { modo: 'tienda', sobre: p.kind, ...(qty > 1 ? { sobres: qty } : {}) },
        });
      } else {
        this.msg.set({ text: `Guardado: ${qty} ${qty === 1 ? p.name.toLowerCase() : 'sobres'} en «Tus sobres». Ábrelos cuando quieras.`, ok: true });
      }
    } catch (err) {
      this.msg.set({ text: err instanceof InsufficientDustError ? 'No tienes polvo suficiente.' : 'No se pudo comprar. Prueba otra vez.', ok: false });
    } finally {
      this.busy.set(false);
    }
  }

  /** Abre uno guardado en la expansión elegida en "Se abren en". */
  protected openSaved(p: ShopPack): void {
    const exp = this.target();
    if (!exp || this.shop.count(p.kind) < 1) return;
    this.remember();
    void this.router.navigate(['/', this.gameId(), exp.id, 'open'], { queryParams: { modo: 'tienda', sobre: p.kind } });
  }

  /** Sobres apilados en la foto (Jumbo 2, Mega 3). */
  protected stackOf(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }

  protected fmt(n: number): string {
    return n.toLocaleString('es-ES');
  }
}

function readTarget(): { gameId: string; expansionId: string | null } | null {
  try {
    const raw = localStorage.getItem(TARGET_KEY);
    return raw ? (JSON.parse(raw) as { gameId: string; expansionId: string | null }) : null;
  } catch {
    return null;
  }
}
