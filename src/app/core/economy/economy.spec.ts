import { CollectionEntry, Expansion, PackOpening, RarityTier } from '../models';
import { computeAchievements, computeStreak, medalCount } from './achievements';
import { computePoints, POINTS } from './points';
import { CRAFT_COST, DUST_VALUE, duplicatesOf, dustFor, dustPlan, EMPTY_WALLET } from './dust';
import { IndexedDbCollectionRepository } from '../collection/indexeddb-collection.repository';
import { InsufficientDustError } from '../collection/collection.repository';
import { TcgDb } from '../collection/tcg-db';

const DAY = 86_400_000;
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('rachas', () => {
  it('cuenta días seguidos hasta hoy (o ayer) y la mejor racha', () => {
    const now = at(2026, 11, 28);
    const opened = [at(2026, 11, 20), at(2026, 11, 21), at(2026, 11, 22), at(2026, 11, 26), at(2026, 11, 27), at(2026, 11, 27, 22)];
    const s = computeStreak(opened, now);
    expect(s.today).toBeFalse();
    expect(s.current).toBe(2); // 26 y 27 (hoy aún no cuenta ni la rompe)
    expect(s.best).toBe(3);
    // Ventana del 22 al 28: abrió el 22, 26 y 27.
    expect(s.week).toEqual([true, false, false, false, true, true, false]);
  });

  it('se rompe si ayer no abriste', () => {
    expect(computeStreak([at(2026, 11, 25)], at(2026, 11, 28)).current).toBe(0);
    expect(computeStreak([], Date.now())).toEqual({ current: 0, best: 0, today: false, week: Array(7).fill(false) });
  });

  it('cruza meses', () => {
    expect(computeStreak([at(2026, 10, 31), at(2026, 11, 1)], at(2026, 11, 1)).current).toBe(2);
    expect(DAY).toBeGreaterThan(0);
  });
});

describe('polvo', () => {
  it('repetidas: todas las copias menos 1, con su valor', () => {
    const tiers: Record<string, RarityTier> = { a: 'common', b: 'special', c: 'rare' };
    const entries = [
      { cardId: 'a', count: 3 },
      { cardId: 'b', count: 2 },
      { cardId: 'c', count: 1 },
    ] as CollectionEntry[];
    const d = duplicatesOf(entries, (id) => tiers[id]);
    expect(d.cards).toBe(3);
    expect(d.dust).toBe(2 * DUST_VALUE.common + DUST_VALUE.special);
  });

  it('repetidas: se pueden guardar 2 copias y no tocar las buenas', () => {
    const tiers: Record<string, RarityTier> = { a: 'common', b: 'special', c: 'rare' };
    const entries = [
      { cardId: 'a', count: 3 },
      { cardId: 'b', count: 3 },
      { cardId: 'c', count: 2 },
    ] as CollectionEntry[];
    const keep2 = duplicatesOf(entries, (id) => tiers[id], { keep: 2 });
    expect(keep2.items.map((i) => [i.cardId, i.qty])).toEqual([['a', 1], ['b', 1]]);
    const safe = duplicatesOf(entries, (id) => tiers[id], { maxTier: 'holo' });
    expect(safe.items.map((i) => i.cardId)).toEqual(['a', 'c']);
  });

  it('IndexedDB: convertir y comprar son atómicos y nunca dejan 0 copias', async () => {
    const db = new TcgDb(`tcg-econ-${Math.random().toString(36).slice(2)}`);
    const repo = new IndexedDbCollectionRepository(db);
    try {
      await db.collection.bulkPut([
        { cardId: 'x', gameId: 'pokemon', expansionId: 'e', count: 5, firstObtainedAt: 1 },
        { cardId: 'y', gameId: 'pokemon', expansionId: 'e', count: 1, firstObtainedAt: 1 },
      ]);
      const { wallet } = await repo.dustDuplicates([
        { cardId: 'x', qty: 99, tier: 'holo' },
        { cardId: 'y', qty: 1, tier: 'hyper' },
      ]);
      expect(wallet.dust).toBe(4 * DUST_VALUE.holo);
      expect(wallet.dusted).toBe(4);
      expect((await db.collection.get('x'))!.count).toBe(1);
      expect((await db.collection.get('y'))!.count).toBe(1);

      await expectAsync(repo.craft({ cardId: 'z', gameId: 'pokemon', expansionId: 'e' }, 'ultra')).toBeRejectedWithError(
        InsufficientDustError,
      );
      const bought = await repo.craft({ cardId: 'z', gameId: 'pokemon', expansionId: 'e' }, 'common');
      expect(bought.entry.count).toBe(1);
      expect(bought.wallet.dust).toBe(4 * DUST_VALUE.holo - CRAFT_COST.common);
      expect((await repo.getWallet()).crafted).toBe(1);
    } finally {
      await db.delete();
    }
  });
});

describe('holo inverso', () => {
  it('al convertir se gastan primero las normales y se conserva una inversa', () => {
    // 4 copias, 1 inversa: se pueden convertir 3 (las normales); queda la inversa.
    expect(dustPlan(4, 1, 3)).toEqual({ normal: 3, reverse: 0 });
    // 3 copias todas inversas: se convierten 2 inversas.
    expect(dustPlan(3, 3, 2)).toEqual({ normal: 0, reverse: 2 });
    // 1 copia: nada.
    expect(dustPlan(1, 1, 1)).toEqual({ normal: 0, reverse: 0 });
    // Una inversa convertida vale ×1,5 (redondeando hacia arriba).
    expect(dustFor('common', { normal: 1, reverse: 1 })).toBe(DUST_VALUE.common + Math.ceil(DUST_VALUE.common * 1.5));
  });

  it('IndexedDB: los sobres suman inversos y el polvo los respeta', async () => {
    const db = new TcgDb(`tcg-rev-${Math.random().toString(36).slice(2)}`);
    const repo = new IndexedDbCollectionRepository(db);
    try {
      await repo.addCards(
        [
          { cardId: 'a', gameId: 'pokemon', expansionId: 'e', reverse: true },
          { cardId: 'a', gameId: 'pokemon', expansionId: 'e' },
          { cardId: 'a', gameId: 'pokemon', expansionId: 'e', reverse: true },
        ],
        1,
      );
      expect((await db.collection.get('a'))).toEqual(jasmine.objectContaining({ count: 3, reverseCount: 2 }));
      const { wallet } = await repo.dustDuplicates([{ cardId: 'a', qty: 2, tier: 'common' }]);
      // Se va la normal y una inversa; queda 1 inversa.
      expect((await db.collection.get('a'))).toEqual(jasmine.objectContaining({ count: 1, reverseCount: 1 }));
      expect(wallet.dust).toBe(DUST_VALUE.common + Math.ceil(DUST_VALUE.common * 1.5));
    } finally {
      await db.delete();
    }
  });
});

describe('logros', () => {
  it('marca los conseguidos y el progreso del resto', () => {
    const opening = (tier: RarityTier, god = false): PackOpening => ({
      gameId: 'pokemon',
      expansionId: 'e',
      expansionName: 'E',
      openedAt: 0,
      seed: 's',
      cards: [{ cardId: 'c', name: 'c', rarity: '', tier, reverse: false, isNew: true, imageSmall: '' }],
      god,
    });
    const entries = [1, 2].map((i) => ({ cardId: `c${i}`, gameId: 'pokemon', expansionId: 'e', count: 1, firstObtainedAt: 0 })) as CollectionEntry[];
    const expansions = [{ id: 'e', gameId: 'pokemon', totalCards: 2 }] as Expansion[];
    const list = computeAchievements({
      openings: [opening('common'), opening('illustration', true)],
      entries,
      expansions,
      wallet: { ...EMPTY_WALLET, crafted: 1 },
      streak: { current: 1, best: 1, today: true, week: [] },
      games: [{ id: 'pokemon', name: 'Pokémon' }],
    });
    const get = (id: string) => list.find((a) => a.id === id)!;
    // Por niveles: 2 sobres → sin medalla, progreso hacia bronce (10).
    expect(get('packs').medal).toBeNull();
    expect(get('packs').progress).toBe(2);
    expect(get('packs').target).toBe(10);
    // 1 expansión completa → bronce de Completista y oro de Maestro de Pokémon.
    expect(get('complete').medal).toBe('bronze');
    expect(get('complete').target).toBe(3);
    expect(get('master-pokemon').medal).toBe('gold');
    expect(get('craft').medal).toBe('bronze');
    expect(get('first-holo').done).toBeTrue();
    expect(get('first-illustration').done).toBeTrue();
    expect(get('first-special').done).toBeFalse();
    expect(get('god-1').done).toBeTrue();
    expect(medalCount(list)).toBe(4); // complete, half, craft, master
  });
});

describe('puntos', () => {
  it('suma cartas, rarezas, expansiones completas y a medias, y juegos', () => {
    const totals = new Map([
      ['pokemon/a', 10],
      ['pokemon/b', 10],
      ['magic/c', 100],
    ]);
    const p = computePoints(
      [
        { gameId: 'pokemon', expansionId: 'a', uniqueCards: 10 }, // completa
        { gameId: 'pokemon', expansionId: 'b', uniqueCards: 5 }, // mitad
        { gameId: 'magic', expansionId: 'c', uniqueCards: 3 },
      ],
      totals,
      { rare: 2, hyper: 1 },
    );
    expect(p.cards).toBe(18);
    expect(p.rarity).toBe(2 * POINTS.tier.rare! + POINTS.tier.hyper!);
    expect(p.completedCount).toBe(1);
    expect(p.halfCount).toBe(1);
    expect(p.gameCount).toBe(2);
    expect(p.total).toBe(18 + p.rarity + POINTS.completed + POINTS.half + 2 * POINTS.game);
  });
});
