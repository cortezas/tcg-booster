import { RarityTier } from '../../../models';

/** Rarezas y series de Fortnite (scripts/ingest-fortnite.ts, ya en español) → nivel visual. */
export const FORTNITE_RARITY_TIERS: Record<string, RarityTier> = {
  Común: 'common',
  'Poco común': 'common',
  Raro: 'uncommon',
  Épico: 'rare',
  Legendario: 'ultra',
  'Serie de ídolos': 'special',
  'Leyendas de videojuegos': 'special',
  'Serie congelada': 'special',
  'Serie de lava': 'special',
  'Serie oscura': 'special',
  'Serie de las sombras': 'special',
  'Serie sorbete': 'special',
  'Serie radiante': 'special',
  'Serie Marvel': 'hyper',
  'Serie DC': 'hyper',
  'Saga Star Wars': 'hyper',
};
