import { Card, CollectionEntry, Expansion, RarityTier } from '../models';
import { gradingStats, missionAchievements } from '../economy/achievements';
import { GameCatalog, baseName, generateMissions, missionBonus, missionReward, missionState, nextStep, byCloseness, MISSION_MAX_REWARD } from './missions';

const TIERS: Record<string, RarityTier> = { C: 'common', U: 'uncommon', R: 'rare', H: 'holo', X: 'ultra' };

function exp(id: string, era: string, date: string): Expansion {
  return { id, gameId: 'pokemon', name: id.toUpperCase(), series: era, era, releaseDate: date, logoUrl: '', symbolUrl: '', totalCards: 0 };
}

/** Cartas a partir de un patrón de rarezas ("CCCCUUR…") y nombres opcionales. */
function cards(expId: string, pattern: string, names: Record<number, string> = {}): Card[] {
  return [...pattern].map((r, i) => ({
    id: `${expId}-${i + 1}`,
    expansionId: expId,
    number: String(i + 1),
    name: names[i] ?? `Carta ${i + 1}`,
    rarity: r,
    imageSmall: '',
    imageLarge: '',
    supertype: 'Pokémon',
    artist: i % 2 ? 'Ken Sugimori' : 'Mitsuhiro Arita',
  }));
}

function catalog(): GameCatalog {
  const a = cards('a', 'CCCCCCUUUURRH', { 0: 'Pikachu', 4: 'Pikachu V', 10: 'Pikachu ex' });
  const b = cards('b', 'CCCCUURRX', { 0: 'Pikachu', 1: 'Raichu' });
  return {
    gameId: 'pokemon',
    gameName: 'Pokémon',
    expansions: [exp('a', 'XY', '2014-02-05'), exp('b', 'SM', '2017-02-03'), exp('c', 'SWSH', '2020-02-07'), exp('d', 'SV', '2023-03-31')],
    cards: new Map([
      ['a', a],
      ['b', b],
    ]),
    tierOf: (c) => TIERS[c.rarity],
  };
}

function own(...ids: string[]): Map<string, CollectionEntry> {
  return new Map(ids.map((id) => [id, { cardId: id, gameId: 'pokemon', expansionId: id.split('-')[0], count: 1, firstObtainedAt: 0 }]));
}

const base = { golden: new Map<string, number>(), gradings: [], claimed: new Set<string>() };

describe('misiones', () => {
  it('nextStep: primer peldaño sin reclamar y alcanzable', () => {
    expect(nextStep([3, 5, 10], 20, () => false)).toBe(3);
    expect(nextStep([3, 5, 10], 20, (n) => n === 3)).toBe(5);
    expect(nextStep([3, 5, 10], 4, (n) => n === 3)).toBeNull();
    expect(nextStep([3, 5], 20, () => true)).toBeNull();
  });

  it('premio redondeado y con tope', () => {
    expect(missionReward(10)).toBe(100);
    expect(missionReward(1234)).toBe(1250);
    expect(missionReward(99999)).toBe(MISSION_MAX_REWARD);
  });

  it('solo genera misiones de expansiones empezadas', () => {
    // Sin colección solo quedan las de cualquier juego (doradas, tasación).
    const none = generateMissions({ ...base, games: [catalog()], entries: new Map() });
    expect(none.filter((m) => !m.games.includes('*')).length).toBe(0);
    const ms = generateMissions({ ...base, games: [catalog()], entries: own('a-1') });
    expect(ms.some((m) => m.id === 'xt:pokemon:a:common')).toBeTrue();
    expect(ms.some((m) => m.id.startsWith('xt:pokemon:b:'))).toBeFalse();
  });

  it('«todas las comunes» cuenta lo que tienes y ordena lo que falta por coste', () => {
    const ms = generateMissions({ ...base, games: [catalog()], entries: own('a-1', 'a-2', 'a-3') });
    const m = ms.find((x) => x.id === 'xt:pokemon:a:common')!;
    expect(m.have).toBe(3);
    expect(m.total).toBe(6);
    expect(m.missing.length).toBe(3);
    expect(m.missing[0].cost).toBeGreaterThan(0);
    expect(m.shortcut?.route).toEqual(['/', 'pokemon', 'a']);
  });

  it('ids únicos y muchas misiones con poca colección', () => {
    const ms = generateMissions({ ...base, games: [catalog()], entries: own('a-1', 'b-1') });
    expect(new Set(ms.map((m) => m.id)).size).toBe(ms.length);
    expect(ms.length).toBeGreaterThan(10);
  });

  it('personaje: escalera y siguiente peldaño al reclamar', () => {
    const entries = own('a-1', 'a-5', 'a-11');
    const ms = generateMissions({ ...base, games: [catalog()], entries });
    const p = ms.find((m) => m.id.startsWith('ch:pokemon:pikachu'))!;
    expect(p.id).toBe('ch:pokemon:pikachu:3');
    expect(p.have).toBe(3);
    expect(missionState(p, new Set())).toBe('reclamar');
    // 4 Pikachu en el catálogo: el 5 no es alcanzable, así que no hay más peldaños.
    const after = generateMissions({ ...base, games: [catalog()], entries, claimed: new Set([p.id]) });
    expect(after.some((m) => m.id.startsWith('ch:pokemon:pikachu'))).toBeFalse();
  });

  it('una de cada era y de cada año (sin cartas cargadas de esas expansiones)', () => {
    const ms = generateMissions({ ...base, games: [catalog()], entries: own('a-1') });
    const era = ms.find((m) => m.id.startsWith('era:'))!;
    expect(era.total).toBe(4);
    expect(era.have).toBe(1);
    expect(era.missing.length).toBe(3);
    const yr = ms.find((m) => m.id.startsWith('yr:'))!;
    expect(yr.total).toBe(4);
  });

  it('doradas y tasación con escalera', () => {
    const ms = generateMissions({
      ...base,
      games: [catalog()],
      entries: own('a-1'),
      golden: new Map([['a-1', 1]]),
      gradings: [{ id: 'g', cardId: 'a-1', gameId: 'pokemon', expansionId: 'a', cert: '1', express: false, price: 1, createdAt: 0, readyAt: 0, revealedAt: 1, grade: 10 }],
    });
    expect(missionState(ms.find((m) => m.id === 'gold:1')!, new Set())).toBe('reclamar');
    expect(ms.find((m) => m.id === 'g8:1')!.have).toBe(1);
    expect(ms.find((m) => m.id === 'g10:1')!.have).toBe(1);
  });

  it('estado: reclamada → hecha; se reclama fuera → hecha al completarla', () => {
    const m = { id: 'x', have: 3, total: 3 };
    expect(missionState(m, new Set(['x']))).toBe('hecha');
    expect(missionState({ ...m, claimElsewhere: { label: 'Pase', route: ['/temporada'] } }, new Set())).toBe('hecha');
    expect(missionState({ ...m, have: 1 }, new Set())).toBe('curso');
  });

  it('orden por cercanía', () => {
    const list = [{ have: 1, total: 10 }, { have: 9, total: 10 }, { have: 4, total: 5 }].sort(byCloseness);
    expect(list[0].have).toBe(9);
  });
  it('baseName quita paréntesis y coletillas', () => {
    expect(baseName('Pikachu ex')).toBe('Pikachu');
    expect(baseName('Charizard VMAX')).toBe('Charizard');
    expect(baseName('Mewtwo (Full Art)')).toBe('Mewtwo');
    expect(baseName('Lightning Bolt')).toBe('Lightning Bolt');
  });

  it('jugadores con mucho jugado: escaleras globales, hits y personajes automáticos', () => {
    const g = catalog();
    // Expansión con varios hits y un personaje que no está en la lista a mano (Pichu, en 4 cartas).
    (g.cards as Map<string, Card[]>).set('b', cards('b', 'CCCCUXXXX', { 0: 'Pikachu', 1: 'Pichu', 2: 'Pichu ex', 5: 'Pichu V', 6: 'Pichu (Promo)' }));
    const ms = generateMissions({ ...base, games: [g], entries: own('a-1', 'a-2', 'b-2', 'b-9') });
    const ids = ms.map((m) => m.id);
    expect(ids).toContain('gu:100');
    expect(ids).toContain('cp:100');
    expect(ids).toContain('gj:2');
    expect(ids).toContain('es:pokemon:3');
    expect(ids).toContain('hits:pokemon:b');
    expect(ids).toContain('ac:pokemon:pichu:3');
    // Lo que ya está en la lista a mano no se repite como automático.
    expect(ids.some((id) => id.startsWith('ac:pokemon:pikachu'))).toBeFalse();
    const gj = ms.find((m) => m.id === 'gj:2')!;
    expect(gj.have).toBe(1);
  });
  it('arcoíris, x4, % del juego, copias y compras con polvo', () => {
    const entries = own('a-1', 'a-7', 'a-11', 'a-13', 'b-1');
    entries.set('b-1', { ...entries.get('b-1')!, count: 12 });
    const ms = generateMissions({ ...base, games: [catalog()], entries, crafted: 3 });
    const rb = ms.find((m) => m.id === 'rb:pokemon:a')!;
    // a tiene común, poco común, rara y holo: tienes común (a-1), poco común (a-7), rara (a-11) y holo (a-13).
    expect(rb.total).toBe(4);
    expect(rb.have).toBe(4);
    expect(ms.find((m) => m.id === 'mc:10')!.have).toBe(10);
    expect(ms.find((m) => m.id === 'r10:5')!.have).toBe(1);
    expect(ms.find((m) => m.id === 'cr:1')!.have).toBe(1);
    // x4 solo cuando tienes ya 3/4 de la expansión.
    expect(ms.some((m) => m.id.startsWith('ps:'))).toBeFalse();
  });

  it('cada escalera dice cuántos peldaños quedan detrás (para el total)', () => {
    const entries = own('a-1', 'a-7', 'a-11', 'a-13', 'b-1');
    const ms = generateMissions({ ...base, games: [catalog()], entries, crafted: 3 });
    const cr = ms.find((m) => m.id === 'cr:1')!;
    expect(cr.later).toBeGreaterThan(0);
    const after = generateMissions({ ...base, games: [catalog()], entries, crafted: 3, claimed: new Set(['cr:1']) });
    const next = after.find((m) => m.id.startsWith('cr:'))!;
    expect(next.later).toBe(cr.later! - 1 || undefined);
  });
  it('trofeos de misiones', () => {
    const t = missionAchievements({ count: 12, dust: 9000, best: 3000 });
    expect(t.map((a) => a.id)).toEqual(['missions', 'mission-dust', 'mission-max']);
    expect(t[0].medals).toBe(2);
    expect(t[1].medals).toBe(1);
    expect(t[2].done).toBeTrue();
  });

  it('sobres de premio en las misiones gordas', () => {
    expect(missionBonus('full:pokemon:a')).toEqual({ kind: 'hit_pack', amount: 1 });
    expect(missionBonus('pg:pokemon:100')).toEqual({ kind: 'gold_pack', amount: 3 });
    expect(missionBonus('pg:pokemon:10')).toBeUndefined();
    expect(missionBonus('xt:pokemon:a:common')).toBeUndefined();
    const ms = generateMissions({ ...base, games: [catalog()], entries: own('a-1') });
    expect(ms.find((m) => m.id === 'full:pokemon:a')!.bonus?.kind).toBe('hit_pack');
  });

  it('medallas de tasación', () => {
    const s = gradingStats([{ revealedAt: 1, grade: 10 }, { revealedAt: 1, grade: 9 }, { revealedAt: 1, grade: 7 }, { grade: 10 }]);
    expect(s).toEqual({ graded: 3, nines: 2, tens: 1 });
  });
});
