import { RarityTier } from '../../../models';

/** Rarezas de pokemontcg.io → nivel visual común. */
const POKEMON_RARITY_TIERS: Record<string, RarityTier> = {
  Common: 'common',
  Uncommon: 'uncommon',
  Rare: 'rare',
  Promo: 'rare',
  'Rare Holo': 'holo',
  'Rare Holo Star': 'ultra',
  'Rare Holo LV.X': 'ultra',
  'Rare Prime': 'ultra',
  LEGEND: 'ultra',
  'Rare BREAK': 'ultra',
  'Rare Holo EX': 'ultra',
  'Rare Holo GX': 'ultra',
  'Rare Holo V': 'ultra',
  'Rare Holo VMAX': 'ultra',
  'Rare Holo VSTAR': 'ultra',
  'Rare Prism Star': 'ultra',
  'Rare Shining': 'ultra',
  'Radiant Rare': 'ultra',
  'Amazing Rare': 'ultra',
  'Double Rare': 'ultra',
  'ACE SPEC Rare': 'ultra',
  'Rare ACE': 'ultra',
  'Rare Ultra': 'ultra',
  'Ultra Rare': 'ultra',
  'Trainer Gallery Rare Holo': 'illustration',
  'Illustration Rare': 'illustration',
  'Rare Shiny': 'illustration',
  'Shiny Rare': 'illustration',
  'Classic Collection': 'illustration',
  'Rare Shiny GX': 'special',
  'Shiny Ultra Rare': 'special',
  'Rare Rainbow': 'special',
  'Rare Secret': 'special',
  'Special Illustration Rare': 'special',
  'Hyper Rare': 'hyper',
  'Mega Hyper Rare': 'hyper',
};

export function pokemonRarityTier(rarity: string): RarityTier {
  const known = POKEMON_RARITY_TIERS[rarity];
  if (known) return known;
  // Heurística para rarezas nuevas que aún no estén en la tabla.
  const r = rarity.toLowerCase();
  if (r.includes('hyper') || r.includes('gold')) return 'hyper';
  if (r.includes('special') || r.includes('secret') || r.includes('rainbow')) return 'special';
  if (r.includes('illustration') || r.includes('shiny')) return 'illustration';
  if (r.includes('ultra') || r.includes('double')) return 'ultra';
  if (r.includes('holo')) return 'holo';
  if (r.includes('rare')) return 'rare';
  if (r.includes('uncommon')) return 'uncommon';
  return 'common';
}
