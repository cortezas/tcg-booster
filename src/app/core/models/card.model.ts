export interface Card {
  id: string;
  expansionId: string;
  /** Número dentro de la expansión (string: hay números como "TG01" o "SV12"). */
  number: string;
  name: string;
  /** Rareza tal y como la da la fuente (p. ej. "Rare Holo", "Special Illustration Rare"). */
  rarity: string;
  // TODO(imagenes): alojar las imágenes en nuestro propio storage (Supabase Storage / Vercel Blob)
  // en vez de enlazar a la CDN de la fuente.
  imageSmall: string;
  imageLarge: string;
  /** Otra cara de las cartas de doble cara (Magic que se transforman, líderes de Dragon Ball). */
  imageBack?: string;
  /** Pokémon / Trainer / Energy (o el equivalente en otros juegos). */
  supertype: string;
  subtypes?: string[];
  /** Línea de tipo completa ("Legendary Creature — Elf"), en juegos que la tienen (Magic). */
  typeLine?: string;
  /** Datos extra para la ficha técnica (p. ej. personajes de cómic: nombre real, primera aparición, apariciones). */
  facts?: { label: string; value: string }[];
  /** Ilustrador, si la fuente lo da en los datos (Magic), o autor y licencia de la foto (fútbol). */
  artist?: string;
  /** Placa propia sobre la imagen (cartas hechas a partir de una foto, p. ej. fútbol). */
  plate?: { title: string; sub: string; color: string; color2?: string };
  /**
   * 'contain': la imagen no tiene forma de carta (p. ej. el arte de carga de LoL, más alargado) y se enseña entera,
   * centrada sobre la misma imagen difuminada, en vez de recortarla.
   * 'shape': la imagen ya es la carta entera con su propia forma y fondo transparente (Hearthstone): se ve tal cual,
   * sin fondo ni marco rectangular; el brillo de rareza sigue su contorno.
   */
  fit?: 'contain' | 'shape';
  /** (`fit: 'shape'`) Dónde está la carta dentro de la imagen, en fracciones: [izq, arriba, der, abajo]. Sin él, el de Hearthstone. */
  crop?: [number, number, number, number];
  /** Fondo detrás de una imagen recortada (trajes de Fortnite): degradado radial [centro, borde] del color de su rareza. */
  bg?: [string, string];
  /**
   * Carta apaisada (foto horizontal subida por el admin): en las rejillas va entera (`fit: 'contain'`) y la ficha la
   * enseña horizontal (`<app-holo-card landscape>`).
   */
  landscape?: boolean;
  /** Foto real subida por el admin (WWE, NBA): el holo va en toda la carta (no hay ventana de ilustración). */
  photo?: boolean;
  /** Objeto de una caja de armas (CS2, `scripts/ingest-cs2.ts`). */
  cs2?: Cs2Info;
  /** Vinilo (`scripts/ingest-vinyl.ts`): se dibuja como un disco con la portada (`<app-vinyl>`). */
  vinyl?: VinylInfo;
  /** Bloques: bolsa de un set (`scripts/generate-bloques.ts`); con todas las bolsas se monta en `/montar/<set>`. */
  bloques?: BloquesInfo;
  /** Videojuegos: edición y arte de Steam; se dibuja con `<app-game-card>`. */
  videogame?: VideoGameInfo;
  /**
   * Carta exclusiva (premio del pase: no sale en sobres, ni se fabrica ni se convierte). Rareza propia «Exclusiva»,
   * en rojo (`data-excl` en `<app-holo-card>`, estilos en `styles.scss`).
   */
  exclusive?: boolean;
}

export interface BloquesInfo {
  set: string;
  setName: string;
  /** Número del set original (referencia). */
  number: string;
  bag: number;
  bags: number;
  pieces: number;
  theme: string;
  /** Modelo LDraw empaquetado y comprimido con gzip (`.mpd.gz` en `public/bloques/`). */
  file: string;
  /** Foto del set montado (`public/bloques/fotos/<set>.webp`, generada con el modelo). */
  photo: string;
}

/** Acabado del vinilo (la rareza) y color del disco en los de color. */
export interface VideoGameInfo {
  /** Película (juego «Cine»): caja de Blu-ray / 4K en vez de la de una consola. Sin él, videojuego. */
  kind?: 'movie';
  finish: 'standard' | 'preorder' | 'deluxe' | 'fullart' | 'steelbook' | 'collector';
  /** Películas: nº de Óscar y duración en minutos (trasera de la caja). */
  oscars?: number;
  minutes?: number;
  /** Logo del juego en PNG transparente. */
  logo?: string;
  /** Captura del juego (Arte completo). */
  art?: string;
  /** Nota de Metacritic. */
  score?: number;
  /** Consola (`BoxPlatform` de `core/data/platforms.ts`); sin ella, una de la época del juego. */
  platform?: string;
  /** La carátula es la caja de verdad (ya trae la franja de la consola): no se le pone otra encima. */
  boxArt?: boolean;
}

export interface VinylInfo {
  finish: 'black' | 'color' | 'clear' | 'picture' | 'gold' | 'signed';
  color?: string;
  /** La canción más escuchada del disco y su fragmento de 30 s (iTunes, enlace estable), que suena al revelarlo. */
  track?: string;
  preview?: string;
}

/** Datos de un arma de CS2: arma y skin por separado, rango de desgaste (float) y si puede salir StatTrak™. */
export interface Cs2Info {
  weapon: string;
  skin: string;
  /** Rango de float de esa skin (p. ej. [0, 0.08]); sin él, no tiene desgaste (cuchillo de serie). */
  float?: [number, number];
  stattrak: boolean;
  kind?: 'knife' | 'glove';
}
