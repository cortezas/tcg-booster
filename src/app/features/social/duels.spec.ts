import { Duel } from '../../core/social/extras.service';
import { bestCard, duelGroups, duelistMedal, duelRecord, duelScore } from './duels';

const ME = 'me';
let id = 0;
const duel = (o: Partial<Duel> & { mineFirst?: boolean }): Duel => ({
  id: ++id,
  challenger: { id: ME, username: 'tú' },
  opponent: { id: 'n', username: 'nora' },
  gameId: 'pokemon',
  expansionId: 'sv1',
  expansionName: 'Escarlata',
  status: 'pending',
  challengerScore: null,
  opponentScore: null,
  challengerOpening: null,
  opponentOpening: null,
  createdAt: id * 1000,
  ...o,
});
const theyChallenge = { challenger: { id: 'i', username: 'iker' }, opponent: { id: ME, username: 'tú' } };

describe('duelos', () => {
  it('agrupa retos, en curso y terminados', () => {
    const g = duelGroups(
      [
        duel({ ...theyChallenge, challengerScore: 900 }),
        duel({ challengerScore: 500 }),
        duel({}),
        duel({ ...theyChallenge, challengerScore: 900, opponentScore: 400 }),
        duel({ status: 'done', challengerScore: 800, opponentScore: 300 }),
        duel({ status: 'declined' }),
      ],
      ME,
    );
    expect(g.challenges.length).toBe(1);
    expect(g.ongoing.length).toBe(3);
    expect(g.finished.length).toBe(2);
  });

  it('marcador con racha desde el último y % de los decididos', () => {
    const r = duelRecord(
      [
        duel({ status: 'done', challengerScore: 100, opponentScore: 900 }),
        duel({ status: 'done', challengerScore: 900, opponentScore: 100 }),
        duel({ status: 'done', ...theyChallenge, challengerScore: 100, opponentScore: 900 }),
        duel({ status: 'done', challengerScore: 500, opponentScore: 500 }),
      ],
      ME,
    );
    expect(r).toEqual({ wins: 2, losses: 1, ties: 1, streak: 0, pct: 67 });
    expect(duelRecord([duel({ status: 'done', challengerScore: 2, opponentScore: 1 })], ME).streak).toBe(1);
  });

  it('medalla Duelista por niveles', () => {
    expect(duelistMedal(0)).toEqual({ medal: null, label: 'Duelista', next: 1, pct: 0 });
    expect(duelistMedal(1).label).toBe('Duelista · Bronce');
    expect(duelistMedal(12)).toEqual({ medal: 'silver', label: 'Duelista · Plata', next: 20, pct: 47 });
  });

  it('puntuación igual que submit_duel: mejor ×100 + suma', () => {
    const cards = [
      { tier: 'common' as const, reverse: false },
      { tier: 'rare' as const, reverse: true },
    ];
    expect(duelScore(cards)).toBe(5 * 100 + 5);
    expect(duelScore([])).toBe(0);
    expect(bestCard(cards)).toBe(cards[1]);
  });
});
