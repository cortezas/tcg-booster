import { RarityTier } from '../../../models';

/**
 * Colores corregidos a mano para los juegos automáticos (economía del polvo, 03-12-2026): `scripts/ingest-auto.ts`
 * reparte los tiers con una heurística que amontona varias rarezas altas en el mismo color (p. ej. las cuatro SR de
 * Union Arena en rosa) o deja expansiones sin blanca ni dorada. Se aplican encima de `AutoGameDef.tiers` (no se
 * pierden al regenerar) y los usa también `scripts/audit-economy.ts`.
 */
export const AUTO_TIER_OVERRIDES: Partial<Record<string, Record<string, RarityTier>>> = {
  'union-arena': { 'SR*': 'ultra', 'SR**': 'illustration', 'SR***': 'special', 'AP*': 'hyper', PcR: 'illustration', PcC: 'illustration', PcSR: 'special', 'PcR*': 'special', 'PcSR*': 'hyper', 'PcSR**': 'hyper', 'PcSR***': 'hyper' },
  'pokemon-japan': { 'Mega Attack Rare': 'illustration', 'ACE Rare': 'illustration' },
  'flesh-and-blood': { Marvel: 'special', Legendary: 'hyper', 'Pirate Booty': 'hyper' },
  'dragon-ball-masters': { 'Concept Rare': 'special' },
  'weiss-schwarz': { SR: 'illustration', CC: 'illustration' },
  hololive: { 'Oshi Super Rare': 'illustration', 'Ultra Rare': 'illustration', 'Oshi Ultra Rare': 'illustration', 'Special Yell': 'hyper' },
  'shadowverse-evolve': { Special: 'special' },
  'grand-archive': { 'Ultra Rare': 'illustration', 'Collector Super Rare': 'special', 'Collector Ultra Rare': 'hyper' },
  'force-of-will': { XR: 'special' },
  vanguard: {
    SR: 'illustration', BR: 'special', SFR: 'special', LSR: 'special', LGR: 'special', '15thSP': 'special', RGGR: 'special',
    LGRR: 'hyper', LGRRR: 'hyper', MSP: 'hyper', EXP: 'hyper', PGS: 'hyper', TGR: 'hyper', 'TGR+': 'hyper',
  },
};

/** Tier de una rareza de un juego automático, con la corrección de arriba si la hay. */
export function autoRarityTier(gameId: string, tiers: Record<string, RarityTier>, rarity: string): RarityTier {
  return AUTO_TIER_OVERRIDES[gameId]?.[rarity] ?? tiers[rarity] ?? 'common';
}
