import { RarityTier } from '../../../models';

/** Rarezas del anime (scripts/ingest-anime.ts, ya en español) → nivel visual. */
export const ANIME_RARITY_TIERS: Record<string, RarityTier> = {
  // Series y películas (por popularidad en AniList)
  Común: 'common',
  Destacado: 'uncommon',
  Popular: 'rare',
  Éxito: 'holo',
  'Joya oculta': 'ultra',
  Fenómeno: 'special',
  Leyenda: 'hyper',
  // Personajes (por favoritos)
  Reparto: 'common',
  Secundario: 'uncommon',
  Protagonista: 'rare',
  Estrella: 'holo',
  Ídolo: 'special',
  Icono: 'hyper',
};
