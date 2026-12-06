import type { VinylInfo } from '../models';

/** Rareza de un vinilo (scripts/ingest-vinyl.ts) → su acabado. */
export const VINYL_FINISH_BY_RARITY: Record<string, VinylInfo['finish']> = {
  'Vinilo negro': 'black',
  'Vinilo de color': 'color',
  'Vinilo transparente': 'clear',
  'Con dibujo': 'picture',
  'Disco de oro': 'gold',
  Firmado: 'signed',
};

/** Colores de los vinilos de color: uno por disco, fijo según su id de Deezer. */
export const VINYL_COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#9b5de5', '#f15bb5', '#00bbf9', '#fee440', '#8ac926', '#ff7b00'];

export function vinylColor(albumId: number): string {
  return VINYL_COLORS[Math.abs(albumId) % VINYL_COLORS.length];
}

/**
 * El vinilo de una carta, también de las versiones ligeras (feed, intercambios, mercado) que solo guardan rareza,
 * id e imagen: el acabado sale de la rareza y el color del id (`vin-<álbum>-<acabado>`).
 */
export function vinylOf(c: { rarity?: string; id?: string | number; cardId?: string; vinyl?: VinylInfo }): VinylInfo | null {
  if (c.vinyl) return c.vinyl;
  const finish = c.rarity ? VINYL_FINISH_BY_RARITY[c.rarity] : undefined;
  if (!finish) return null;
  const album = Number(/^vin-(\d+)-/.exec(String(c.cardId ?? c.id ?? ''))?.[1] ?? 0);
  return finish === 'color' ? { finish, color: vinylColor(album) } : { finish };
}
