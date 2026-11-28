import type { Card, Expansion } from '../../../src/app/core/models';
import { pokemonEraForTcgdexSerie } from '../../../src/app/core/data/adapters/pokemon/pokemon-eras';
import { RateLimitedClient } from '../http';
import type { IngestSource } from '../ingest-source';
import { compareCardNumbers } from './pokemon-tcg-io.source';

/**
 * Fuente TCGdex (https://tcgdex.dev): gratuita, sin API key, de código abierto.
 * Sustituye a pokemontcg.io, que está deprecada.
 *
 * Peticiones:
 *  - GET /sets                 → lista de expansiones (breve)
 *  - GET /sets/{id}            → detalle (serie, fecha, logo) + cartas breves (id, localId, name, image)
 *  - GET /rarities/{rareza}    → ids de todas las cartas de esa rareza (para no pedir carta a carta)
 *  - GET /cards/{id}           → solo para cartas que no salgan en ninguna rareza (respaldo)
 *
 * Las rarezas se traducen a los nombres de pokemontcg.io, que son los que usan
 * pokemon.pack-configs.json, pokemonRarityTier() y POKEMON_RARITY_LABELS_ES.
 */
const API = 'https://api.tcgdex.net/v2';

/** Series que no son sobres físicos (TCG Pocket es un juego digital con otro sistema). */
const EXCLUDED_SERIES = new Set(['tcgp']);

interface TcgdexCardBrief {
  id: string;
  localId: string;
  name: string;
  image?: string;
}

interface TcgdexSetBrief {
  id: string;
  name: string;
  logo?: string;
  symbol?: string;
  cardCount: { total: number; official: number };
}

interface TcgdexSet extends TcgdexSetBrief {
  releaseDate: string;
  serie: { id: string; name: string };
  cards: TcgdexCardBrief[];
}

interface TcgdexCard extends TcgdexCardBrief {
  rarity?: string;
  category?: string;
  stage?: string;
  variants?: { normal?: boolean; reverse?: boolean; holo?: boolean; firstEdition?: boolean };
}

/** Rarezas de TCGdex → nombre canónico (pokemontcg.io). */
const RARITY_TO_CANONICAL: Record<string, string> = {
  common: 'Common',
  none: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  promo: 'Promo',
  'rare holo': 'Rare Holo',
  'holo rare': 'Rare Holo',
  'holo rare v': 'Rare Holo V',
  'holo rare vmax': 'Rare Holo VMAX',
  'holo rare vstar': 'Rare Holo VSTAR',
  'rare holo lv.x': 'Rare Holo LV.X',
  'rare prime': 'Rare Prime',
  legend: 'LEGEND',
  'amazing rare': 'Amazing Rare',
  'radiant rare': 'Radiant Rare',
  'ace spec rare': 'ACE SPEC Rare',
  'classic collection': 'Classic Collection',
  'double rare': 'Double Rare',
  'ultra rare': 'Ultra Rare',
  'full art trainer': 'Ultra Rare',
  'illustration rare': 'Illustration Rare',
  'character rare': 'Trainer Gallery Rare Holo',
  'special illustration rare': 'Special Illustration Rare',
  'character super rare': 'Special Illustration Rare',
  'hyper rare': 'Hyper Rare',
  'mega hyper rare': 'Mega Hyper Rare',
  'secret rare': 'Rare Secret',
  'black white rare': 'Rare Secret',
  'shiny rare': 'Shiny Rare',
  'shiny rare v': 'Shiny Rare',
  'shiny rare vmax': 'Shiny Rare',
  'shiny ultra rare': 'Shiny Ultra Rare',
  'triple rare': 'Ultra Rare',

  // 30th Celebration y otros sets especiales de Megaevolución
  'pikachu rare': 'Illustration Rare',
  'rgb rare': 'Special Illustration Rare',
  'futuristic rare': 'Special Illustration Rare',
  'mega attack rare': 'Ultra Rare',
};

/** Eras en las que todas las raras son holo: no se separan en "Rare Holo". */
const ALL_RARES_HOLO_SERIES = new Set(['sv', 'me']);

/** Eras en las que pokemontcg.io (y por tanto los PackConfig) llama "Rare Ultra" a las full art. */
const RARE_ULTRA_SERIES = new Set(['dp', 'pl', 'hgss', 'col', 'bw', 'xy', 'sm', 'swsh']);

/**
 * Rareza de TCGdex → nombre canónico de pokemontcg.io, teniendo en cuenta la serie,
 * porque pokemontcg.io no usa el mismo nombre en todas las eras.
 */
export function canonicalRarity(rarity: string | undefined, serieId = ''): string {
  if (!rarity) return 'Common';
  const name = RARITY_TO_CANONICAL[rarity.trim().toLowerCase()] ?? rarity;
  if (name === 'Ultra Rare' && RARE_ULTRA_SERIES.has(serieId)) return 'Rare Ultra';
  if (serieId === 'sm' && name === 'Shiny Rare') return 'Rare Shiny';
  if (serieId === 'sm' && name === 'Shiny Ultra Rare') return 'Rare Shiny GX';
  if (serieId === 'sv' && name === 'Rare Secret') return 'Hyper Rare';
  return name;
}

/**
 * id de carta → categoría ("Trainer" / "Energy"; el resto son Pokémon). TCGdex devuelve la categoría
 * entera en /categories/{nombre}: 2 peticiones en vez de una por carta.
 */
export async function fetchCategoryMap(
  client = new RateLimitedClient({ minIntervalMs: 120, maxRetries: 6 }),
  lang = 'en',
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const name of ['Trainer', 'Energy']) {
    const res = await client.getJson<{ cards?: TcgdexCardBrief[] }>(`${API}/${lang}/categories/${name}`);
    for (const c of res.cards ?? []) map.set(c.id, name);
  }
  return map;
}

export class TcgdexSource implements IngestSource {
  readonly gameId = 'pokemon';
  /**
   * Checkpoint propio: no se mezcla con lo descargado de pokemontcg.io.
   * v2: distingue "Rare Holo" por variantes (la v1 dejaba las holo como "Rare").
   * supertype sale de /categories (antes casi todo salía "Pokémon"; arreglado con fix-pokemon-categories.ts).
   */
  readonly checkpointName = 'pokemon-tcgdex-v2';

  private readonly client = new RateLimitedClient({ minIntervalMs: 120, maxRetries: 6 });
  private readonly sets = new Map<string, TcgdexSet>();
  private rarityById: Map<string, string> | null = null;
  private categoryById: Promise<Map<string, string>> | null = null;
  lastFetchNote?: string;

  constructor(private readonly lang = 'en') {}

  async fetchExpansions(): Promise<Expansion[]> {
    const briefs = await this.client.getJson<TcgdexSetBrief[]>(`${API}/${this.lang}/sets`);
    console.log(`  ${briefs.length} sets en TCGdex; leyendo detalles…`);
    const out: Expansion[] = [];
    for (const brief of briefs) {
      const set = await this.client.getJson<TcgdexSet>(`${API}/${this.lang}/sets/${encodeURIComponent(brief.id)}`);
      if (EXCLUDED_SERIES.has(set.serie.id) || !set.cards?.length) continue;
      this.sets.set(set.id, set);
      out.push({
        id: set.id,
        gameId: 'pokemon',
        name: set.name,
        series: set.serie.name,
        era: pokemonEraForTcgdexSerie(set.serie.id),
        releaseDate: set.releaseDate,
        logoUrl: set.logo ? `${set.logo}.png` : '',
        symbolUrl: set.symbol ? `${set.symbol}.png` : '',
        totalCards: set.cardCount.total,
        printedTotal: set.cardCount.official,
      });
    }
    return out.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  }

  async fetchCards(expansion: Expansion): Promise<Card[]> {
    const set =
      this.sets.get(expansion.id) ??
      (await this.client.getJson<TcgdexSet>(`${API}/${this.lang}/sets/${encodeURIComponent(expansion.id)}`));
    const rarities = await this.rarityMap();
    this.categoryById ??= fetchCategoryMap(this.client, this.lang);
    const categories = await this.categoryById;

    const cards: Card[] = [];
    let missingImage = 0;
    for (const brief of set.cards) {
      // Sin imagen no hay carta que enseñar: se omite (TCGdex aún no tiene todas).
      if (!brief.image) {
        missingImage++;
        continue;
      }
      let rarity = rarities.get(brief.id);
      let detail: TcgdexCard | null = null;
      // Sin rareza indexada, o "Rare" (TCGdex no separa las holo): hace falta el detalle.
      if (rarity === undefined || canonicalRarity(rarity) === 'Rare') {
        detail = await this.client.getJson<TcgdexCard>(`${API}/${this.lang}/cards/${encodeURIComponent(brief.id)}`);
        rarity = detail.rarity ?? rarity;
      }
      let canonical = canonicalRarity(rarity, set.serie.id);
      // Holo de verdad: solo existe en versión holo (sin impresión normal).
      // En SV y Megaevolución todas las raras son holo y los PackConfig las llaman "Rare".
      if (
        canonical === 'Rare' &&
        !ALL_RARES_HOLO_SERIES.has(set.serie.id) &&
        detail?.variants?.holo &&
        !detail.variants.normal
      ) {
        canonical = 'Rare Holo';
      }
      cards.push({
        id: brief.id,
        expansionId: expansion.id,
        number: brief.localId,
        name: brief.name,
        rarity: canonical,
        imageSmall: `${brief.image}/low.webp`,
        imageLarge: `${brief.image}/high.webp`,
        // El detalle solo se pide para algunas cartas: la categoría sale del índice (entrenador/energía).
        supertype: categories.get(brief.id) ?? 'Pokémon',
        ...(detail?.stage ? { subtypes: [detail.stage] } : {}),
      });
    }
    this.lastFetchNote = missingImage ? `${missingImage} sin imagen en TCGdex, omitidas` : undefined;
    return cards.sort(compareCardNumbers);
  }

  /** id de carta → rareza original, a partir de /rarities (≈45 peticiones para todo el catálogo). */
  private async rarityMap(): Promise<Map<string, string>> {
    if (this.rarityById) return this.rarityById;
    const map = new Map<string, string>();
    try {
      const names = await this.client.getJson<string[]>(`${API}/${this.lang}/rarities`);
      for (const name of names) {
        const res = await this.client.getJson<{ cards?: TcgdexCardBrief[] } | TcgdexCardBrief[]>(
          `${API}/${this.lang}/rarities/${encodeURIComponent(name)}`,
        );
        const list = Array.isArray(res) ? res : (res.cards ?? []);
        for (const c of list) map.set(c.id, name);
      }
      console.log(`  Rarezas indexadas: ${map.size} cartas en ${names.length} rarezas`);
    } catch (err) {
      console.warn(`  ⚠ No se pudo indexar por rareza (${(err as Error).message}); se pedirá carta a carta.`);
    }
    this.rarityById = map;
    return map;
  }
}
