/**
 * Configuración de un sobre: lista de huecos ("slots").
 * Cada slot se repite `count` veces y elige una rareza según `weights`
 * (los pesos no tienen por qué sumar 100: se normalizan).
 *
 * Si una rareza no existe en la expansión, se ignora y se renormaliza.
 * Si ninguna existe, se usa `fallback` y, en último caso, cualquier carta.
 */
export interface PackSlot {
  /** Etiqueta legible, solo para depurar/documentar. */
  label?: string;
  count: number;
  weights: Record<string, number>;
  /**
   * Si se indica, las cartas de estas rarezas que salgan en este slot
   * se marcan como "reverse holo" (p. ej. ["Common","Uncommon","Rare"]).
   */
  reverseFor?: string[];
  /** Rarezas a probar si ninguna de `weights` existe en la expansión. */
  fallback?: string[];
}

export interface PackConfig {
  id: string;
  name: string;
  slots: PackSlot[];
}

/** Estructura del JSON de configuración por juego. */
export interface PackConfigFile {
  gameId: string;
  /** Config genérica cuando no hay ni override por expansión ni por era. */
  default: PackConfig;
  eras: Record<string, PackConfig>;
  expansions?: Record<string, PackConfig>;
  /** "Sobre dios": muy raro, todas las cartas de nivel holo o superior. */
  godPack?: GodPackConfig;
}

export interface GodPackConfig {
  /** Probabilidad por sobre (0..1), p. ej. 0.0005 = 1 de cada 2000. */
  chance: number;
  /** Pesos para TODOS los huecos del sobre dios (rarezas que no existan se ignoran). */
  weights: Record<string, number>;
  fallback?: string[];
}
