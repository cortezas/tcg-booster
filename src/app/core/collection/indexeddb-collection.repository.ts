import { CollectionEntry, PackOpening } from '../models';
import { CardToAdd, CollectionRepository } from './collection.repository';
import { TcgDb } from './tcg-db';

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
        if (entry) entry.count++;
        else byId.set(card.cardId, { ...card, count: 1, firstObtainedAt: obtainedAt });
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

  countOpenings(): Promise<number> {
    return this.db.packOpenings.count();
  }

  async clear(): Promise<void> {
    await this.db.transaction('rw', this.db.collection, this.db.packOpenings, async () => {
      await this.db.collection.clear();
      await this.db.packOpenings.clear();
    });
  }
}
