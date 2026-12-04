/**
 * Ingesta de Magic: The Gathering desde Scryfall (https://scryfall.com/docs/api): gratis, sin key, con CORS.
 * Condiciones de Scryfall: imágenes enlazadas desde cards.scryfall.io, sin recortar el nombre del artista ni el
 * copyright, uso gratuito y citando la fuente (la app lo hace en la ficha). Contenido de fans (Wizards).
 *   npx tsx scripts/ingest-magic.ts [--only=blb,dsk] [--since=2023-01-01]
 * Escribe src/assets/data/magic/sets.json y cards/<set>.json. Solo expansiones y básicos ("expansion", "core").
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';
import { RateLimitedClient } from './ingest/http';

const API = 'https://api.scryfall.com';
/** Colecciones pequeñas o de complemento que no se venden en sobres propios. */
// tsb: Time Spiral Timeshifted no es un sobre (121 cartas "Special" = una híper en cada sobre, 05-12-2026).
const SKIP = new Set(['big', 'mat', 'tsb']);

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args['only'] ? new Set(String(args['only']).split(',')) : null;
const since = String(args['since'] ?? '2023-01-01');

// Scryfall pide un User-Agent propio y Accept; 10 peticiones/s como mucho.
const client = new RateLimitedClient({
  minIntervalMs: 120,
  maxRetries: 6,
  headers: { 'User-Agent': 'TCGBoosterIngest/1.0', Accept: 'application/json' },
});

interface ScrySet {
  code: string;
  name: string;
  set_type: string;
  released_at: string;
  digital: boolean;
  card_count: number;
  icon_svg_uri: string;
}

interface ScryCard {
  id: string;
  name: string;
  collector_number: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'mythic' | 'special' | 'bonus';
  type_line?: string;
  border_color: string;
  frame_effects?: string[];
  full_art: boolean;
  booster: boolean;
  image_uris?: { small: string; normal: string; large: string };
  card_faces?: {
    image_uris?: { small: string; normal: string; large: string };
    type_line?: string;
    printed_name?: string;
    printed_type_line?: string;
  }[];
  artist?: string;
  printed_name?: string;
  printed_type_line?: string;
  prices?: { eur?: string | null; eur_foil?: string | null };
}

const outDir = join(process.cwd(), 'src/assets/data/magic');

/**
 * Rareza canónica: la de Scryfall en inglés y, si es una versión especial (sin borde, showcase, arte
 * extendido…), "<Rareza> Variant". Las tierras básicas van aparte para su hueco del sobre.
 */
export function magicRarity(c: ScryCard): string {
  const type = c.type_line ?? c.card_faces?.[0]?.type_line ?? '';
  const base = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', mythic: 'Mythic', special: 'Special', bonus: 'Special' }[
    c.rarity
  ];
  if (/^Basic Land/.test(type)) return 'Basic Land';
  const effects = c.frame_effects ?? [];
  const variant =
    c.border_color === 'borderless' ||
    effects.includes('showcase') ||
    effects.includes('extendedart') ||
    effects.includes('inverted') ||
    (c.full_art && !/Land/.test(type));
  return variant && base !== 'Special' ? `${base} Variant` : base;
}

function supertype(c: ScryCard): string {
  const type = (c.type_line ?? c.card_faces?.[0]?.type_line ?? '').split('—')[0];
  for (const t of ['Creature', 'Planeswalker', 'Instant', 'Sorcery', 'Enchantment', 'Artifact', 'Battle', 'Land']) {
    if (type.includes(t)) return t;
  }
  return 'Other';
}

async function allCards(code: string, lang = 'en'): Promise<ScryCard[]> {
  const out: ScryCard[] = [];
  let url: string | null =
    `${API}/cards/search?q=${encodeURIComponent(`set:${code} unique:prints lang:${lang}`)}&order=set&include_variations=true`;
  while (url) {
    let page: { data: ScryCard[]; has_more: boolean; next_page?: string };
    try {
      page = await client.getJson(url);
    } catch (err) {
      // Sin impresiones en ese idioma: Scryfall responde 404.
      if (lang !== 'en' && /404/.test(String(err))) return out;
      throw err;
    }
    out.push(...page.data);
    url = page.has_more && page.next_page ? page.next_page : null;
  }
  return out;
}

async function main(): Promise<void> {
  const { data } = await client.getJson<{ data: ScrySet[] }>(`${API}/sets`);
  const today = new Date().toISOString().slice(0, 10);
  const sets = data
    .filter((s) => ['expansion', 'core'].includes(s.set_type) && !s.digital && !SKIP.has(s.code))
    .filter((s) => s.released_at >= since && s.released_at <= today)
    .filter((s) => !only || only.has(s.code));
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  const resume = !!args['resume'];
  /** Código de Scryfall → id en la app (nombres de archivo reservados en Windows: con.json no se puede crear). */
  const safeId = (code: string) => (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(code) ? `${code}-set` : code);
  for (const [i, set] of sets.entries()) {
    const cardsFile = join(outDir, 'cards', `${safeId(set.code)}.json`);
    // --resume: las expansiones ya descargadas no se vuelven a pedir (solo se añaden a sets.json).
    if (resume && existsSync(cardsFile)) {
      const unique = JSON.parse(readFileSync(cardsFile, 'utf8')) as Card[];
      expansions.push(expansionOf(set, unique, safeId(set.code)));
      continue;
    }
    let raw: ScryCard[];
    try {
      raw = await allCards(set.code);
    } catch (err) {
      // Algunas expansiones no tienen cartas en inglés (p. ej. 4bb, ediciones en otros idiomas): se saltan.
      console.warn(`[${i + 1}/${sets.length}] ${set.code} ${set.name}: se salta (${(err as Error).message})`);
      continue;
    }
    const cards: Card[] = raw
      .filter((c) => c.image_uris || c.card_faces?.[0]?.image_uris)
      .map((c) => {
        const img = c.image_uris ?? c.card_faces![0].image_uris!;
        return {
          id: `mtg-${safeId(set.code)}-${c.collector_number}`,
          expansionId: safeId(set.code),
          number: c.collector_number,
          name: c.name,
          rarity: magicRarity(c),
          imageSmall: img.normal,
          imageLarge: img.large,
          ...(c.card_faces?.[1]?.image_uris ? { imageBack: c.card_faces[1].image_uris.large } : {}),
          supertype: supertype(c),
          typeLine: c.type_line ?? c.card_faces?.map((f) => f.type_line).join(' // '),
          ...(c.artist ? { artist: c.artist } : {}),
        };
      });
    const ids = new Set<string>();
    const unique = cards.filter((c) => !ids.has(c.id) && !!ids.add(c.id));
    writeFileSync(join(outDir, 'cards', `${safeId(set.code)}.json`), JSON.stringify(unique));

    // Precios de Cardmarket (EUR) que da Scryfall: t = normal, r = foil (se guarda como "holo inverso").
    const prices: Record<string, { t: number; r?: number }> = {};
    for (const c of raw) {
      const id = `mtg-${safeId(set.code)}-${c.collector_number}`;
      const t = Number(c.prices?.eur ?? NaN);
      const f = Number(c.prices?.eur_foil ?? NaN);
      if (t > 0) prices[id] = { t, ...(f > 0 ? { r: f } : {}) };
      else if (f > 0) prices[id] = { t: f };
    }
    mkdirSync(join(outDir, 'prices'), { recursive: true });
    writeFileSync(
      join(outDir, 'prices', `${safeId(set.code)}.json`),
      JSON.stringify({ updated: new Date().toISOString(), v: 3, prices }),
    );

    // Español: nombre, tipo e imagen de la impresión en español (mismo número de coleccionista).
    const es: Record<string, { n: string; t?: string; u?: string; ul?: string; ub?: string }> = {};
    for (const c of await allCards(set.code, 'es')) {
      const id = `mtg-${safeId(set.code)}-${c.collector_number}`;
      if (!ids.has(id)) continue;
      const name = c.printed_name ?? c.card_faces?.map((f) => f.printed_name).filter(Boolean).join(' // ');
      const img = c.image_uris ?? c.card_faces?.[0]?.image_uris;
      if (!name) continue;
      const type = c.printed_type_line ?? c.card_faces?.map((f) => f.printed_type_line).filter(Boolean).join(' // ');
      const back = c.card_faces?.[1]?.image_uris?.large;
      es[id] = { n: name, ...(type ? { t: type } : {}), ...(img ? { u: img.normal, ul: img.large } : {}), ...(back ? { ub: back } : {}) };
    }
    mkdirSync(join(outDir, 'es', 'cards'), { recursive: true });
    writeFileSync(join(outDir, 'es', 'cards', `${safeId(set.code)}.json`), JSON.stringify(es));
    expansions.push(expansionOf(set, unique, safeId(set.code)));
    const count = (r: string) => unique.filter((c) => c.rarity.startsWith(r)).length;
    console.log(
      `[${i + 1}/${sets.length}] ${set.code} ${set.name}: ${unique.length} cartas ` +
        `(C ${count('Common')}, U ${count('Uncommon')}, R ${count('Rare')}, M ${count('Mythic')}, ` +
        `variantes ${unique.filter((c) => c.rarity.endsWith('Variant')).length}; ` +
        `${Object.keys(prices).length} con precio, ${Object.keys(es).length} en español)`,
    );
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
}

function expansionOf(set: ScrySet, unique: Card[], id = set.code): Expansion {
  // Portada: una mítica (variante si hay); en las antiguas, sin míticas, una rara.
  const cover =
    unique.find((c) => c.rarity === 'Mythic Variant') ?? unique.find((c) => c.rarity === 'Mythic') ?? unique.find((c) => c.rarity === 'Rare');
  return {
    id,
    gameId: 'magic',
    name: set.name,
    series: set.released_at.slice(0, 4),
    era: 'PLAY',
    releaseDate: set.released_at,
    logoUrl: '',
    symbolUrl: set.icon_svg_uri,
    ...(cover ? { coverUrl: cover.imageSmall } : {}),
    totalCards: unique.length,
  };
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
