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
  /** Pokémon / Trainer / Energy (o el equivalente en otros juegos). */
  supertype: string;
  subtypes?: string[];
  /** Línea de tipo completa ("Legendary Creature — Elf"), en juegos que la tienen (Magic). */
  typeLine?: string;
  /** Ilustrador, si la fuente lo da en los datos (Magic). */
  artist?: string;
}
