/**
 * Consolas de «Videojuegos»: la caja 3D de cada carta imita la de su consola (forma, colores y logo oficial en
 * `public/platforms/<id>.svg`, bajado de Wikimedia Commons con `scripts/fetch-platform-logos.ts`).
 */
export type BoxPlatform =
  | 'nes'
  | 'snes'
  | 'n64'
  | 'gamecube'
  | 'wii'
  | 'wiiu'
  | 'switch'
  | 'gb'
  | 'gbc'
  | 'gba'
  | 'ds'
  | '3ds'
  | 'ps1'
  | 'ps2'
  | 'ps3'
  | 'ps4'
  | 'ps5'
  | 'psp'
  | 'vita'
  | 'xbox'
  | 'x360'
  | 'xone'
  | 'xseries'
  | 'sms'
  | 'megadrive'
  | 'saturn'
  | 'dreamcast'
  | 'pc'
  /** Películas (juego «Cine»): caja de Blu-ray azul y la negra de 4K. */
  | 'bluray'
  | 'uhd';

/** Nombre y soporte (lo que dice la franja de la caja de la edición estándar). */
export const PLATFORMS: Record<BoxPlatform, { name: string; format: string }> = {
  nes: { name: 'NES', format: 'Cartucho' },
  snes: { name: 'Super Nintendo', format: 'Cartucho' },
  n64: { name: 'Nintendo 64', format: 'Cartucho' },
  gamecube: { name: 'GameCube', format: 'Mini DVD' },
  wii: { name: 'Wii', format: 'DVD' },
  wiiu: { name: 'Wii U', format: 'Disco' },
  switch: { name: 'Nintendo Switch', format: 'Cartucho' },
  gb: { name: 'Game Boy', format: 'Cartucho' },
  gbc: { name: 'Game Boy Color', format: 'Cartucho' },
  gba: { name: 'Game Boy Advance', format: 'Cartucho' },
  ds: { name: 'Nintendo DS', format: 'Tarjeta' },
  '3ds': { name: 'Nintendo 3DS', format: 'Tarjeta' },
  ps1: { name: 'PlayStation', format: 'CD-ROM' },
  ps2: { name: 'PlayStation 2', format: 'DVD' },
  ps3: { name: 'PlayStation 3', format: 'Blu-ray' },
  ps4: { name: 'PlayStation 4', format: 'Blu-ray' },
  ps5: { name: 'PlayStation 5', format: 'Blu-ray' },
  psp: { name: 'PSP', format: 'UMD' },
  vita: { name: 'PS Vita', format: 'Tarjeta' },
  xbox: { name: 'Xbox', format: 'DVD' },
  x360: { name: 'Xbox 360', format: 'DVD' },
  xone: { name: 'Xbox One', format: 'Blu-ray' },
  xseries: { name: 'Xbox Series X|S', format: 'Blu-ray' },
  sms: { name: 'Master System', format: 'Cartucho' },
  megadrive: { name: 'Mega Drive', format: 'Cartucho' },
  saturn: { name: 'Sega Saturn', format: 'CD-ROM' },
  dreamcast: { name: 'Dreamcast', format: 'GD-ROM' },
  pc: { name: 'PC', format: 'PC · DVD' },
  bluray: { name: 'Blu-ray', format: 'Blu-ray Disc' },
  uhd: { name: '4K Ultra HD', format: '4K Ultra HD' },
};

/** Consolas de cada época (año del juego < límite), para los juegos de Steam (que no traen consola). */
const ERAS: [number, BoxPlatform[]][] = [
  [2001, ['ps1', 'n64', 'dreamcast', 'pc']],
  [2006, ['ps2', 'xbox', 'gamecube', 'pc']],
  [2013, ['ps3', 'x360', 'wii', 'pc']],
  [2017, ['ps4', 'xone', 'wiiu', 'pc']],
  [2020, ['ps4', 'xone', 'switch']],
  [Infinity, ['ps5', 'xseries', 'switch']],
];

/** La caja de un juego sin consola: una de su época, la misma para todas sus ediciones (sale de `key`, su id). */
export function boxPlatform(year: string | undefined, key: string): BoxPlatform {
  const y = Number(year) || 2020;
  const list = ERAS.find(([max]) => y < max)![1];
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

export function isBoxPlatform(p: string | undefined): p is BoxPlatform {
  return !!p && p in PLATFORMS;
}
