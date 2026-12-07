import { ActivityItem } from '../../core/social/social.service';
import { Duel } from '../../core/social/extras.service';
import { Trade } from '../../core/social/trade.service';
import { buildFeed, deltaText, filterFeed, isOnline, rankDeltas } from './social-feed';

const me = { id: 'me', username: 'raul' };
const marta = { id: 'm', username: 'marta' };

function pull(id: number, at: number): ActivityItem {
  return {
    id,
    user: marta,
    gameId: 'pokemon',
    expansionId: 'sv1',
    expansionName: 'SV',
    openedAt: at,
    card: { cardId: 'c', name: 'C', rarity: 'Rare Holo', tier: 'holo', reverse: false, isNew: true, imageSmall: '' },
    extraHits: 0,
  };
}

function trade(id: number, to: string, status: Trade['status'], at: number): Trade {
  return { id, from: marta, to: { id: to, username: to }, status, offer: [], request: [], createdAt: at, resolvedAt: null };
}

function duel(id: number, opponent: string, opponentScore: number | null, at: number): Duel {
  return {
    id,
    challenger: marta,
    opponent: { id: opponent, username: opponent },
    gameId: 'pokemon',
    expansionId: 'sv1',
    expansionName: 'SV',
    status: 'pending',
    challengerScore: 3,
    opponentScore,
    challengerOpening: 1,
    opponentOpening: null,
    createdAt: at,
  };
}

describe('social-feed', () => {
  it('mezcla tiradas, cambios y duelos que te tocan, del más reciente al más antiguo', () => {
    const feed = buildFeed(
      [pull(1, 100), pull(2, 300)],
      [],
      [trade(1, 'me', 'pending', 200), trade(2, 'otro', 'pending', 400), trade(3, 'me', 'accepted', 500)],
      [duel(1, 'me', null, 250), duel(2, 'me', 5, 600), duel(3, 'otro', null, 700)],
      me.id,
    );
    expect(feed.map((f) => f.key)).toEqual(['p2', 'd1', 't1', 'p1']);
    expect(filterFeed(feed, 'pull').map((f) => f.key)).toEqual(['p2', 'p1']);
  });

  it('mete los 9 y 10 tasados en su sitio y se filtran con «Tasadas»', () => {
    const g = { id: '7', user: marta, cardId: 'c', gameId: 'pokemon', expansionId: 'sv1', name: 'C', rarity: 'Rare', tier: 'rare' as const, imageSmall: '', expansionName: 'SV', grade: 10, cert: '10000001', revealedAt: 200 };
    const feed = buildFeed([pull(1, 100), pull(2, 300)], [], [], [], me.id, [g]);
    expect(feed.map((f) => f.key)).toEqual(['p2', 's7', 'p1']);
    expect(filterFeed(feed, 'graded').map((f) => f.key)).toEqual(['s7']);
  });

  it('en línea solo si abrió un sobre hace menos de 10 minutos', () => {
    expect(isOnline(null, 1e9)).toBeFalse();
    expect(isOnline(1e9 - 60_000, 1e9)).toBeTrue();
    expect(isOnline(1e9 - 11 * 60_000, 1e9)).toBeFalse();
  });

  it('compara el ranking con el último día visto', () => {
    const first = rankDeltas(undefined, ['a', 'b', 'c'], '2026-12-01');
    expect(first.deltas.get('a')).toBeNull();
    // Mismo día: sigue sin base.
    const same = rankDeltas(first.next, ['b', 'a', 'c'], '2026-12-01');
    expect(same.deltas.get('b')).toBeNull();
    // Día siguiente: se compara con lo último del día anterior.
    const next = rankDeltas(same.next, ['c', 'b', 'a', 'd'], '2026-12-02');
    expect(next.deltas.get('c')).toBe(2);
    expect(next.deltas.get('b')).toBe(-1);
    expect(next.deltas.get('a')).toBe(-1);
    expect(next.deltas.get('d')).toBeNull();
    // Más tarde ese mismo día se mantiene la misma base.
    const later = rankDeltas(next.next, ['a', 'b', 'c', 'd'], '2026-12-02');
    expect(later.deltas.get('a')).toBe(1);
    expect(deltaText(2)).toBe('+2');
    expect(deltaText(-1)).toBe('−1');
    expect(deltaText(0)).toBe('=');
    expect(deltaText(null)).toBe('');
  });
});
