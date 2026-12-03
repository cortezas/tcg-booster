/**
 * Expansiones extra de Cómics · Marvel y DC (para `scripts/ingest-comics.ts`): personajes y grandes sagas.
 *
 * - Personajes: una expansión por editorial con los personajes de más apariciones de Comic Vine (retrato del personaje).
 * - Sagas: cada una es una expansión con los números de su arco argumental (`story_arc` de Comic Vine), en orden de
 *   publicación. `search` es el nombre en Comic Vine (búsqueda «contiene»); `cvId` si la búsqueda no lo encuentra o
 *   coge otro (Comic Vine los llama «"Serie" Nombre»). La trilogía de Galactus no está como arco en Comic Vine.
 */
export interface ComicArc {
  id: string;
  publisher: 'Marvel' | 'DC';
  /** Nombre de la expansión (en español si tiene título conocido aquí). */
  name: string;
  search: string;
  /** Id de Comic Vine del arco (4045-<id>) si la búsqueda no basta. */
  cvId?: number;
}

export const CHARACTER_SETS = [
  { id: 'personajes-marvel', publisher: 'Marvel' as const, name: 'Personajes Marvel', size: 500 },
  { id: 'personajes-dc', publisher: 'DC' as const, name: 'Personajes DC', size: 500 },
];

export const COMIC_ARCS: ComicArc[] = [
  // Marvel
  { id: 'saga-kree-skrull', publisher: 'Marvel', name: 'La guerra Kree-Skrull', search: 'Kree-Skrull War', cvId: 55742 },
  { id: 'saga-fenix-oscura', publisher: 'Marvel', name: 'La saga de Fénix Oscura', search: 'The Dark Phoenix Saga', cvId: 42183 },
  { id: 'saga-secret-wars', publisher: 'Marvel', name: 'Secret Wars (1984)', search: 'Secret Wars' },
  { id: 'saga-born-again', publisher: 'Marvel', name: 'Daredevil: Born Again', search: 'Born Again' },
  { id: 'saga-ultima-caceria', publisher: 'Marvel', name: 'La última cacería de Kraven', search: "Kraven's Last Hunt" },
  { id: 'saga-masacre-mutante', publisher: 'Marvel', name: 'La masacre mutante', search: 'Mutant Massacre' },
  { id: 'saga-inferno', publisher: 'Marvel', name: 'Inferno', search: 'Inferno' },
  { id: 'saga-guantelete', publisher: 'Marvel', name: 'El guantelete del infinito', search: 'The Infinity Gauntlet', cvId: 42233 },
  { id: 'saga-maximum-carnage', publisher: 'Marvel', name: 'Maximum Carnage', search: 'Maximum Carnage' },
  { id: 'saga-era-apocalipsis', publisher: 'Marvel', name: 'La era de Apocalipsis', search: 'Age of Apocalypse' },
  { id: 'saga-onslaught', publisher: 'Marvel', name: 'Onslaught', search: 'Onslaught' },
  { id: 'saga-vengadores-desunidos', publisher: 'Marvel', name: 'Vengadores desunidos', search: 'Avengers Disassembled', cvId: 43625 },
  { id: 'saga-house-of-m', publisher: 'Marvel', name: 'House of M', search: 'House of M' },
  { id: 'saga-planeta-hulk', publisher: 'Marvel', name: 'Planeta Hulk', search: 'Planet Hulk' },
  { id: 'saga-civil-war', publisher: 'Marvel', name: 'Civil War', search: 'Civil War' },
  { id: 'saga-aniquilacion', publisher: 'Marvel', name: 'Aniquilación', search: 'Annihilation' },
  { id: 'saga-world-war-hulk', publisher: 'Marvel', name: 'World War Hulk', search: 'World War Hulk' },
  { id: 'saga-complejo-mesias', publisher: 'Marvel', name: 'Complejo de Mesías', search: 'Messiah Complex' },
  { id: 'saga-invasion-secreta', publisher: 'Marvel', name: 'Invasión secreta', search: 'Secret Invasion' },
  { id: 'saga-viejo-logan', publisher: 'Marvel', name: 'El viejo Logan', search: 'Old Man Logan' },
  { id: 'saga-asedio', publisher: 'Marvel', name: 'Asedio', search: 'Siege', cvId: 55985 },
  // DC
  { id: 'saga-crisis', publisher: 'DC', name: 'Crisis en Tierras Infinitas', search: 'Crisis on Infinite Earths' },
  { id: 'saga-batman-ano-uno', publisher: 'DC', name: 'Batman: Año uno', search: 'Batman: Year One', cvId: 42224 },
  { id: 'saga-contrato-judas', publisher: 'DC', name: 'El contrato de Judas', search: 'The Judas Contract', cvId: 40760 },
  { id: 'saga-muerte-familia-87', publisher: 'DC', name: 'Una muerte en la familia', search: 'A Death in the Family' },
  { id: 'saga-muerte-superman', publisher: 'DC', name: 'La muerte de Superman', search: 'The Death of Superman', cvId: 41233 },
  { id: 'saga-reinado-supermen', publisher: 'DC', name: 'El reinado de los Superman', search: 'Reign of the Supermen' },
  { id: 'saga-knightfall', publisher: 'DC', name: 'Knightfall', search: 'Knightfall' },
  { id: 'saga-zero-hour', publisher: 'DC', name: 'Hora cero', search: 'Zero Hour' },
  { id: 'saga-largo-halloween', publisher: 'DC', name: 'El largo Halloween', search: 'The Long Halloween' },
  { id: 'saga-tierra-de-nadie', publisher: 'DC', name: 'Tierra de nadie', search: "No Man's Land" },
  { id: 'saga-hush', publisher: 'DC', name: 'Batman: Silencio', search: 'Hush' },
  { id: 'saga-crisis-identidad', publisher: 'DC', name: 'Crisis de identidad', search: 'Identity Crisis' },
  { id: 'saga-crisis-infinita', publisher: 'DC', name: 'Crisis infinita', search: 'Infinite Crisis' },
  { id: 'saga-sinestro-corps', publisher: 'DC', name: 'La guerra de los Sinestro Corps', search: 'Sinestro Corps War' },
  { id: 'saga-crisis-final', publisher: 'DC', name: 'Crisis final', search: 'Final Crisis' },
  { id: 'saga-noche-mas-oscura', publisher: 'DC', name: 'La noche más oscura', search: 'Blackest Night' },
  { id: 'saga-flashpoint', publisher: 'DC', name: 'Flashpoint', search: 'Flashpoint' },
  { id: 'saga-corte-buhos', publisher: 'DC', name: 'La corte de los búhos', search: 'Court of Owls' },
  { id: 'saga-muerte-familia-12', publisher: 'DC', name: 'La muerte de la familia', search: 'Death of the Family' },
  { id: 'saga-guerra-darkseid', publisher: 'DC', name: 'La guerra de Darkseid', search: 'The Darkseid War', cvId: 58442 },
];
