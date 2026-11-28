import type { SupabaseClient } from '@supabase/supabase-js';

import { IMPORTED_TO_KEY, importLocalCollection } from './local-import';
import { TcgDb } from './tcg-db';

interface RpcCall {
  fn: string;
  args: Record<string, unknown>;
}

/** Cliente falso: solo `rpc`, que devuelve lo que diga `reply`. */
function fakeClient(reply: () => { data: unknown; error: unknown }): { client: SupabaseClient; calls: RpcCall[] } {
  const calls: RpcCall[] = [];
  const client = {
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return Promise.resolve(reply());
    },
  } as unknown as SupabaseClient;
  return { client, calls };
}

describe('importLocalCollection', () => {
  let db: TcgDb;

  beforeEach(async () => {
    db = new TcgDb(`tcg-booster-test-${Math.random().toString(36).slice(2)}`);
    await db.open();
  });

  afterEach(async () => {
    await db.delete();
  });

  async function seed(): Promise<void> {
    await db.collection.bulkPut([
      { cardId: 'base1-4', gameId: 'pokemon', expansionId: 'base1', count: 2, firstObtainedAt: 1_700_000_000_000 },
      { cardId: 'base1-58', gameId: 'pokemon', expansionId: 'base1', count: 1, firstObtainedAt: 1_700_000_100_000 },
    ]);
    await db.packOpenings.add({
      gameId: 'pokemon',
      expansionId: 'base1',
      expansionName: 'Base Set',
      openedAt: 1_700_000_000_000,
      seed: 'abc',
      cards: [],
    });
  }

  it('sube cartas e histórico una sola vez y marca el dispositivo', async () => {
    await seed();
    const { client, calls } = fakeClient(() => ({ data: true, error: null }));

    const result = await importLocalCollection(client, 'user-1', db);
    expect(result).toEqual({ cards: 2, openings: 1 });
    expect(calls.length).toBe(1);
    expect(calls[0].fn).toBe('import_local_collection');
    const cards = calls[0].args['p_cards'] as { card_id: string; count: number; first_obtained_at: string }[];
    expect(cards.find((c) => c.card_id === 'base1-4')).toEqual(
      jasmine.objectContaining({ count: 2, first_obtained_at: new Date(1_700_000_000_000).toISOString() }),
    );
    expect(calls[0].args['p_device_id']).toMatch(/^[0-9a-f-]{36}$/);
    expect((await db.meta.get(IMPORTED_TO_KEY))?.value).toBe('user-1');

    // Segundo arranque (u otro usuario en el mismo móvil): no vuelve a subir nada.
    expect(await importLocalCollection(client, 'user-2', db)).toBeNull();
    expect(calls.length).toBe(1);
    // La copia local se conserva.
    expect(await db.collection.count()).toBe(2);
  });

  it('si falla no marca nada y reintenta con el mismo id de dispositivo', async () => {
    await seed();
    let fail = true;
    const { client, calls } = fakeClient(() =>
      fail ? { data: null, error: new Error('sin red') } : { data: false, error: null },
    );

    await expectAsync(importLocalCollection(client, 'user-1', db)).toBeRejected();
    expect(await db.meta.get(IMPORTED_TO_KEY)).toBeUndefined();

    fail = false;
    // El servidor ya lo tenía (false): no se cuenta como importación nueva.
    expect(await importLocalCollection(client, 'user-1', db)).toBeNull();
    expect(calls.length).toBe(2);
    expect(calls[1].args['p_device_id']).toBe(calls[0].args['p_device_id']);
    expect((await db.meta.get(IMPORTED_TO_KEY))?.value).toBe('user-1');
  });

  it('sin colección local no llama al servidor', async () => {
    const { client, calls } = fakeClient(() => ({ data: true, error: null }));
    expect(await importLocalCollection(client, 'user-1', db)).toBeNull();
    expect(calls.length).toBe(0);
  });
});
