import { CRAFT_COST, DustItem, dustFor, dustPlan, EMPTY_WALLET, Wallet } from '../economy/dust';
import { CollectionEntry, GameId, PackOpening, RarityTier } from '../models';
import { CardToAdd, CollectionRepository, ContractInput, ContractRarities, CraftOptions, FreeSpinUsedError, GambleSummary, GradingInput, InsufficientDustError, nextStarCost } from './collection.repository';
import { addDays, freeIsPremium, GambleMode, GambleSpin, pickSegment, SPIN_COST, WHEELS } from '../economy/gamble';
import { madridDay } from '../economy/limits';
import { GRADING_CONFIG } from '../grading/grading-config';
import { Grading, gradingBlock, rollGrade, subgradesFor } from '../grading/grading';
import { contractFree } from '../economy/contract';
import { CardMark, MetaEntry, TcgDb } from './tcg-db';
import { ShopTarget, shopKey } from '../economy/shop';

const WALLET_KEY = 'wallet';
const SHOP_KEY = 'shop';
const GAMBLE_KEY = 'gamble-spins';
const bonusKey = (day: string) => `pack-bonus-${day}`;
const CONTRACT_FLOATS_KEY = 'contract-floats';
const GOLDEN_KEY = 'golden';
const GRADINGS_KEY = 'gradings';
const GRADING_CERT_KEY = 'grading-cert';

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

  countGamePacksToday(gameId: GameId): Promise<number> {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    return this.db.packOpenings
      .where('openedAt')
      .aboveOrEqual(midnight.getTime())
      .filter((o) => o.kind !== 'daily' && o.gameId === gameId)
      .count();
  }

  async clear(): Promise<void> {
    await this.db.transaction('rw', this.db.collection, this.db.packOpenings, this.db.meta, async () => {
      await this.db.collection.clear();
      await this.db.packOpenings.clear();
      await this.db.meta.delete(WALLET_KEY);
      await this.db.meta.delete(GRADINGS_KEY);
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

  buyShopPack(kind: string, cost: number, target?: ShopTarget | null): Promise<Wallet> {
    return this.buyShopPacks(kind, 1, cost, target);
  }

  buyShopPacks(kind: string, qty: number, cost: number, target?: ShopTarget | null): Promise<Wallet> {
    const key = shopKey(kind, target);
    return this.db.transaction('rw', this.db.meta, async () => {
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      if (wallet.dust < cost) throw new InsufficientDustError();
      const inv = readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
      inv[key] = (inv[key] ?? 0) + qty;
      wallet.dust -= cost;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      await this.db.meta.put({ key: SHOP_KEY, value: JSON.stringify(inv) });
      return wallet;
    });
  }

  useShopPack(kind: string, target?: ShopTarget | null): Promise<boolean> {
    const key = shopKey(kind, target);
    return this.db.transaction('rw', this.db.meta, async () => {
      const inv = readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
      if ((inv[key] ?? 0) < 1) return false;
      inv[key] -= 1;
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

  // ── Tasación (local: la nota se sortea aquí al mandarla y se esconde hasta que está lista) ──
  private async readGradings(): Promise<Grading[]> {
    return readJson<Grading[]>(await this.db.meta.get(GRADINGS_KEY), []);
  }

  /** Lo que se enseña: sin la nota mientras no está lista (igual que el servidor). */
  private shown(g: Grading): Grading {
    if (Date.now() >= g.readyAt) return g;
    const { grade: _g, subgrades: _s, ...rest } = g;
    return rest;
  }

  async getGradings(): Promise<Grading[]> {
    return (await this.readGradings()).sort((a, b) => b.createdAt - a.createdAt).map((g) => this.shown(g));
  }

  startGrading(input: GradingInput): Promise<{ wallet: Wallet; grading: Grading }> {
    return this.db.transaction('rw', this.db.collection, this.db.meta, async () => {
      const e = await this.db.collection.get(input.cardId);
      const block = gradingBlock(input.gameId, e?.count ?? 0, GRADING_CONFIG);
      if (block || !e) throw new Error(block ?? 'No tienes esa carta');
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      if (wallet.dust < input.price) throw new InsufficientDustError();
      const count = e.count - 1;
      await this.db.collection.put({ ...e, count, reverseCount: Math.min(e.reverseCount ?? 0, count) });
      wallet.dust -= input.price;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      const cert = readJson<number>(await this.db.meta.get(GRADING_CERT_KEY), 10_000_000) + 1;
      await this.db.meta.put({ key: GRADING_CERT_KEY, value: JSON.stringify(cert) });
      const now = Date.now();
      const grade = rollGrade(GRADING_CONFIG.odds);
      const grading: Grading = {
        id: `${now}-${cert}`,
        cardId: input.cardId,
        gameId: input.gameId,
        expansionId: input.expansionId,
        cert: String(cert),
        express: input.express,
        price: input.express ? input.price / GRADING_CONFIG.expressFactor : input.price,
        createdAt: now,
        readyAt: input.express ? now : now + GRADING_CONFIG.minutes * 60_000,
        grade,
        subgrades: subgradesFor(grade),
      };
      await this.db.meta.put({ key: GRADINGS_KEY, value: JSON.stringify([...(await this.readGradings()), grading]) });
      return { wallet, grading: this.shown(grading) };
    });
  }

  rushGrading(id: string): Promise<{ wallet: Wallet; grading: Grading }> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const list = await this.readGradings();
      const g = list.find((x) => x.id === id);
      if (!g) throw new Error('No existe esa tasación');
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      if (Date.now() >= g.readyAt) return { wallet, grading: this.shown(g) };
      if (wallet.dust < g.price) throw new InsufficientDustError();
      wallet.dust -= g.price;
      g.readyAt = Date.now();
      g.express = true;
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      await this.db.meta.put({ key: GRADINGS_KEY, value: JSON.stringify(list) });
      return { wallet, grading: this.shown(g) };
    });
  }

  revealGrading(id: string): Promise<Grading> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const list = await this.readGradings();
      const g = list.find((x) => x.id === id);
      if (!g || Date.now() < g.readyAt) throw new Error('Aún no está lista');
      g.revealedAt ??= Date.now();
      await this.db.meta.put({ key: GRADINGS_KEY, value: JSON.stringify(list) });
      return g;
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

  tradeUp(consume: readonly ContractInput[], output: CardToAdd, _rarities: ContractRarities, float?: number): Promise<CollectionEntry[]> {
    return this.db.transaction('rw', this.db.collection, this.db.meta, async () => {
      const entries = new Map<string, CollectionEntry>();
      for (const item of consume) {
        const e = await this.db.collection.get(item.cardId);
        const free = contractFree(e?.count ?? 0, e?.reverseCount ?? 0);
        if (!e || item.normal < 0 || item.reverse < 0 || item.normal > free.normal || item.reverse > free.reverse) {
          throw new Error('Ya no tienes esas copias libres.');
        }
        const updated = { ...e, count: e.count - item.normal - item.reverse, reverseCount: (e.reverseCount ?? 0) - item.reverse };
        await this.db.collection.put(updated);
        entries.set(e.cardId, updated);
      }
      const existing = entries.get(output.cardId) ?? (await this.db.collection.get(output.cardId));
      const entry: CollectionEntry = existing
        ? { ...existing, count: existing.count + 1, reverseCount: (existing.reverseCount ?? 0) + (output.reverse ? 1 : 0) }
        : { cardId: output.cardId, gameId: output.gameId, expansionId: output.expansionId, count: 1, reverseCount: output.reverse ? 1 : 0, firstObtainedAt: Date.now() };
      await this.db.collection.put(entry);
      entries.set(entry.cardId, entry);
      if (typeof float === 'number') {
        const floats = readJson<Record<string, number>>(await this.db.meta.get(CONTRACT_FLOATS_KEY), {});
        floats[output.cardId] = Math.min(floats[output.cardId] ?? 1, float);
        await this.db.meta.put({ key: CONTRACT_FLOATS_KEY, value: JSON.stringify(floats) });
      }
      return [...entries.values()];
    });
  }

  async getContractFloats(): Promise<Record<string, number>> {
    return readJson<Record<string, number>>(await this.db.meta.get(CONTRACT_FLOATS_KEY), {});
  }

  // ── Ruleta (solo en este dispositivo: modo demo / sin cuenta) ──
  override async packBonusToday(): Promise<number> {
    return readJson<number>(await this.db.meta.get(bonusKey(madridDay())), 0);
  }

  async gambleSummary(sinceMs: number): Promise<GambleSummary> {
    const all = readJson<GambleSpin[]>(await this.db.meta.get(GAMBLE_KEY), []);
    const day = madridDay();
    const from = addDays(day, -13);
    return {
      day,
      freeUsed: all.some((sp) => sp.mode === 'gratis' && sp.day === day),
      days: [...new Set(all.filter((sp) => sp.day >= from).map((sp) => sp.day))],
      levels: all.filter((sp) => sp.at >= sinceMs).reduce((n, sp) => n + (WHEELS[sp.wheel][sp.seg]?.reward.levels ?? 0), 0),
      recent: [...all].sort((a, b) => b.at - a.at).slice(0, 20),
    };
  }

  gambleSpin(mode: GambleMode, qty: 1 | 5): Promise<{ spins: GambleSpin[]; dust: number }> {
    return this.db.transaction('rw', this.db.meta, async () => {
      const day = madridDay();
      const all = readJson<GambleSpin[]>(await this.db.meta.get(GAMBLE_KEY), []);
      const wallet = readWallet(await this.db.meta.get(WALLET_KEY));
      let wheel: 'normal' | 'premium' = mode === 'premium' ? 'premium' : 'normal';
      if (mode === 'gratis') {
        if (qty !== 1) throw new Error('Tirada no válida');
        if (all.some((sp) => sp.mode === 'gratis' && sp.day === day)) throw new FreeSpinUsedError();
        if (freeIsPremium(new Set(all.map((sp) => sp.day)), day)) wheel = 'premium';
      } else {
        const cost = SPIN_COST[mode] * qty;
        if (wallet.dust < cost) throw new InsufficientDustError();
        wallet.dust -= cost;
      }
      const inv = readJson<Record<string, number>>(await this.db.meta.get(SHOP_KEY), {});
      let bonus = readJson<number>(await this.db.meta.get(bonusKey(day)), 0);
      const spins: GambleSpin[] = [];
      for (let i = 0; i < qty; i++) {
        const seg = pickSegment(WHEELS[wheel], Math.random());
        const r = WHEELS[wheel][seg].reward;
        if (r.dust) wallet.dust += r.dust;
        if (r.pack) inv[r.pack] = (inv[r.pack] ?? 0) + 1;
        if (r.bonus) bonus = Math.min(100_000, bonus + r.bonus);
        const at = Date.now() + i;
        spins.push({ id: `l${at}-${i}`, day, mode, wheel, seg, at });
      }
      await this.db.meta.put({ key: WALLET_KEY, value: JSON.stringify(wallet) });
      await this.db.meta.put({ key: SHOP_KEY, value: JSON.stringify(inv) });
      await this.db.meta.put({ key: bonusKey(day), value: JSON.stringify(bonus) });
      await this.db.meta.put({ key: GAMBLE_KEY, value: JSON.stringify([...all, ...spins].slice(-2000)) });
      return { spins, dust: wallet.dust };
    });
  }
}
