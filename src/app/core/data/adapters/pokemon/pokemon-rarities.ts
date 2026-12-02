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
  LEGEND: 'illustration',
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
  'Rare Ultra': 'illustration',
  'Ultra Rare': 'illustration',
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

/** Nombres en español de las rarezas de pokemontcg.io (solo para mostrar). */
export const POKEMON_RARITY_LABELS_ES: Record<string, string> = {
  Common: 'Común',
  Uncommon: 'Poco común',
  Rare: 'Rara',
  Promo: 'Promo',
  'Rare Holo': 'Rara holo',
  'Rare Holo Star': 'Rara holo estrella',
  'Rare Holo LV.X': 'Rara holo NV.X',
  'Rare Prime': 'Rara Prime',
  LEGEND: 'LEYENDA',
  'Rare BREAK': 'Rara TURBO',
  'Rare Holo EX': 'Rara holo EX',
  'Rare Holo GX': 'Rara holo GX',
  'Rare Holo V': 'Rara holo V',
  'Rare Holo VMAX': 'Rara holo VMAX',
  'Rare Holo VSTAR': 'Rara holo ASTRO',
  'Rare Prism Star': 'Rara Prisma estrella',
  'Rare Shining': 'Rara brillante',
  'Radiant Rare': 'Rara radiante',
  'Amazing Rare': 'Rara asombrosa',
  'Double Rare': 'Doble rara',
  'ACE SPEC Rare': 'Rara AS TÁCTICO',
  'Rare ACE': 'Rara AS TÁCTICO',
  'Rare Ultra': 'Ultra rara',
  'Ultra Rare': 'Ultra rara',
  'Trainer Gallery Rare Holo': 'Rara holo Galería de Entrenadores',
  'Illustration Rare': 'Rara ilustración',
  'Rare Shiny': 'Rara variocolor',
  'Shiny Rare': 'Rara variocolor',
  'Classic Collection': 'Colección clásica',
  'Rare Shiny GX': 'Rara variocolor GX',
  'Shiny Ultra Rare': 'Ultra rara variocolor',
  'Rare Rainbow': 'Rara arcoíris',
  'Rare Secret': 'Rara secreta',
  'Special Illustration Rare': 'Rara ilustración especial',
  'Hyper Rare': 'Hiper rara',
  'Mega Hyper Rare': 'Mega hiper rara',
};
