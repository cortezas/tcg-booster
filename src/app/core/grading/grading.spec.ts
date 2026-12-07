import {
  GRADE_WORDS,
  clampGrade,
  formatCert,
  formatCountdown,
  gradeLook,
  gradedStats,
  showcaseTop,
  sortGraded,
  gradingBlock,
  gradingPrice,
  gradingStatus,
  rollGrade,
  shortGameName,
  slabName,
  subgradesFor,
} from './grading';
import type { Grade } from './grading';

describe('grading', () => {
  it('palabra y aspecto de cada nota', () => {
    expect(GRADE_WORDS[10]).toBe('Gema');
    expect(GRADE_WORDS[1]).toBe('Dañada');
    expect(gradeLook(10)).toBe('gold');
    expect(gradeLook(9)).toBe('silver');
    expect(gradeLook(8)).toBe('pearl');
    expect(gradeLook(1)).toBe('pearl');
  });

  it('nota siempre entre 1 y 10', () => {
    expect(clampGrade(0)).toBe(1);
    expect(clampGrade(11)).toBe(10);
    expect(clampGrade(7.4)).toBe(7);
    expect(clampGrade(Number.NaN)).toBe(1);
  });

  it('certificado en dos grupos de 4', () => {
    expect(formatCert('481293')).toBe('0048 1293');
    expect(formatCert('0048 1293')).toBe('0048 1293');
  });

  it('nombre corto del juego y de la carta', () => {
    expect(shortGameName('Pokémon TCG')).toBe('Pokémon');
    expect(shortGameName('Magic: The Gathering')).toBe('Magic');
    expect(shortGameName('One Piece Card Game')).toBe('One Piece');
    expect(slabName('Monkey.D.Luffy (061) (Alternate Art)')).toBe('Monkey.D.Luffy');
    expect(slabName('Charizard ex')).toBe('Charizard ex');
  });
});

describe('grading · tasaciones', () => {
  // RNG determinista (mulberry32) para las pruebas estadísticas.
  function rng(seed: number): () => number {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  it('la nota sale con las probabilidades de la configuración', async () => {
    const { GRADING_CONFIG } = await import('./grading-config');
    const r = rng(42);
    const counts = new Map<number, number>();
    const N = 50_000;
    for (let i = 0; i < N; i++) {
      const g = rollGrade(GRADING_CONFIG.odds, r);
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    for (const [n, p] of Object.entries(GRADING_CONFIG.odds)) {
      const share = ((counts.get(Number(n)) ?? 0) / N) * 100;
      expect(Math.abs(share - p)).toBeLessThan(Math.max(0.35, p * 0.08));
    }
  });

  it('los extremos del azar dan 1 y 10', () => {
    const odds = { 1: 1.5, 2: 3, 3: 5, 4: 10, 5: 15, 6: 22, 7: 24, 8: 15, 9: 4, 10: 0.5 } as const;
    expect(rollGrade(odds, () => 0)).toBe(1);
    expect(rollGrade(odds, () => 0.99999)).toBe(10);
  });

  it('subnotas: la más baja es la nota y ninguna pasa de 10', () => {
    const r = rng(7);
    for (let g = 1; g <= 10; g++) {
      const s = subgradesFor(g as never, r);
      const vals = Object.values(s);
      expect(Math.min(...vals)).toBe(g);
      expect(Math.max(...vals)).toBeLessThanOrEqual(10);
      for (const v of vals) expect((v * 2) % 1).toBe(0);
    }
  });

  it('precio: 10 % del valor con mínimo, y exprés el doble', () => {
    const cfg = { priceShare: 0.1, minPrice: 20, expressFactor: 2 };
    expect(gradingPrice(15_000, false, cfg)).toBe(1_500);
    expect(gradingPrice(15_000, true, cfg)).toBe(3_000);
    expect(gradingPrice(40, false, cfg)).toBe(20);
  });

  it('estado y bloqueos', () => {
    const base = { id: '1', cardId: 'c', gameId: 'pokemon', expansionId: 'e', cert: '1', express: false, price: 20, createdAt: 0, readyAt: 1000 };
    expect(gradingStatus(base, 500)).toBe('grading');
    expect(gradingStatus({ ...base, grade: 8 }, 1500)).toBe('ready');
    expect(gradingStatus({ ...base, grade: 8, revealedAt: 2000 }, 3000)).toBe('revealed');
    const cfg = { excludedGames: ['vinilos'], minCopies: 2 };
    expect(gradingBlock('vinilos', 5, cfg)).toContain('juegos de cartas');
    expect(gradingBlock('pokemon', 1, cfg)).toContain('repetida');
    expect(gradingBlock('pokemon', 2, cfg)).toBeNull();
    expect(formatCountdown(3600)).toBe('1:00:00');
    expect(formatCountdown(2538)).toBe('42:18');
  });
});

describe('tasación · fase 3', () => {
  const g = (grade: number | undefined, at: number) => ({ grade: grade as Grade | undefined, revealedAt: at, createdAt: at });

  it('resume tasadas, gemas y nota media (sin contar las que no tienen nota)', () => {
    expect(gradedStats([g(10, 1), g(9, 2), g(5, 3), g(undefined, 4)])).toEqual({ total: 3, gems: 1, avg: 8 });
    expect(gradedStats([])).toEqual({ total: 0, gems: 0, avg: 0 });
  });

  it('ordena por nota y, a igual nota, la más reciente primero', () => {
    const list = [g(7, 1), g(9, 2), g(7, 3)];
    expect(sortGraded(list, 'grade-desc').map((x) => x.revealedAt)).toEqual([2, 3, 1]);
    expect(sortGraded(list, 'grade-asc').map((x) => x.revealedAt)).toEqual([3, 1, 2]);
    expect(sortGraded(list, 'recent').map((x) => x.revealedAt)).toEqual([3, 2, 1]);
  });

  it('ordena por valor y elige las 3 mejores de la vitrina', () => {
    const list = [g(9, 1), g(9, 2), g(10, 3), g(4, 4)];
    const val = (x: { revealedAt: number }) => x.revealedAt * 10;
    expect(sortGraded(list, 'value', val).map((x) => x.revealedAt)).toEqual([4, 3, 2, 1]);
    expect(showcaseTop(list, val).map((x) => x.revealedAt)).toEqual([3, 2, 1]);
  });
});
