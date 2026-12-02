import { CRAFT_COST, DustItem, dustFor, dustPlan, EMPTY_WALLET, Wallet } from '../economy/dust';
import { CollectionEntry, PackOpening, RarityTier } from '../models';
import { CardToAdd, CollectionRepository, CraftOptions, InsufficientDustError, nextStarCost } from './collection.repository';
import { CardMark, MetaEntry, TcgDb } from './tcg-db';

const WALLET_KEY = 'wallet';
const SHOP_KEY = 'shop';
const GOLDEN_KEY = 'golden';

function readGolden(row: MetaEntry | undefined): Record<string, number> {
  const raw = readJson<unknown>(row, {});
  if (Array.isArray(raw)) return Object.fromEntries(raw.map((id) => [String(id), 1]));
  return raw && typeof raw === 'object' ? (raw as Record<string, number>) : {};
}

function readJson<T>(entry: MetaEntry | undefined, fallback: T): T {
  try {
    return entry ? (JSON.parse(entry.value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readWallet(entry: MetaEntry | undefined): Wallet {
  try {
    return entry ? { ...EMPTY_WALLET, ...(JSON.parse(entry.value) as Partial<Wallet>) } : { ...EMPTY_WALLET };
  } catch {
    return { ...EMPTY_WALLET };
  }
}

export class IndexedDbCollectionRepository extends CollectionRepository {
  constructor(private readonly db: TcgDb = new TcgDb()) {
    super();
  }

  getAll(): Promise<CollectionEntry[]> {
    return this.db.collection.toArray();
  }

  addCards(cards: readonly CardToAdd[], obtainedAt: number): Promise<CollectionEntry[]> {
    return this.db.transaction('rw', this.db.collection, async () => {
      const ids = [...new Set(cards.map((c) => c.cardId))];
      const existing = await this.db.collection.bulkGet(ids);
      const byId = new Map<string, CollectionEntry>();
      existing.forEach((e) => e && byId.set(e.cardId, { ...e }));

      for (const card of cards) {
        const entry = byId.get(card.cardId);
        const rev = card.reverse ? 1 : 0;
        if (entry) {
          entry.count++;
          entry.reverseCount = (entry.reverseCount ?? 0) + rev;
        } else {
          byId.set(card.cardId, {
            cardId: card.cardId,
            gameId: card.gameId,
            expansionId: card.expansionId,
            count: 1,
            reverseCount: rev,
            firstObtainedAt: obtainedAt,
          });
        }
      }
      const updated = [...byId.values()];
      await this.db.collection.bulkPut(updated);
      return updated;
    });
  }

  async addOpening(opening: PackOpening): Promise<PackOpening> {
    const { id: _ignored, ...data } = opening;
    const id = await this.db.packOpenings.add(data as PackOpening);
    return { ...data, id };
  }

  getOpenings(limit?: number): Promise<PackOpening[]> {
    const query = this.db.packOpenings.orderBy('openedAt').reverse();
    return (limit ? query.limit(limit) : query).toArray();
  }

  async getOpeningsSince(since: number): Promise<PackOpening[]> {
    return (await this.db.packOpenings.where('openedAt').aboveOrEqual(since).toArray()).sort((a, b) => b.openedAt - a.openedAt);
  }

  addDust(amount: number): Promise<Wallet> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      wallet.dust += Math.max(0, amount);
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      return wallet;
    });
  }

  async hasDaily(day: string): Promise<boolean> {
    return (await this.db.packOpenings.filter((o) => o.dailyDay === day).count()) > 0;
  }

  countOpenings(): Promise<number> {
    return this.db.packOpenings.count();
  }

  countPacksToday(): Promise<number> {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    return this.db.packOpenings.where('openedAt').aboveOrEqual(midnight.getTime()).filter((o) => o.kind !== 'daily').count();
  }

  async clear(): Promise<void> {
    await this.db.transaction('rw', this.db.collection, this.db.packOpenings, this.db.meta, async () => {
      await this.db.collection.clear();
      await this.db.packOpenings.clear();
      await this.db.meta.delete(WALLET_KEY);
    });
  }

  getMarks(): Promise<CardMark[]> {
    return this.db.marks.toArray();
  }

  async setMark(mark: CardMark, on: boolean): Promise<void> {
    if (on) await this.db.marks.put(mark);
    else await this.db.marks.delete([mark.cardId, mark.kind]);
  }

  async getWallet(): Promise<Wallet> {
    return readWallet(await this.db.meta.get(WALLET_KEY));
  }

  dustDuplicates(items: readonly DustItem[]): Promise<{ wallet: Wallet; entries: CollectionEntry[] }> {
    return this.db.transaction('rw', this.db.collection, this.db.meta, async () => {
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      const entries: CollectionEntry[] = [];
      for (const item of items) {
        const e = await this.db.collection.get(item.cardId);
        if (!e || e.count <= 1 || item.qty <= 0) continue;
        const plan = dustPlan(e.count, e.reverseCount ?? 0, item.qty);
        if (plan.normal + plan.reverse === 0) continue;
        const updated = {
          ...e,
          count: e.count - plan.normal - plan.reverse,
          reverseCount: (e.reverseCount ?? 0) - plan.reverse,
        };
        await this.db.collection.put(updated);
        entries.push(updated);
        wallet.dust += dustFor(item.tier, plan, item.value);
        wallet.dusted += plan.normal + plan.reverse;
      }
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      return { wallet, entries };
    });
  }

  async getShopInventory(): Promise<Record<string, number>> {
    return readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
  }

  buyShopPack(kind: string, cost: number): Promise<Wallet> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      if (wallet.dust < cost) throw new InsufficientDustError();
      const inv = readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
      inv[kind] = (inv[kind] ?? 0) + 1;
      wallet.dust -= cost;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      await this.db.meta.put({ key: SHOP_KEY, value: JSON.stringify(inv) });
      return wallet;
    });
  }

  buyShopPacks(kind: string, qty: number, cost: number): Promise<Wallet> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      if (wallet.dust < cost) throw new InsufficientDustError();
      const inv = readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
      inv[kind] = (inv[kind] ?? 0) + qty;
      wallet.dust -= cost;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      await this.db.meta.put({ key: SHOP_KEY, value: JSON.stringify(inv) });
      return wallet;
    });
  }

  useShopPack(kind: string): Promise<boolean> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const inv = readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
      if ((inv[kind] ?? 0) < 1) return false;
      inv[kind] -= 1;
      await this.db.meta.put({ key: SHOP_KEY, value: JSON.stringify(inv) });
      return true;
    });
  }

  async getSeasonElite(season: string): Promise<boolean> {
    return readJson<boolean>(await this.db.meta.get(`season-elite-${season}`), false);
  }

  buySeasonElite(season: string, price: number): Promise<Wallet> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const key = `season-elite-${season}`;
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      if (readJson<boolean>(await this.db.meta.get(key), false)) return wallet;
      if (wallet.dust < price) throw new InsufficientDustError();
      wallet.dust -= price;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      await this.db.meta.put({ key, value: JSON.stringify(true) });
      return wallet;
    });
  }

  /** Antes se guardaba una lista de ids (1 estrella); ahora id → estrellas. Lee los dos formatos. */
  async getGolden(): Promise<Record<string, number>> {
    return readGolden(await this.db.meta.get(GOLDEN_KEY));
  }

  fuseGolden(cardId: string): Promise<CollectionEntry> {
    return this.db.transaction('rw', this.db.collection, this.db.meta, async () => {
      const e = await this.db.collection.get(cardId);
      const golden = readGolden(await this.db.meta.get(GOLDEN_KEY));
      const stars = golden[cardId] ?? 0;
      const cost = nextStarCost(stars);
      if (cost === null) throw new Error('Esta carta ya tiene el nivel máximo');
      if (!e || e.count < cost) throw new Error(`Hacen falta ${cost} copias`);
      const count = e.count - (cost - 1);
      const updated: CollectionEntry = { ...e, count, reverseCount: Math.min(e.reverseCount ?? 0, count) };
      await this.db.collection.put(updated);
      await this.db.meta.put({ key: GOLDEN_KEY, value: JSON.stringify({ ...golden, [cardId]: stars + 1 }) });
      return updated;
    });
  }

  craft(card: CardToAdd, tier: RarityTier, opts: CraftOptions = {}): Promise<{ wallet: Wallet; entry: CollectionEntry }> {
    return this.db.transaction('rw', this.db.collection, this.db.meta, async () => {
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      const cost = opts.cost ?? CRAFT_COST[tier];
      if (wallet.dust < cost) throw new InsufficientDustError();
      const existing = await this.db.collection.get(card.cardId);
      const entry: CollectionEntry = existing
        ? { ...existing, count: existing.count + 1 }
        : { ...card, count: 1, firstObtainedAt: Date.now() };
      await this.db.collection.put(entry);
      wallet.dust -= cost;
      wallet.crafted += 1;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      return { wallet, entry };
    });
  }
}
