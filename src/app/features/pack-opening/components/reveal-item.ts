import { PulledCard } from '../../../core/pack/pack-opener';
import { RarityTier } from '../../../core/models';

export interface RevealItem {
  pulled: PulledCard;
  isNew: boolean;
}

/** Cuánto "carga" la revelación según la rareza (ms). 0 = se ve directamente. */
export const CHARGE_MS: Record<RarityTier, number> = {
  common: 0,
  uncommon: 0,
  rare: 250,
  holo: 600,
  ultra: 1000,
  illustration: 1200,
  special: 1600,
  hyper: 1900,
};

/** Las cartas desde "rare" salen boca abajo y hay que darles la vuelta. */
export function startsFaceDown(item: RevealItem): boolean {
  return CHARGE_MS[item.pulled.tier] > 0;
}

/** Efecto y sonido propios (jackpot) para especial e hiper. Pendiente de aprobar: se enciende cambiándolo a true. */
export const JACKPOT_FX = false;

export function isBigHit(tier: RarityTier): boolean {
  return tier === 'ultra' || tier === 'illustration' || tier === 'special' || tier === 'hyper';
}
