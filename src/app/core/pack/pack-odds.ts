import { Card, PackConfig, RarityTier, RARITY_TIER_ORDER, tierScore } from '../models';
import { slotProbabilities } from './pack-opener';

/** Probabilidad de que un sobre traiga al menos una carta de ese nivel o mejor. */
export interface TierOdds {
  tier: RarityTier;
  p: number;
}

/** Probabilidad de que un sobre traiga al menos una carta de esa rareza concreta. */
export interface RarityOdds {
  rarity: string;
  tier: RarityTier;
  p: number;
}

/**
 * Probabilidades por sobre de una expansión, con los mismos pesos que la apertura (incluido `TIER_RATE_SCALE`).
 * No cuentan los eventos, el hit garantizado ni el sobre dios. Los huecos se tratan como independientes (cada
 * carta se sortea aparte), igual que en `createPackOpener`.
 */
export function packOdds(
  config: PackConfig,
  cards: readonly Card[],
  tierOf: (rarity: string) => RarityTier,
): { atLeast: TierOdds[]; byRarity: RarityOdds[] } {
  const present = new Set(cards.map((c) => tierOf(c.rarity)));
  const thresholds = RARITY_TIER_ORDER.filter((t) => tierScore(t) >= tierScore('rare') && present.has(t));
  const noneTier = new Map<RarityTier, number>(thresholds.map((t) => [t, 1]));
  const noneRarity = new Map<string, number>();

  for (const slot of config.slots) {
    const probs = slotProbabilities(slot, cards, tierOf);
    for (const t of thresholds) {
      const p = Object.entries(probs).reduce((s, [r, q]) => (tierScore(tierOf(r)) >= tierScore(t) ? s + q : s), 0);
      noneTier.set(t, noneTier.get(t)! * Math.pow(1 - p, slot.count));
    }
    for (const [r, q] of Object.entries(probs)) {
      noneRarity.set(r, (noneRarity.get(r) ?? 1) * Math.pow(1 - q, slot.count));
    }
  }

  return {
    atLeast: thresholds.map((tier) => ({ tier, p: 1 - noneTier.get(tier)! })).filter((o) => o.p > 0),
    byRarity: [...noneRarity]
      .map(([rarity, none]) => ({ rarity, tier: tierOf(rarity), p: 1 - none }))
      .filter((o) => o.p > 0)
      // De la que más sale a la que menos (04-12-2026): ordenado por color, una rareza alta que sale más que otra más
      // baja (Hyper Rare 1/83 tras Shiny Ultra Rare 1/166) parecía al revés. A igual probabilidad, por color.
      .sort((a, b) => b.p - a.p || tierScore(a.tier) - tierScore(b.tier)),
  };
}

/** "En cada sobre", "1 de cada 3", "1 de cada 2,5", "1 de cada 140". */
export function oddsText(p: number): string {
  if (p >= 0.995) return 'En cada sobre';
  const n = 1 / p;
  const shown = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return `1 de cada ${shown.toLocaleString('es-ES')}`;
}

/** Abreviatura de una expansión para el sobre (OB, PAF, 151…): iniciales o el principio del nombre. */
export function expansionAbbr(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(the|of|and|de|del|la|el|y|en)$/i.test(w));
  const num = words.find((w) => /^\d+$/.test(w));
  if (num && words.length === 1) return num.slice(0, 4);
  const initials = words.map((w) => w[0]).join('');
  return (initials.length >= 2 ? initials : (words[0] ?? name).slice(0, 2)).slice(0, 3).toUpperCase();
}

/**
 * Probabilidades con doble de hits (expansión del día, hora de hits, miércoles flashback): si el sobre no trae ultra o
 * mejor, se abre otro y vale si ese sí la trae (`boostedPack`). Con h = P(hit en un sobre):
 * - rareza o nivel de hit: p' = p + (1 − h) · p;
 * - «rara o más» / «holo o más» (por debajo de hit): p' = h + (1 − h) · h + (1 − h) · (p − h);
 * - rarezas por debajo de hit: igual (de media salen lo mismo).
 */
export function boostOdds(
  odds: { atLeast: TierOdds[]; byRarity: RarityOdds[] },
  rule: { minTier: RarityTier; exclusive: boolean } = { minTier: 'ultra', exclusive: false },
): { atLeast: TierOdds[]; byRarity: RarityOdds[] } {
  const hitScore = tierScore(rule.minTier);
  const h = odds.atLeast.find((o) => tierScore(o.tier) >= hitScore)?.p ?? 0;
  if (h <= 0) return odds;
  const hit = (p: number) => Math.min(1, p + (1 - h) * p);
  return {
    atLeast: odds.atLeast.map((o) =>
      tierScore(o.tier) >= hitScore ? { ...o, p: hit(o.p) } : { ...o, p: Math.min(1, h + (1 - h) * h + (1 - h) * (o.p - h)) },
    ),
    byRarity: odds.byRarity
      // Un solo objeto (cajas): lo de debajo solo queda si sale también en la segunda tirada.
      .map((o) => (tierScore(o.tier) >= hitScore ? { ...o, p: hit(o.p) } : rule.exclusive ? { ...o, p: (1 - h) * o.p } : o))
      .sort((a, b) => b.p - a.p || tierScore(a.tier) - tierScore(b.tier)),
  };
}
