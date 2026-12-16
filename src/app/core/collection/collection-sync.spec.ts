import { FULL_SYNC_EVERY_MS, SyncRow, SyncSnapshot, changesSince, maxUpdatedOf, mergeRows, needsFullSync } from './collection-sync';

const row = (id: string, count: number, updated?: string): SyncRow => ({
  card_id: id,
  game_id: 'pokemon',
  expansion_id: 'sv1',
  count,
  first_obtained_at: '2026-12-01T00:00:00Z',
  ...(updated ? { updated_at: updated } : {}),
});

describe('collection-sync', () => {
  const snap: SyncSnapshot = {
    uid: 'u',
    rows: [row('a', 1, '2026-12-10T10:00:00Z'), row('b', 2, '2026-12-11T10:00:00Z')],
    maxUpdated: '2026-12-11T10:00:00Z',
    fullAt: 1_000,
  };

  it('baja entera sin copia, sin updated_at o con la copia de hace más de un día', () => {
    expect(needsFullSync(null, 5_000)).toBeTrue();
    expect(needsFullSync({ ...snap, maxUpdated: null }, 5_000)).toBeTrue();
    expect(needsFullSync(snap, 1_000 + FULL_SYNC_EVERY_MS + 1)).toBeTrue();
    expect(needsFullSync(snap, 5_000)).toBeFalse();
  });

  it('pide los cambios con 5 minutos de margen', () => {
    expect(changesSince(snap)).toBe('2026-12-11T09:55:00.000Z');
  });

  it('mezcla los cambios por carta y avanza la última hora vista', () => {
    const next = mergeRows(snap, [row('b', 0, '2026-12-12T10:00:00Z'), row('c', 1, '2026-12-12T09:00:00Z')]);
    expect(next.rows.map((r) => [r.card_id, r.count])).toEqual([
      ['a', 1],
      ['b', 0],
      ['c', 1],
    ]);
    expect(next.maxUpdated).toBe('2026-12-12T10:00:00Z');
    expect(next.fullAt).toBe(snap.fullAt);
  });

  it('sin cambios devuelve la misma copia (no se reescribe)', () => {
    expect(mergeRows(snap, [])).toBe(snap);
  });

  it('una fila repetida del margen no retrocede la última hora vista', () => {
    expect(maxUpdatedOf([row('a', 1, '2026-12-09T00:00:00Z')], snap.maxUpdated)).toBe(snap.maxUpdated);
  });
});
