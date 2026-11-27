import type { Card, Expansion } from '../../../src/app/core/models';
import { pokemonEraForSeries } from '../../../src/app/core/data/adapters/pokemon/pokemon-eras';
import { RateLimitedClient } from '../http';
import type { IngestSource } from '../ingest-source';

const API = 'https://api.pokemontcg.io/v2';
const PAGE_SIZE = 250;

interface ApiPage<T> {
  data: T[];
  page: number;
  pageSize: number;
  count: number;
  totalCount: number;
}

interface ApiSet {
  id: string;
  name: string;
  series: string;
  printedTotal: number;
  total: number;
  releaseDate: string; // "1999/01/09"
  images: { symbol: string; logo: string };
}

interface ApiCard {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  supertype: string;
  subtypes?: string[];
  images: { small: string; large: string };
}

/**
 * Fuente pokemontcg.io v2.
 * Sin API key: ~30 peticiones/min y 1000/día → intervalo de 2,1 s.
 * Con API key (X-Api-Key): límites mucho mayores → intervalo de 250 ms.
 */
export class PokemonTcgIoSource implements IngestSource {
  readonly gameId = 'pokemon';
  private readonly client: RateLimitedClient;

  constructor(apiKey?: string) {
    this.client = new RateLimitedClient({
      minIntervalMs: apiKey ? 250 : 2100,
      maxRetries: 6,
      headers: apiKey ? { 'X-Api-Key': apiKey } : {},
    });
  }

  async fetchExpansions(): Promise<Expansion[]> {
    const sets = await this.fetchAll<ApiSet>(`${API}/sets?orderBy=releaseDate`);
    return sets.map((s) => ({
      id: s.id,
      gameId: 'pokemon',
      name: s.name,
      series: s.series,
      era: pokemonEraForSeries(s.series),
      releaseDate: s.releaseDate.replaceAll('/', '-'),
      logoUrl: s.images.logo,
      symbolUrl: s.images.symbol,
      totalCards: s.total,
      printedTotal: s.printedTotal,
    }));
  }

  async fetchCards(expansion: Expansion): Promise<Card[]> {
    const q = encodeURIComponent(`set.id:${expansion.id}`);
    const select = 'id,name,number,rarity,supertype,subtypes,images';
    const cards = await this.fetchAll<ApiCard>(`${API}/cards?q=${q}&select=${select}`);
    return cards
      .map((c) => ({
        id: c.id,
        expansionId: expansion.id,
        number: c.number,
        name: c.name,
        // Algunas cartas antiguas o energías no traen rareza.
        rarity: c.rarity ?? 'Common',
        imageSmall: c.images.small,
        imageLarge: c.images.large,
        supertype: c.supertype,
        ...(c.subtypes?.length ? { subtypes: c.subtypes } : {}),
      }))
      .sort(compareCardNumbers);
  }

  private async fetchAll<T>(baseUrl: string): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1; ; page++) {
      const sep = baseUrl.includes('?') ? '&' : '?';
      const res = await this.client.getJson<ApiPage<T>>(
        `${baseUrl}${sep}page=${page}&pageSize=${PAGE_SIZE}`,
      );
      out.push(...res.data);
      if (out.length >= res.totalCount || res.data.length === 0) return out;
    }
  }
}

/** Ordena "1", "2", "10", "TG01", "SV12"... de forma natural. */
export function compareCardNumbers(a: { number: string }, b: { number: string }): number {
  return a.number.localeCompare(b.number, 'en', { numeric: true });
}
