import { Card, PackConfig, RARITY_TIER_ORDER, RarityTier, tierScore } from '../models';
import { slotProbabilities } from '../pack/pack-opener';
import { CRAFT_COST, DUST_VALUE } from './dust';

/**
 * Valor en polvo de cada carta según lo difícil que es sacarla **en su expansión** (economía del polvo, 03-12-2026).
 *
 * - `V` = cada cuántos sobres sale UNA carta concreta de esa rareza (nº de cartas de la rareza / copias por sobre),
 *   con los mismos pesos que la apertura (`slotProbabilities`, con `TIER_RATE_SCALE`). Tope `MAX_PACKS`.
 * - **Todas las expansiones dan el mismo polvo por sobre** (`DUST_PER_PACK`, de media si conviertes todo): así no
 *   compensa abrir siempre las mismas para hacer polvo (con "V / 4" el polvo por sobre crecía con el tamaño de la
 *   expansión: 185 en una de 738 cartas, 23 en una de 87). Dentro de cada expansión ese polvo se reparte según la
 *   dificultad: convertir una copia = `DUST_PER_PACK` × V / cartas de la expansión (mín. 1). Una repetida difícil es un
 *   premio.
 * - Fabricar = 1,5 veces el polvo que ganarías en los V sobres que tardarías de media en sacarla
 *   (`CRAFT_SHARE` × V × `DUST_PER_PACK`), con un mínimo por color (`CRAFT_FLOOR`: una dorada nunca baja de 40.000).
 *   Fabricar es para la carta que te falta, no un atajo para completar: con 500-900 sobres al día por jugador
 *   (producción, 29-11 → 02-12) y el 60 % de antes, una dorada difícil costaba un día de polvo.
 * - Tienda (`shopPrices`): los sobres con algo asegurado cuestan `SHOP_SHARE` × el polvo de los sobres que tardarías
 *   de media en sacar algo de ese color EN ESA EXPANSIÓN (mismo criterio que fabricar, pero carta al azar).
 *
 * Lo genera `scripts/card-values.ts` para todas las expansiones (JSON del cliente + migración SQL `card_values`):
 * cliente y servidor cobran y pagan lo mismo. Sin dato (expansión nueva sin regenerar) se usa el precio por tier.
 */
export const MAX_PACKS = 10_000;
/** Polvo medio por sobre si conviertes todo lo que sale (igual en todas las expansiones; antes del cambio, ~54). */
export const DUST_PER_PACK = 55;
export const CRAFT_SHARE = 1.5;
export const MIN_CRAFT = 20;
/** Lo mínimo que cuesta fabricar según el color (las de colores bajos, `MIN_CRAFT`). */
export const CRAFT_FLOOR: Partial<Record<RarityTier, number>> = { ultra: 1_000, illustration: 3_000, special: 15_000, hyper: 40_000 };
export const SHOP_SHARE = 2;
/**
 * Tope de polvo al convertir una copia, por color (04-12-2026). Sin él, una carta única muy difícil daba hasta 60.000
 * (Leyenda de Studio Ghibli) y los sobres dorados del pase (especial asegurada, gratis) se podían gastar en una
 * expansión con una sola carta especial (Número 1 de Moon Knight 1980: ~36.000 de polvo por sobre). Afecta a muy
 * pocas rarezas y apenas mueve el polvo medio por sobre (salen casi nunca).
 */
export const DUST_CAP: Partial<Record<RarityTier, number>> = { rare: 300, holo: 500, ultra: 800, illustration: 2_000, special: 3_000, hyper: 5_000 };

export interface RarityValue {
  rarity: string;
  tier: RarityTier;
  cards: number;
  /** Copias de esa rareza por sobre (esperadas). */
  perPack: number;
  /** Cada cuántos sobres sale una carta concreta (sin tope; Infinity si no sale en los sobres). */
  packsPerCard: number;
  craft: number;
  dust: number;
}

/** Redondeo "de tienda": de 5 en 5 por debajo de 100; dos cifras significativas por encima (11.000, 650.000). */
export function niceRound(x: number): number {
  if (x < 100) return Math.max(5, Math.round(x / 5) * 5);
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}

export function expansionValues(cards: readonly Card[], config: PackConfig, tierOf: (rarity: string) => RarityTier): RarityValue[] {
  const n = new Map<string, number>();
  for (const c of cards) n.set(c.rarity, (n.get(c.rarity) ?? 0) + 1);
  const perPack = new Map<string, number>();
  for (const slot of config.slots) {
    for (const [r, q] of Object.entries(slotProbabilities(slot, cards, tierOf))) perPack.set(r, (perPack.get(r) ?? 0) + q * slot.count);
  }
  const rows = [...n].map(([rarity, count]) => {
    const pp = perPack.get(rarity) ?? 0;
    const v = pp > 0 ? count / pp : Infinity;
    return { rarity, tier: tierOf(rarity), cards: count, perPack: pp, packsPerCard: v, dust: 0, craft: 0 };
  });
  // Rarezas con polvo de grupo (`groupDust`): para convertir cuentan como una sola carta (V = sobres por copia del grupo).
  const grouped = new Set(config.groupDust ?? []);
  const dustCards = (r: RarityValue) => (grouped.has(r.rarity) ? 1 : r.cards);
  // Σ copias por sobre × V = nº de cartas que salen en sobres: con dust = DUST_PER_PACK × V / esas cartas, un sobre
  // da DUST_PER_PACK de media en cualquier expansión (salvo redondeos, el mínimo de 1 y el tope de V).
  const reachable = rows.reduce((s, r) => s + (Number.isFinite(r.packsPerCard) ? dustCards(r) : 0), 0);
  const raw = new Map<RarityValue, number>();
  for (const r of rows) {
    if (!Number.isFinite(r.packsPerCard)) {
      r.dust = DUST_VALUE[r.tier];
      r.craft = CRAFT_COST[r.tier];
      continue;
    }
    const v = Math.min(r.packsPerCard, MAX_PACKS);
    raw.set(r, (DUST_PER_PACK * Math.min((r.packsPerCard * dustCards(r)) / r.cards, MAX_PACKS)) / reachable);
    r.craft = Math.max(CRAFT_FLOOR[r.tier] ?? MIN_CRAFT, niceRound(Math.max(MIN_CRAFT, CRAFT_SHARE * v * DUST_PER_PACK)));
  }
  dustByTier(rows, raw);
  enforceTierOrder(rows);
  return rows;
}

/** Cuánto más vale, como mínimo, un color que el más caro de los colores de debajo. */
export const TIER_STEP = 1.1;

/**
 * Polvo al convertir con el color mandando (03-12-2026): de arriba abajo, ninguna rareza da más que
 * 1 / `TIER_STEP` de la que menos da de los colores de encima (se recortan las de abajo; subir las de arriba
 * inflaba el polvo por sobre: una Super Rare de Digimon que sale en 1 de cada 4 sobres heredaba el polvo de las
 * Alternate Art). Después se reescala para que el sobre siga dando `DUST_PER_PACK` de media.
 */
function dustByTier(rows: RarityValue[], raw: Map<RarityValue, number>): void {
  let minAbove = Infinity;
  for (const tier of [...RARITY_TIER_ORDER].reverse()) {
    const same = rows.filter((r) => r.tier === tier && raw.has(r));
    if (same.length === 0) continue;
    for (const r of same) raw.set(r, Math.min(raw.get(r)!, minAbove / TIER_STEP));
    minAbove = Math.min(minAbove, ...same.map((r) => raw.get(r)!));
  }
  const perPack = [...raw].reduce((s, [r, d]) => s + r.perPack * d, 0);
  const k = perPack > 0 ? DUST_PER_PACK / perPack : 1;
  for (const [r, d] of raw) r.dust = Math.max(1, Math.min(DUST_CAP[r.tier] ?? Infinity, Math.round(d * k)));
}

/**
 * Manda el color (03-12-2026): una carta de un color más alto vale SIEMPRE más (fabricar y convertir) que cualquiera
 * de un color más bajo de su expansión, aunque por proporciones salga antes (p. ej. One Piece con pocas Manga Rare y
 * muchas Alternate Art: la naranja salía más cara que la dorada). Fabricar: si se cruzan, la de arriba sube a
 * `TIER_STEP` × la más cara de debajo (sale antes, casi nadie la fabrica). Convertir ya viene ordenado de
 * `dustByTier`; aquí solo se deshacen los empates del redondeo (+1). Dentro de un color sigue mandando la dificultad.
 */
function enforceTierOrder(rows: RarityValue[]): void {
  let craftBelow = 0;
  let dustBelow = 0;
  for (const tier of RARITY_TIER_ORDER) {
    const same = rows.filter((r) => r.tier === tier);
    if (same.length === 0) continue;
    for (const r of same) {
      if (craftBelow > 0 && r.craft <= craftBelow) r.craft = Math.max(niceRound(craftBelow * TIER_STEP), craftBelow + 5);
      if (r.dust <= dustBelow) r.dust = dustBelow + 1;
    }
    craftBelow = Math.max(craftBelow, ...same.map((r) => r.craft));
    dustBelow = Math.max(dustBelow, ...same.map((r) => r.dust));
  }
}

/** Sobres de la tienda cuyo precio depende de la expansión (los demás tienen precio fijo, `SHOP_PACKS`). */
export const EXPANSION_PRICED = ['hit', 'mega', 'gold', 'legend'] as const;
export type ExpansionPricedKind = (typeof EXPANSION_PRICED)[number];
/** Precio mínimo de cada uno (expansiones donde todo sale enseguida). */
export const SHOP_FLOOR: Record<ExpansionPricedKind, number> = { hit: 1_000, mega: 4_000, gold: 5_000, legend: 10_000 };

/**
 * Precio de los sobres de la tienda con algo asegurado en una expansión: `SHOP_SHARE` × `DUST_PER_PACK` × cada cuántos
 * sobres sale de media algo de ese color o mejor (con los mismos pesos que la apertura). Leyenda = el color más alto de
 * la expansión; si no sale nunca en sus sobres se baja un color hasta ultra (como `PackService.open`). Mega = 3 sobres
 * con ultra asegurada y doble de hit: 1,5 × el con Hit + dos sobres más (lo que vale el Jumbo).
 */
export function shopPrices(cards: readonly Card[], config: PackConfig, tierOf: (rarity: string) => RarityTier): Record<ExpansionPricedKind, number> {
  const slots = config.slots.map((slot) => ({ count: slot.count, q: Object.entries(slotProbabilities(slot, cards, tierOf)) }));
  const packsTo = (min: RarityTier): number => {
    let none = 1;
    for (const s of slots) {
      const p = s.q.reduce((acc, [r, q]) => acc + (tierScore(tierOf(r)) >= tierScore(min) ? q : 0), 0);
      none *= Math.pow(1 - Math.min(1, p), s.count);
    }
    return none >= 1 ? Infinity : 1 / (1 - none);
  };
  const reachable = (min: RarityTier): RarityTier => {
    let t = min;
    while (!Number.isFinite(packsTo(t)) && tierScore(t) > tierScore('ultra')) t = RARITY_TIER_ORDER[tierScore(t) - 1];
    return t;
  };
  const price = (min: RarityTier, floor: number) => {
    // Sin nada de ese color en sus sobres no asegura nada (la apertura da un sobre normal): precio mínimo.
    const n = packsTo(reachable(min));
    return Number.isFinite(n) ? Math.max(floor, niceRound(SHOP_SHARE * DUST_PER_PACK * Math.min(n, MAX_PACKS))) : floor;
  };
  const top = RARITY_TIER_ORDER[Math.max(...cards.map((c) => tierScore(tierOf(c.rarity))))] ?? 'ultra';
  // Nunca por debajo de `SHOP_DUST_MARGIN` × el polvo medio que da el sobre si lo conviertes todo (05-12-2026): en
  // expansiones premium (Yu-Gi-Oh! RA, Shadowverse SP01, Union Arena UP01BT...) los sobres con algo asegurado daban
  // hasta 10 veces su precio en polvo (comprar y convertir = polvo infinito).
  const dust = dustOf(cards, config, tierOf);
  const floor = (min: RarityTier, packs: number, p: number) => {
    const t = reachable(min);
    return Number.isFinite(packsTo(t)) ? Math.max(p, niceRound(SHOP_DUST_MARGIN * expectedDustWith(dust, t, packs))) : p;
  };
  const hit = floor('ultra', 1, price('ultra', SHOP_FLOOR.hit));
  const goldMin = tierScore(top) < tierScore('special') ? top : 'special';
  return {
    hit,
    mega: floor('ultra', 3, Math.max(SHOP_FLOOR.mega, niceRound(1.5 * hit + 2_500))),
    gold: floor(goldMin, 1, price(goldMin, SHOP_FLOOR.gold)),
    legend: floor(top, 1, price(top, SHOP_FLOOR.legend)),
  };
}

/** Un sobre de la tienda cuesta como mínimo esto × el polvo medio que da (ver `shopPrices`). */
export const SHOP_DUST_MARGIN = 1.5;

interface SlotDust {
  count: number;
  /** [probabilidad, polvo, nivel] por rareza. */
  q: [number, number, number][];
}

function dustOf(cards: readonly Card[], config: PackConfig, tierOf: (rarity: string) => RarityTier): SlotDust[] {
  const values = new Map(expansionValues(cards, config, tierOf).map((v) => [v.rarity, v.dust]));
  return config.slots.map((slot) => ({
    count: slot.count,
    q: Object.entries(slotProbabilities(slot, cards, tierOf)).map(([r, p]) => [p, values.get(r) ?? 0, tierScore(tierOf(r))] as [number, number, number]),
  }));
}

/**
 * Polvo medio de `packs` sobres juntos sabiendo que traen algo de `min` o mejor (la apertura busca semillas hasta que
 * sale: es la media condicionada). Cartas independientes X_i: E[D | A] = (E[D] − E[D·no A]) / P(A), con
 * E[D·no A] = Σ_i E[d(X_i)·(X_i < min)] · Π_{j≠i} P(X_j < min). Las inversas (×1,5) no se cuentan: las cubre el margen.
 */
export function expectedDustWith(slots: readonly SlotDust[], min: RarityTier, packs = 1): number {
  const m = tierScore(min);
  let total = 0;
  let below = 1;
  let belowDust = 0;
  for (const s of slots) {
    const mean = s.q.reduce((a, [p, d]) => a + p * d, 0);
    const qLow = Math.min(1, s.q.reduce((a, [p, , t]) => a + (t < m ? p : 0), 0));
    const eLow = s.q.reduce((a, [p, d, t]) => a + (t < m ? p * d : 0), 0);
    for (let k = 0; k < s.count * packs; k++) {
      total += mean;
      // Añadir una carta independiente: E[D·no A] pasa a (E[D·no A] · qLow + below · eLow).
      belowDust = belowDust * qLow + below * eLow;
      below *= qLow;
    }
  }
  return below >= 1 ? total : (total - belowDust) / (1 - below);
}
