import { PackOpening } from '../models';
import { addToDay, dailyChallengeXp, dailyChallenges, EMPTY_DAY } from './daily-challenges';

const pack = (tiers: string[], extra: Partial<PackOpening> = {}): Pick<PackOpening, 'cards' | 'kind' | 'gameId'> => ({
  gameId: 'pokemon',
  kind: undefined,
  cards: tiers.map((tier, i) => ({ cardId: `c${i}`, tier, isNew: i === 0, reverse: false })),
  ...extra,
} as Pick<PackOpening, 'cards' | 'kind' | 'gameId'>);

describe('retos diarios', () => {
  it('son 3, distintos y siempre los mismos para un día', () => {
    const a = dailyChallenges('2026-12-02');
    expect(a.length).toBe(3);
    expect(new Set(a.map((c) => c.id)).size).toBe(3);
    expect(dailyChallenges('2026-12-02').map((c) => c.title)).toEqual(a.map((c) => c.title));
  });

  it('cambian de un día a otro (al menos alguna vez en una semana)', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
    const sets = new Set(days.map((d) => dailyChallenges(d).map((c) => c.title).join('|')));
    expect(sets.size).toBeGreaterThan(1);
  });

  it('suma los sobres del día y cuenta lo cumplido', () => {
    let s = EMPTY_DAY;
    for (let i = 0; i < 12; i++) s = addToDay(s, pack(['common', 'holo', 'ultra']));
    s = addToDay(s, pack(['common'], { gameId: 'magic', kind: 'daily' }));
    expect(s.packs).toBe(13);
    expect(s.holo).toBe(24);
    expect(s.ultra).toBe(12);
    expect(s.games.size).toBe(2);
    expect(s.daily).toBeTrue();
    // Con tanto, los 3 retos del día están hechos (como mucho 15 cartas nuevas: aquí 13).
    const list = dailyChallenges('2026-12-02', s);
    const xp = dailyChallengeXp('2026-12-02', s);
    expect(xp).toBe(list.filter((c) => c.done).reduce((t, c) => t + c.xp, 0));
    expect(list.every((c) => c.value <= c.target)).toBeTrue();
  });

  it('sin sobres no da XP', () => {
    expect(dailyChallengeXp('2026-12-02', EMPTY_DAY)).toBe(0);
  });
});
