/**
 * Imagen de un arma o caja de CS2 servida desde nuestro dominio (`/cs2-img/`, proxy de `vercel.json` y de
 * `proxy.conf.json` en local): Steam no manda CORS y la inspección necesita la imagen como máscara (`mask-image`), que
 * solo funciona con imágenes del mismo origen. `size` usa el redimensionado de Steam (p. ej. 256 → «256fx256f»).
 * Las skins de Valorant (`media.valorant-api.com`, sin CORS) van igual por `/val-img/`, sin redimensionar.
 */
const STEAM = 'https://community.akamai.steamstatic.com/economy/image/';
const VALORANT = 'https://media.valorant-api.com/';

export function cs2Img(url: string | null | undefined, size?: number): string {
  if (!url) return '';
  if (url.startsWith(VALORANT)) return `/val-img/${url.slice(VALORANT.length)}`;
  if (!url.startsWith(STEAM)) return url;
  const path = url.slice(STEAM.length).replace(/\/\d+fx\d+f$/, '');
  return `/cs2-img/${path}${size ? `/${size}fx${size}f` : ''}`;
}
