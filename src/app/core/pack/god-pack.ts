import { GodPackConfig, PackConfig } from '../models';
import { createRng } from './rng';
import { packSize } from './pack-config.resolver';

/**
 * ¿Es un sobre dios? Se decide con un RNG derivado de la semilla del sobre, así que
 * es reproducible y no altera la secuencia aleatoria de los sobres normales.
 */
export function isGodPack(seed: string, god: GodPackConfig | undefined): boolean {
  return !!god && god.chance > 0 && createRng(`${seed}:god`).next() < god.chance;
}

/** Config del sobre dios: mismo nº de cartas, todos los huecos con los pesos "dios" y sin reverse. */
export function godPackConfig(base: PackConfig, god: GodPackConfig): PackConfig {
  return {
    id: `${base.id}-god`,
    name: `Sobre dios (${base.name})`,
    slots: [{ label: 'Dios', count: packSize(base), weights: god.weights, fallback: god.fallback }],
  };
}
