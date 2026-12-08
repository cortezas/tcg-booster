import { Card, RarityTier, tierScore } from '../models';
import { PulledCard } from './pack-opener';

/**
 * Carta "portada" del sobre de una expansión: como en los sobres reales, una carta
 * destacada del set. Preferimos ilustraciones (quedan mejor recortadas que las doradas)
 * y, dentro del nivel elegido, una fija por expansión (hash del id) para que cada
 * set tenga siempre la misma portada.
 */
/** Bolsa de LEGO cerrada, sin número (la genera `scripts/generate-bloques.ts`). */
export const LEGO_CLOSED_BAG = 'bloques/bolsas/bolsa.svg';

/** Portada del sobre de una expansión de LEGO: placa de tacos del color del tema (`scripts/generate-bloques.ts`). */
export function legoCover(expansionId: string): string {
  return `bloques/sobres/${expansionId}.svg`;
}

const COVER_PREFERENCE: readonly RarityTier[] = ['special', 'illustration', 'ultra', 'hyper', 'holo', 'rare'];

export function coverCard(
  cards: readonly Card[],
  tierOf: (rarity: string) => RarityTier,
  expansionId: string,
): Card | null {
  // LEGO: el sobre lleva la placa de tacos del color de su tema (una bolsa concreta, recortada, se veía a medias).
  const bag = cards.find((c) => c.bloques);
  if (bag) return { ...bag, imageSmall: legoCover(bag.expansionId), imageLarge: legoCover(bag.expansionId) };
  // Como los sobres reales: un Pokémon (o personaje), no un entrenador ni una energía.
  // (Ojo: la ingesta de TCGdex marca también entrenadores como "Pokémon"; los nombres con
  // posesivo — "Gladion's Final Battle" — son casi siempre entrenadores.)
  const isCreature = (c: Card) =>
    /pok[eé]mon|character|leader|unit|creature|monster|digimon|battle|champion|glimmer/i.test(c.supertype) &&
    !/['’]s\s/.test(c.name);
  // Cartas horizontales: recortadas en vertical se ve el texto (líderes y bases de Star Wars, campos de Riftbound).
  const isLandscape = (c: Card) => /^(Base|Battlefield)$/i.test(c.supertype) || (c.id.startsWith('swu-') && /leader/i.test(c.supertype));
  // Primero cartas con imagen de verdad (en WWE / NBA las que no la tienen llevan un dibujo propio, `data:`).
  const hasImage = (c: Card) => !c.imageSmall.startsWith('data:');
  for (const onlyImages of [true, false]) {
    for (const onlyCreatures of [true, false]) {
      for (const tier of COVER_PREFERENCE) {
        const pool = cards.filter(
          (c) =>
            tierOf(c.rarity) === tier &&
            (!onlyImages || hasImage(c)) &&
            c.supertype !== 'Energy' &&
            !isLandscape(c) &&
            (!onlyCreatures || isCreature(c)),
        );
        if (pool.length) return pool[hash(expansionId) % pool.length];
      }
    }
  }
  return cards[0] ?? null;
}

/**
 * Preaviso al rasgar el sobre: cada categoría tiene su propio fondo de explosión (no se ve nada con el sobre cerrado).
 * ultra = plata, illustration = nácar, special = arcoíris, hyper = oro, serial = numerada (cromo y cifras),
 * god = sobre dios (cósmico). Manda la mejor: dios > hiper > numerada > especial > ilustración > ultra.
 */
export type PackHint = 'none' | 'ultra' | 'illustration' | 'special' | 'serial' | 'hyper' | 'god';

export function packHint(cards: readonly (Pick<PulledCard, 'tier'> & { serial?: number })[], god = false): PackHint {
  if (god) return 'god';
  const best = Math.max(-1, ...cards.map((c) => tierScore(c.tier)));
  if (best >= tierScore('hyper')) return 'hyper';
  if (cards.some((c) => c.serial)) return 'serial';
  if (best >= tierScore('special')) return 'special';
  if (best >= tierScore('illustration')) return 'illustration';
  if (best >= tierScore('ultra')) return 'ultra';
  return 'none';
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const colorCache = new Map<string, Promise<string | null>>();

/**
 * Color dominante "vivo" de una imagen (para teñir el envoltorio). Necesita que el
 * servidor permita CORS (TCGdex sí; optcgapi no → null y se usa el color por defecto).
 */
/**
 * optcgapi.com no da CORS: sus imágenes se piden por el proxy del mismo dominio (/op-img/ en vercel.json
 * y proxy.conf.json en `ng serve`), así se pueden leer en un canvas y el SW las guarda.
 */
export function proxiedImage(url: string): string {
  return url
    .replace(/^https:\/\/optcgapi\.com\/media\//, '/op-img/')
    .replace(/^https:\/\/tcgplayer-cdn\.tcgplayer\.com\//, '/tcgp-img/');
}

export function dominantColor(url: string): Promise<string | null> {
  let p = colorCache.get(url);
  if (!p) {
    p = readColor(proxiedImage(url));
    colorCache.set(url, p);
  }
  return p;
}

/**
 * Primero con fetch (modo CORS) + createImageBitmap: Safari reutiliza la <img> ya cargada sin CORS y
 * el canvas quedaba "contaminado" (en iPhone el sobre salía siempre del color por defecto). Si falla
 * (navegador sin createImageBitmap, SVG…), se prueba con una <img crossOrigin> y una URL distinta.
 */
async function readColor(src: string): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  try {
    const res = await fetch(src, { mode: 'cors', credentials: 'omit' });
    if (res.ok && typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(await res.blob());
      try {
        return sample(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close();
      }
    }
  } catch {
    /* se prueba con <img> */
  }
  return new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        resolve(sample(img, img.naturalWidth, img.naturalHeight));
      } catch {
        resolve(null); // lienzo "contaminado" (sin CORS)
      }
    };
    img.onerror = () => resolve(null);
    // Parámetro propio: que Safari no reutilice la copia sin CORS de su caché de imágenes.
    img.src = src.startsWith('data:') ? src : `${src}${src.includes('?') ? '&' : '?'}tb-color`;
  });
}

function sample(source: CanvasImageSource, width: number, height: number): string | null {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  // Solo la ventana de la ilustración (parte alta de la carta).
  ctx.drawImage(source, 0, height * 0.1, width, height * 0.42, 0, 0, size, size);
  return pickVivid(ctx.getImageData(0, 0, size, size).data);
}

/** Media de los píxeles más saturados, aclarada lo justo para que luzca como metal. */
export function pickVivid(rgba: Uint8ClampedArray): string | null {
  let r = 0;
  let g = 0;
  let b = 0;
  let weight = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const [pr, pg, pb] = [rgba[i], rgba[i + 1], rgba[i + 2]];
    const max = Math.max(pr, pg, pb);
    const min = Math.min(pr, pg, pb);
    const sat = max === 0 ? 0 : (max - min) / max;
    const light = max / 255;
    // Peso: colores saturados y ni muy oscuros ni quemados.
    const w = sat * sat * (light > 0.2 && light < 0.97 ? 1 : 0.1);
    r += pr * w;
    g += pg * w;
    b += pb * w;
    weight += w;
  }
  if (weight < 0.5) return null;
  const k = 1 / weight;
  // La media tiende a gris: se lleva a un tono vivo (saturación y luz de "metal de color").
  const [h, s] = rgbToHsl(r * k, g * k, b * k);
  return `hsl(${Math.round(h)} ${Math.round(Math.max(s, 0.62) * 100)}% 52%)`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
