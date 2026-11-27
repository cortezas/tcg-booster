import type { SupabaseClient } from '@supabase/supabase-js';

import { CollectionEntry, GameId, PackOpening, PulledCardRecord } from '../models';
import { CardToAdd, CollectionRepository } from './collection.repository';

interface CollectionRow {
  card_id: string;
  game_id: string;
  expansion_id: string;
  count: number;
  first_obtained_at: string;
}

interface PackOpeningRow {
  id: number;
  game_id: string;
  expansion_id: string;
  expansion_name: string;
  seed: string;
  opened_at: string;
  cards: PulledCardRecord[];
}

/**
 * Colección en Supabase (tablas de supabase/migrations).
 * PREPARADO, NO CONECTADO: no se usa salvo que environment.collectionBackend = 'supabase'.
 * El cliente se carga con import() dinámico para no engordar el bundle inicial.
 *
 * TODO(supabase):
 *  - Pantalla de login (magic link) y gestión de sesión.
 *  - Migrar la colección local de IndexedDB a Supabase en el primer login.
 *  - Vista de colecciones de amigos (las políticas RLS ya permiten leerlas).
 */
export class SupabaseCollectionRepository extends CollectionRepository {
  private clientPromise?: Promise<SupabaseClient>;

  constructor(
    private readonly url: string,
    private readonly anonKey: string,
  ) {
    super();
    if (!url || !anonKey) {
      throw new Error('Supabase no está configurado: rellena url y anonKey en environment.ts');
    }
  }

  private client(): Promise<SupabaseClient> {
    this.clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(this.url, this.anonKey),
    );
    return this.clientPromise;
  }

  private async userId(): Promise<string> {
    const { data, error } = await (await this.client()).auth.getUser();
    if (error || !data.user) throw new Error('Necesitas iniciar sesión para usar la colección online');
    return data.user.id;
  }

  async getAll(): Promise<CollectionEntry[]> {
    const db = await this.client();
    const { data, error } = await db
      .from('collections')
      .select('card_id, game_id, expansion_id, count, first_obtained_at')
      .eq('user_id', await this.userId());
    if (error) throw error;
    return (data as CollectionRow[]).map(toEntry);
  }

  async addCards(cards: readonly CardToAdd[], obtainedAt: number): Promise<CollectionEntry[]> {
    const db = await this.client();
    const { data, error } = await db.rpc('add_cards', {
      p_cards: cards.map((c) => ({
        card_id: c.cardId,
        game_id: c.gameId,
        expansion_id: c.expansionId,
        qty: 1,
      })),
      p_obtained_at: new Date(obtainedAt).toISOString(),
    });
    if (error) throw error;
    return (data as CollectionRow[]).map(toEntry);
  }

  async addOpening(opening: PackOpening): Promise<PackOpening> {
    const db = await this.client();
    const { data, error } = await db
      .from('pack_openings')
      .insert({
        game_id: opening.gameId,
        expansion_id: opening.expansionId,
        expansion_name: opening.expansionName,
        seed: opening.seed,
        opened_at: new Date(opening.openedAt).toISOString(),
        cards: opening.cards,
      })
      .select()
      .single();
    if (error) throw error;
    return toOpening(data as PackOpeningRow);
  }

  async getOpenings(limit?: number): Promise<PackOpening[]> {
    const db = await this.client();
    let query = db
      .from('pack_openings')
      .select('*')
      .eq('user_id', await this.userId())
      .order('opened_at', { ascending: false });
    if (limit) query = query.limit(limit);
    const { data, error } = await query;
    if (error) throw error;
    return (data as PackOpeningRow[]).map(toOpening);
  }

  async countOpenings(): Promise<number> {
    const db = await this.client();
    const { count, error } = await db
      .from('pack_openings')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', await this.userId());
    if (error) throw error;
    return count ?? 0;
  }

  async clear(): Promise<void> {
    const db = await this.client();
    const userId = await this.userId();
    const [a, b] = await Promise.all([
      db.from('collections').delete().eq('user_id', userId),
      db.from('pack_openings').delete().eq('user_id', userId),
    ]);
    if (a.error) throw a.error;
    if (b.error) throw b.error;
  }
}

function toEntry(row: CollectionRow): CollectionEntry {
  return {
    cardId: row.card_id,
    gameId: row.game_id as GameId,
    expansionId: row.expansion_id,
    count: row.count,
    firstObtainedAt: Date.parse(row.first_obtained_at),
  };
}

function toOpening(row: PackOpeningRow): PackOpening {
  return {
    id: row.id,
    gameId: row.game_id as GameId,
    expansionId: row.expansion_id,
    expansionName: row.expansion_name,
    seed: row.seed,
    openedAt: Date.parse(row.opened_at),
    cards: row.cards,
  };
}
