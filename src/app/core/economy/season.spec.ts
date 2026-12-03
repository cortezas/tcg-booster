import { cappedDay, currentSeason, DAILY_CAP, levelCost, levelFromXp, packXp, SEASONS, wildcardFor } from './season';

const s1 = SEASONS.find((s) => s.id === 's1')!;
const s2 = SEASONS.find((s) => s.id === 's2')!;

describe('pase de temporada', () => {
  it('temporada 1: los niveles cuestan cada vez más y hacen falta ~5.000 sobres para el 50', () => {
    expect(levelCost(1, s1)).toBe(600);
    expect(levelCost(49, s1)).toBe(2040);
    let total = 0;
    for (let n = 1; n < s1.maxLevel; n++) total += levelCost(n, s1);
    // ~14 XP de media por sobre.
    expect(total / 14).toBeGreaterThan(4000);
    expect(total / 14).toBeLessThan(6000);
    expect(levelFromXp(total, s1).level).toBe(50);
    expect(levelFromXp(599, s1).level).toBe(1);
    expect(levelFromXp(600, s1).level).toBe(2);
  });

  it('temporada 2: 100 niveles en 2 semanas (~98.000 XP)', () => {
    expect(s2.maxLevel).toBe(100);
    let total = 0;
    for (let n = 1; n < 100; n++) total += levelCost(n, s2);
    expect(total).toBe(98_010);
    expect(levelFromXp(total, s2).level).toBe(100);
    expect(levelFromXp(total - 1, s2).level).toBe(99);
    const days = (Date.parse(s2.end) - Date.parse(s2.start)) / 86_400_000;
    expect(days).toBe(14);
  });

  it('temporada 2: premio en todos los niveles de las dos columnas', () => {
    for (const lane of ['free', 'elite'] as const) {
      const levels = new Set(s2.rewards.filter((r) => r.lane === lane).map((r) => r.level));
      expect(levels.size).toBe(100);
    }
  });

  it('la temporada actual es la última que ha empezado; la 1 acaba cuando empieza la 2', () => {
    expect(s1.end).toBe(s2.start);
    expect(currentSeason(new Date(2026, 11, 3).getTime()).id).toBe('s1');
    expect(currentSeason(new Date(2026, 11, 3, 23, 59).getTime()).id).toBe('s1');
    expect(currentSeason(new Date(2026, 11, 4, 0, 1).getTime()).id).toBe('s2');
    expect(currentSeason(new Date(2027, 0, 1).getTime()).id).toBe('s2');
  });

  it('tope diario: lo que pasa de 3.000 cuenta un 25 %', () => {
    expect(cappedDay(1000)).toBe(1000);
    expect(cappedDay(DAILY_CAP + 4000)).toBe(DAILY_CAP + 1000);
  });

  it('XP de un sobre según lo que trae', () => {
    const card = (tier: string, isNew = false) => ({ tier, isNew }) as never;
    expect(packXp({ cards: [card('common'), card('common')] })).toBe(10);
    expect(packXp({ cards: [card('common', true), card('ultra')] })).toBe(10 + 1 + 25);
    expect(packXp({ cards: [card('hyper')], kind: 'daily' })).toBe(10 + 150 + 60);
  });

  it('comodines: el más barato que sirve', () => {
    expect(wildcardFor('rare', { wild_rare: 1, wild_ultra: 1 })).toBe('wild_rare');
    expect(wildcardFor('ultra', { wild_rare: 1, wild_ultra: 1 })).toBe('wild_ultra');
    expect(wildcardFor('hyper', { wild_special: 1 })).toBeNull();
    expect(wildcardFor('hyper', { wild_star: 1 })).toBe('wild_star');
  });

  it('premios con ids únicos, dentro de los niveles y con polvo dentro del tope del servidor (2.000)', () => {
    for (const season of SEASONS) {
      expect(new Set(season.rewards.map((r) => r.id)).size).toBe(season.rewards.length);
      expect(season.rewards.every((r) => r.level >= 1 && r.level <= season.maxLevel)).toBeTrue();
      expect(season.rewards.every((r) => r.kind !== 'dust' || r.amount <= 2000)).toBeTrue();
      // El último nivel gratis es la carta exclusiva (o el comodín estelar).
      expect(season.rewards.find((r) => r.lane === 'free' && r.level === season.maxLevel)?.kind).toBe('choice');
    }
  });
});
