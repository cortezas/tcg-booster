import { Expansion, PackConfig, PackConfigFile } from '../models';

/**
 * Elige el PackConfig de una expansión:
 *   1. override por expansión (`expansions[id]`)
 *   2. config de su era (`eras[era]`)
 *   3. config genérica (`default`)
 * Configs sin slots se consideran vacías y se saltan.
 */
export function resolvePackConfig(
  file: PackConfigFile,
  expansion: Pick<Expansion, 'id' | 'era'>,
): PackConfig {
  const candidates = [
    file.expansions?.[expansion.id],
    expansion.era ? file.eras[expansion.era] : undefined,
    file.default,
  ];
  return candidates.find((c): c is PackConfig => !!c && c.slots.length > 0) ?? file.default;
}

export function packSize(config: PackConfig): number {
  return config.slots.reduce((sum, s) => sum + s.count, 0);
}
