import { Injectable, inject, signal } from '@angular/core';

import { CollectionRepository } from '../collection/collection.repository';
import { CollectionService } from '../collection/collection.service';
import { ShopKind, shopPack, shopTotal, SHOP_MAX_QTY } from './shop';

/**
 * Tienda de sobres: compra con polvo (en Supabase la hace `shop_buy`, con el precio del servidor) e inventario de
 * sobres sin abrir. El sobre se gasta al empezar a rasgarlo (`use`), como los del pase.
 */
@Injectable({ providedIn: 'root' })
export class ShopService {
  private readonly repo = inject(CollectionRepository);
  private readonly collection = inject(CollectionService);

  readonly inventory = signal<Readonly<Record<string, number>>>({});
  readonly loaded = signal(false);

  async load(): Promise<void> {
    try {
      this.inventory.set(await this.repo.getShopInventory());
    } catch (err) {
      console.warn('No se pudo leer el inventario de la tienda', err);
    } finally {
      this.loaded.set(true);
    }
  }

  count(kind: ShopKind | string): number {
    return this.inventory()[kind] ?? 0;
  }

  /** Compra `qty` sobres (1-20) con el descuento por cantidad (`shopTotal`). */
  async buy(kind: ShopKind, qty = 1): Promise<void> {
    const pack = shopPack(kind);
    if (!pack || qty < 1 || qty > SHOP_MAX_QTY) throw new Error('Compra no válida');
    const wallet =
      qty === 1 ? await this.repo.buyShopPack(kind, pack.price) : await this.repo.buyShopPacks(kind, qty, shopTotal(pack.price, qty));
    this.collection.setWallet(wallet);
    this.inventory.update((inv) => ({ ...inv, [kind]: (inv[kind] ?? 0) + qty }));
  }

  /** Gasta uno del inventario. false si no quedaba. */
  async use(kind: ShopKind | string): Promise<boolean> {
    if (this.count(kind) < 1) return false;
    const ok = await this.repo.useShopPack(kind);
    if (ok) this.inventory.update((inv) => ({ ...inv, [kind]: Math.max(0, (inv[kind] ?? 0) - 1) }));
    return ok;
  }
}
