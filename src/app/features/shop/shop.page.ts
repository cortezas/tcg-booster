import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { InsufficientDustError } from '../../core/collection/collection.repository';
import { CollectionService } from '../../core/collection/collection.service';
import { isDemoMode } from '../../core/config/demo-mode';
import { CatalogService } from '../../core/data/catalog.service';
import { Expansion, GameId } from '../../core/models';
import { coverCard } from '../../core/pack/pack-art';
import { SHOP_PACKS, ShopKind, ShopPack } from '../../core/economy/shop';
import { ShopService } from '../../core/economy/shop.service';

const TARGET_KEY = 'tb-shop-target';

/**
 * Tienda de sobres (`/tienda`): sobres especiales que se pagan con polvo (Jumbo, Potenciado, con Hit, Mega, Dorado,
 * Leyenda). Se compran para una expansión y se guardan en el inventario hasta abrirlos (`?modo=tienda&sobre=…`).
 * Cada oferta lleva su botón (con confirmación) y, si tienes alguno guardado, "Abrir".
 */
@Component({
  selector: 'app-shop-page',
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

  protected readonly packs = SHOP_PACKS;
  /** Modo demo: botón de polvo de prueba para probar la tienda sin cuenta (no existe con cuenta). */
  protected readonly demo = isDemoMode();
  protected readonly busy = signal(false);
  protected readonly msg = signal<{ text: string; ok: boolean } | null>(null);
  /** Destello en la oferta recién comprada. */
  protected readonly bought = signal<{ kind: ShopKind; key: number } | null>(null);
  /** Oferta esperando el segundo toque ("¿Seguro?"). */
  protected readonly confirming = signal<ShopKind | null>(null);
  private confirmTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly games = computed(() =>
    this.catalog.games.filter((g) => g.enabled && (!g.adminOnly || this.auth.isAdmin())),
  );

  private readonly saved = readTarget();
  protected readonly gameId = signal<GameId>((this.saved?.gameId as GameId) ?? 'pokemon');
  protected readonly expansionId = signal<string | null>(this.saved?.expansionId ?? null);

  protected readonly expansions = resource({
    params: () => this.gameId(),
    loader: async ({ params }) => {
      const list = await this.catalog.expansions(params);
      // De la más nueva a la más vieja.
      return [...list].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
    },
  });

  protected readonly expansion = computed((): Expansion | null => {
    const list = this.expansions.value() ?? [];
    return list.find((e) => e.id === this.expansionId()) ?? list[0] ?? null;
  });

  /** Ilustración de los sobres: la carta de portada de la expansión (como el sobre al abrirlo). */
  private readonly cover = resource({
    params: () => {
      const e = this.expansion();
      return e ? { gameId: this.gameId(), id: e.id } : undefined;
    },
    loader: async ({ params }) => {
      const cards = await this.catalog.cards(params.gameId, params.id);
      const c = coverCard(cards, (r) => this.catalog.adapter(params.gameId).rarityTier(r), params.id);
      return c?.imageLarge || c?.imageSmall || null;
    },
  });
  protected readonly art = computed(() => this.cover.value() ?? this.expansion()?.coverUrl ?? null);

  protected readonly dust = computed(() => this.collection.wallet().dust);

  constructor() {
    void this.shop.load();
    // Si no había destino guardado: la expansión del último sobre que abriste.
    if (!this.saved) {
      void this.collection
        .getOpenings(1)
        .then((list) => {
          const last = list[0];
          if (last && !this.expansionId()) {
            this.gameId.set(last.gameId as GameId);
            this.expansionId.set(last.expansionId);
          }
        })
        .catch(() => undefined);
    }
  }

  protected fan(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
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
      /* sin almacenamiento: no pasa nada */
    }
  }

  /** Primer toque: pide confirmación (se cancela sola a los 4 s). */
  protected ask(p: ShopPack): void {
    this.msg.set(null);
    this.confirming.set(p.kind);
    if (this.confirmTimer) clearTimeout(this.confirmTimer);
    this.confirmTimer = setTimeout(() => this.confirming() === p.kind && !this.busy() && this.confirming.set(null), 4000);
  }

  protected async buy(p: ShopPack): Promise<void> {
    if (this.busy()) return;
    if (this.dust() < p.price) {
      this.msg.set({ text: `Te faltan ${(p.price - this.dust()).toLocaleString('es-ES')} de polvo.`, ok: false });
      this.confirming.set(null);
      return;
    }
    this.busy.set(true);
    this.msg.set(null);
    try {
      await this.shop.buy(p.kind);
      this.bought.set({ kind: p.kind, key: Date.now() });
      this.msg.set({ text: `¡${p.name} comprado! Lo tienes guardado: pulsa «Abrir» cuando quieras.`, ok: true });
    } catch (err) {
      this.msg.set({
        text: err instanceof InsufficientDustError ? 'No tienes polvo suficiente.' : 'No se pudo comprar. Prueba otra vez.',
        ok: false,
      });
    } finally {
      this.busy.set(false);
      this.confirming.set(null);
    }
  }

  protected open(p: ShopPack): void {
    const exp = this.expansion();
    if (!exp || this.shop.count(p.kind) < 1) return;
    this.remember();
    void this.router.navigate(['/', this.gameId(), exp.id, 'open'], { queryParams: { modo: 'tienda', sobre: p.kind } });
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
