import { cappedDay, DAILY_CAP, levelCost, levelFromXp, MAX_LEVEL, packXp, REWARDS, wildcardFor } from './season';

describe('pase de temporada', () => {
  it('los niveles cuestan cada vez más y hacen falta ~5.000 sobres para el 50', () => {
    expect(levelCost(1)).toBe(600);
    expect(levelCost(49)).toBe(2040);
    let total = 0;
    for (let n = 1; n < MAX_LEVEL; n++) total += levelCost(n);
    // ~14 XP de media por sobre.
    expect(total / 14).toBeGreaterThan(4000);
    expect(total / 14).toBeLessThan(6000);
    expect(levelFromXp(total).level).toBe(MAX_LEVEL);
    expect(levelFromXp(599).level).toBe(1);
    expect(levelFromXp(600).level).toBe(2);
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

  it('premios con ids únicos y dentro de los niveles', () => {
    expect(new Set(REWARDS.map((r) => r.id)).size).toBe(REWARDS.length);
    expect(REWARDS.every((r) => r.level >= 1 && r.level <= MAX_LEVEL)).toBeTrue();
  });
});
