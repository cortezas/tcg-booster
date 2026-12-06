/*
 * Service worker de TCG Booster = caché de imágenes de cartas + el de Angular (ngsw-worker.js).
 *
 * Por qué no basta con ngsw: las <img> de otro dominio se piden en modo "no-cors" y la respuesta es
 * opaca; Angular no guarda respuestas opacas, así que las cartas no se veían sin red. Aquí las pedimos
 * nosotros en modo CORS (TCGdex lo permite) y las guardamos en una caché propia ("primero caché").
 * optcgapi.com no da CORS ni cabeceras de caché: se pide a través de /op-img/ (proxy en vercel.json),
 * que es del mismo dominio, así que también se guarda. Vale para las URL antiguas guardadas en la BD.
 *
 * Este listener se registra ANTES de importar ngsw: el primero que llama a respondWith gana.
 */
const IMG_CACHE = 'tb-card-images-v1';
const MAX_IMAGES = 9000;
let putsSinceTrim = 0;

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  let target = null;
  if (
    url.hostname === 'assets.tcgdex.net' ||
    url.hostname === 'images.pokemontcg.io' ||
    url.hostname === 'cards.scryfall.io' ||
    url.hostname === 'svgs.scryfall.io' ||
    url.hostname === 'upload.wikimedia.org' ||
    url.hostname === 'ddragon.leagueoflegends.com' ||
    url.hostname === 'thumb.wikimedia.org'
  ) {
    target = req.url;
  } else if (url.hostname === 'optcgapi.com' && url.pathname.startsWith('/media/')) {
    target = self.location.origin + '/op-img/' + url.pathname.slice('/media/'.length) + url.search;
  } else if (url.hostname === 'community.akamai.steamstatic.com' && url.pathname.startsWith('/economy/image/')) {
    // Armas de CS2 (Steam, sin CORS): por el proxy /cs2-img/ de vercel.json.
    target = self.location.origin + '/cs2-img/' + url.pathname.slice('/economy/image/'.length) + url.search;
  } else if (url.hostname === 'tcgplayer-cdn.tcgplayer.com') {
    // Dragon Ball (TCGplayer): sin CORS, por el proxy /tcgp-img/ de vercel.json.
    target = self.location.origin + '/tcgp-img' + url.pathname + url.search;
  } else if (url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/sign/card-images/')) {
    // Fotos subidas por el admin (WWE): URL firmada estable durante 30 días (CardImagesService).
    target = req.url;
  } else if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/op-img/') || url.pathname.startsWith('/tcgp-img/') || url.pathname.startsWith('/cs2-img/'))
  ) {
    target = req.url;
  }
  if (!target) return;
  event.respondWith(cardImage(req, target));
});

async function cardImage(req, target) {
  const cache = await caches.open(IMG_CACHE);
  const hit = await cache.match(target);
  if (hit) return hit;
  try {
    const res = await fetch(target, { mode: 'cors', credentials: 'omit' });
    if (res.ok) {
      cache.put(target, res.clone()).then(() => trim(cache)).catch(() => undefined);
      return res;
    }
    throw new Error('HTTP ' + res.status);
  } catch {
    // Sin CORS o sin proxy (p. ej. en local): como lo habría pedido el navegador.
    return fetch(req);
  }
}

/** Mantiene la caché acotada: borra las más antiguas (keys() va en orden de inserción). */
async function trim(cache) {
  if (++putsSinceTrim < 50) return;
  putsSinceTrim = 0;
  const keys = await cache.keys();
  const extra = keys.length - MAX_IMAGES;
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

importScripts('./ngsw-worker.js');
