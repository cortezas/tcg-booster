import { Card, CollectionEntry } from '../models';
import { computeAchievements, computeStreak } from '../economy/achievements';
import { GameCatalog, LEGO_BUILT_STEPS, generateMissions, legoBuildReward } from '../missions/missions';
import { LegoSet } from './lego';
import { EMPTY_BUILD, LegoBuild, buildStats, mergeBuild, sameBuild, validSave } from './lego-builds';

const b = (o: Partial<LegoBuild>): LegoBuild => ({ ...EMPTY_BUILD, ...o });
const set = (id: string, pieces: number): LegoSet =>
  ({ id, name: id, number: '', file: '', photo: '', pieces, theme: 'T', rarity: 'Común', bagIds: [], expansionId: 'e', cover: '' }) as LegoSet;

function bag(setId: string, n: number, bags: number, pieces: number): Card {
  return {
    id: `bq-${setId}-${n}`,
    expansionId: 'e',
    number: `${n}`,
    name: `${setId} · Bolsa ${n}`,
    rarity: 'Común',
    imageSmall: '',
    imageLarge: '',
    supertype: 'Bolsa',
    bloques: { set: setId, setName: setId.toUpperCase(), number: '', bag: n, bags, pieces, theme: 'T', file: '', photo: '' },
  } as Card;
}

function legoCatalog(): GameCatalog {
  return {
    gameId: 'lego',
    gameName: 'LEGO',
    expansions: [{ id: 'e', gameId: 'lego', name: 'E', series: 'LEGO', era: 'MAIN', releaseDate: '2026-12-08', logoUrl: '', symbolUrl: '', totalCards: 3 }],
    cards: new Map([['e', [bag('faro', 1, 2, 25), bag('faro', 2, 2, 25), bag('torre', 1, 1, 1200)]]]),
    tierOf: () => 'common',
  };
}

const own = (...ids: string[]) =>
  new Map<string, CollectionEntry>(ids.map((id) => [id, { cardId: id, gameId: 'lego', expansionId: 'e', count: 1, firstObtainedAt: 0 }]));
const base = { golden: new Map<string, number>(), gradings: [], claimed: new Set<string>() };

describe('Montajes de LEGO', () => {
  it('validSave: solo «a medias» con piezas y tiempo válidos', () => {
    expect(validSave({ placed: [0, 3], ms: 10 })).toBeTrue();
    expect(validSave({ placed: [], ms: 10 })).toBeFalse();
    expect(validSave({ placed: [-1], ms: 10 })).toBeFalse();
    expect(validSave(null)).toBeFalse();
  });

  it('mergeBuild: mejor tiempo más bajo, más montajes y el «a medias» más reciente', () => {
    const local = b({ best: 90_000, builds: 2, save: { placed: [1], ms: 5 }, at: 200 });
    const remote = b({ best: 60_000, builds: 1, save: null, at: 100 });
    expect(mergeBuild(local, remote)).toEqual({ best: 60_000, builds: 2, save: { placed: [1], ms: 5 }, at: 200 });
    // Si lo último (en la cuenta) fue terminarlo, el «a medias» viejo del dispositivo se descarta.
    expect(mergeBuild(b({ save: { placed: [1], ms: 5 }, at: 100 }), b({ best: 50, builds: 1, at: 300 })).save).toBeNull();
    expect(mergeBuild(undefined, remote)).toBe(remote);
    expect(mergeBuild(local, undefined)).toBe(local);
  });

  it('sameBuild compara el contenido', () => {
    expect(sameBuild(b({ best: 1, save: { placed: [2], ms: 3 } }), b({ best: 1, save: { placed: [2], ms: 3 }, at: 9 }))).toBeTrue();
    expect(sameBuild(b({ best: 1 }), b({ best: 2 }))).toBeFalse();
  });

  it('buildStats: sets terminados, piezas, grandes y rápidos', () => {
    const builds = new Map([
      ['faro', b({ best: 60_000, builds: 3 })],
      ['torre', b({ best: 20 * 60_000, builds: 1 })],
      ['rapido', b({ best: 5 * 60_000, builds: 1 })],
      ['medias', b({ save: { placed: [1], ms: 1 } })],
    ]);
    const stats = buildStats(builds, [set('faro', 25), set('torre', 1200), set('rapido', 250), set('medias', 80)]);
    expect(stats).toEqual({ built: 3, pieces: 25 + 1200 + 250, big: 1, fast: 1, total: 5 });
  });

  it('logros de LEGO: solo salen con LEGO a la vista', () => {
    const input = { openings: [], entries: [], expansions: [], wallet: { dust: 0, crafted: 0, dusted: 0 }, streak: computeStreak([]) } as unknown as Parameters<typeof computeAchievements>[0];
    expect(computeAchievements(input).some((a) => a.id.startsWith('lego-'))).toBeFalse();
    const list = computeAchievements({ ...input, lego: { built: 1, pieces: 1200, big: 1, fast: 0, total: 1 } });
    expect(list.find((a) => a.id === 'lego-built')?.medals).toBe(1);
    expect(list.find((a) => a.id === 'lego-big')?.done).toBeTrue();
    expect(list.find((a) => a.id === 'lego-fast')?.done).toBeFalse();
  });

  it('misiones: «Monta <set>» al tener todas las bolsas y escalera de sets montados', () => {
    const entries = own('bq-faro-1', 'bq-faro-2', 'bq-torre-1');
    let ms = generateMissions({ ...base, games: [legoCatalog()], entries });
    const faro = ms.find((m) => m.id === 'lego-build:lego:faro')!;
    expect(faro.title).toBe('Monta FARO');
    expect(faro.have).toBe(0);
    expect(faro.reward).toBe(legoBuildReward(25));
    expect(ms.find((m) => m.id === `lego-built:lego:${LEGO_BUILT_STEPS[0]}`)?.have).toBe(0);

    ms = generateMissions({ ...base, games: [legoCatalog()], entries, legoBuilt: new Set(['faro']) });
    expect(ms.find((m) => m.id === 'lego-build:lego:faro')?.have).toBe(1);
    expect(ms.find((m) => m.id === 'lego-built:lego:1')?.have).toBe(1);
    // Sin todas las bolsas, no hay «Monta».
    ms = generateMissions({ ...base, games: [legoCatalog()], entries: own('bq-faro-1') });
    expect(ms.some((m) => m.id === 'lego-build:lego:faro')).toBeFalse();
  });

  it('premio de montar: según piezas, con mínimo y tope', () => {
    expect(legoBuildReward(25)).toBe(100);
    expect(legoBuildReward(300)).toBe(450);
    expect(legoBuildReward(5228)).toBe(3000);
  });
});
