import { Injectable, inject, signal } from '@angular/core';

import { CollectionRepository } from '../collection/collection.repository';
import { CollectionService } from '../collection/collection.service';
import { CardValuesService } from './card-values.service';
import { ShopKind, ShopTarget, shopKey, shopPack, shopTotal, SHOP_MAX_QTY } from './shop';

/**
 * Tienda de sobres: compra con polvo (en Supabase la hace `shop_buy`, con el precio del servidor) e inventario de
 * sobres sin abrir. El sobre se gasta al empezar a rasgarlo (`use`), como los del pase.
 */
@Injectable({ providedIn: 'root' })
export class ShopService {
  private readonly repo = inject(CollectionRepository);
  private readonly collection = inject(CollectionService);
  private readonly values = inject(CardValuesService);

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

  /**
   * Cuántos quedan de ese tipo (los de Hit, Mega, Dorado y Leyenda, los comprados para esa expansión más los que valen
   * para cualquiera, como los premios de la ruleta).
   */
  count(kind: ShopKind | string, target?: ShopTarget | null): number {
    const key = shopKey(kind, target);
    const inv = this.inventory();
    return (inv[key] ?? 0) + (key !== kind ? (inv[kind] ?? 0) : 0);
  }

  /** Total de `qty` sobres en esa expansión, con el descuento por cantidad. */
  total(kind: ShopKind | string, qty: number, target?: ShopTarget | null): number {
    return shopTotal(this.values.shopPrice(kind, target), qty);
  }

  /**
   * Compra `qty` sobres (1-20) con el descuento por cantidad (`shopTotal`). `target`: la expansión donde se abrirán (Hit,
   * Mega, Dorado y Leyenda cuestan lo de esa expansión y solo se abren en ella).
   */
  async buy(kind: ShopKind, qty = 1, target?: ShopTarget | null): Promise<void> {
    const pack = shopPack(kind);
    if (!pack || qty < 1 || qty > SHOP_MAX_QTY) throw new Error('Compra no válida');
    const cost = this.total(kind, qty, target);
    const wallet = qty === 1 ? await this.repo.buyShopPack(kind, cost, target) : await this.repo.buyShopPacks(kind, qty, cost, target);
    this.collection.setWallet(wallet);
    const key = shopKey(kind, target);
    this.inventory.update((inv) => ({ ...inv, [key]: (inv[key] ?? 0) + qty }));
  }

  /** Vuelve a leer el inventario (p. ej. tras ganar sobres en la ruleta). */
  async reload(): Promise<void> {
    this.inventory.set(await this.repo.getShopInventory());
  }

  /** Gasta uno del inventario. false si no quedaba. */
  async use(kind: ShopKind | string, target?: ShopTarget | null): Promise<boolean> {
    if (this.count(kind, target) < 1) return false;
    // Primero el comprado para esa expansión y, si no hay, uno de cualquiera (igual que `shop_use` en el servidor).
    const own = shopKey(kind, target);
    const key = (this.inventory()[own] ?? 0) > 0 ? own : kind;
    const ok = await this.repo.useShopPack(kind, key === own ? target : null);
    if (ok) this.inventory.update((inv) => ({ ...inv, [key]: Math.max(0, (inv[key] ?? 0) - 1) }));
    return ok;
  }
}
