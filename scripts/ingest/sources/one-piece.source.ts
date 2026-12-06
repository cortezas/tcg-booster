import type { Card, Expansion } from '../../../src/app/core/models';
import { RateLimitedClient } from '../http';
import type { IngestSource } from '../ingest-source';

const API = 'https://optcgapi.com/api';

interface OptcgSetBrief {
  set_id: string;
  set_name: string;
}

interface OptcgCard {
  card_name: string;
  set_id: string;
  rarity: string;
  card_set_id: string;
  card_image_id: string;
  card_image: string;
  card_type: string;
  card_color?: string;
  market_price?: number | null;
}

/**
 * Fechas de salida en inglés (la API no las da). Las de 2026 en adelante son aproximadas:
 * solo sirven para ordenar y mostrar el año.
 */
const RELEASE: Record<string, string> = {
  'OP-01': '2022-12-02',
  'OP-02': '2023-03-10',
  'OP-03': '2023-06-30',
  'OP-04': '2023-09-22',
  'OP-05': '2023-12-08',
  'OP-06': '2024-03-15',
  'EB-01': '2024-05-03',
  'OP-07': '2024-06-28',
  'OP-08': '2024-09-13',
  'PRB-01': '2024-11-08',
  'OP-09': '2024-12-13',
  'OP-10': '2025-03-21',
  'EB-02': '2025-05-09',
  'OP-11': '2025-06-06',
  'OP-12': '2025-08-22',
  'PRB-02': '2025-10-03',
  'OP-13': '2025-11-07',
  'OP14-EB04': '2026-01-16',
  'EB-03': '2026-02-20',
  'OP15-EB04': '2026-04-03',
  'OP-16': '2026-06-05',
  'OP-17': '2026-08-21',
  'OP-18': '2026-11-20',
  'EB-05': '2026-10-16',
};

/** Tipo de sobre → serie (agrupa en la lista) y era (elige el PackConfig). */
function kindOf(setId: string): { series: string; era: string } {
  if (setId.startsWith('PRB')) return { series: 'Premium Booster', era: 'PRB' };
  if (setId.startsWith('EB')) return { series: 'Extra Booster', era: 'EB' };
  return { series: 'Booster', era: 'OP' };
}

/**
 * Desde OP-10 cada sobre principal trae una «Tesoro» (Treasure Rare) que es una carta alternativa de otra expansión
 * OP. Recién salido, optcgapi a veces aún no la etiqueta como TR (OP-18: Loki OP17-119 venía como SEC alternativa).
 */
export function treasureFix(setId: string, card: Pick<OptcgCard, 'card_set_id' | 'card_image_id'>, rarity: string): string {
  const setNum = /^OP-(\d+)$/.exec(setId)?.[1];
  if (!setNum || Number(setNum) < 10) return rarity;
  const alt = card.card_image_id !== card.card_set_id;
  const fromOtherOp = /^OP\d+-/.test(card.card_set_id) && !card.card_set_id.startsWith(`OP${setNum}-`);
  if (alt && fromOtherOp && rarity !== 'Special Card' && rarity !== 'Treasure Rare') return 'Treasure Rare';
  return rarity;
}

/**
 * Rareza canónica de una carta de optcgapi. Las versiones alternativas comparten número
 * (card_set_id) pero tienen otro card_image_id y una etiqueta entre paréntesis en el nombre;
 * en sobres reales salen mucho menos que la normal, así que tienen rareza propia.
 */
export function onePieceRarity(card: Pick<OptcgCard, 'card_name' | 'rarity' | 'card_set_id' | 'card_image_id'>): string {
  const base = card.rarity?.trim() || 'C';
  const alt = card.card_image_id !== card.card_set_id;
  // Todas las etiquetas entre paréntesis ("(Parallel) (Manga) (Alternate Art)"), la más rara manda.
  const tags = [...card.card_name.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].toLowerCase());
  // Etiquetas cortas (tr, sp, spr) exactas; las largas, por contenido.
  const has = (...words: string[]) => tags.some((t) => words.some((w) => (w.length <= 3 ? t === w : t.includes(w))));
  if (base === 'TR' || has('tr', 'treasure')) return 'Treasure Rare';
  if (alt && has('manga')) return 'Manga Rare';
  if (alt && has('spr', 'super parallel')) return 'Super Parallel';
  // (SP) siempre es Special Card: en OP-18 optcgapi aún no les ha puesto su id de imagen propio (sin «_p»).
  if ((alt || has('sp')) && tags.some((t) => t === 'sp' || t.includes('special'))) return 'Special Card';
  const tag = tags.at(-1) ?? '';
  if (!alt) {
    return { C: 'Common', UC: 'Uncommon', R: 'Rare', SR: 'Super Rare', SEC: 'Secret Rare', L: 'Leader', PR: 'Promo' }[base] ?? base;
  }
  if (tag.includes('manga')) return 'Manga Rare';
  if (tag === 'spr' || tag.includes('super parallel')) return 'Super Parallel';
  if (tag === 'sp' || tag.includes('special')) return 'Special Card';
  if (tag.includes('reprint')) {
    // Reimpresiones de los Premium Booster: cuentan como su rareza normal.
    return { C: 'Common', UC: 'Uncommon', R: 'Rare', SR: 'Super Rare', SEC: 'Secret Rare', L: 'Leader', PR: 'Promo' }[base] ?? base;
  }
  if (tag.includes('foil') || tag.includes('full art')) return 'Foil Variant';
  if (base === 'SEC') return 'Secret Alternate Art';
  if (base === 'L') return 'Leader Alternate Art';
  return 'Alternate Art';
}

/** Ingesta de One Piece Card Game desde optcgapi.com (gratis, sin key). */
export class OnePieceSource implements IngestSource {
  readonly gameId = 'one-piece';
  readonly checkpointName = 'one-piece-optcgapi';
  private readonly client = new RateLimitedClient({ minIntervalMs: 400, maxRetries: 6 });

  async fetchExpansions(): Promise<Expansion[]> {
    const sets = await this.client.getJson<OptcgSetBrief[]>(`${API}/allSets/`);
    const out: Expansion[] = [];
    for (const [i, s] of sets.entries()) {
      const { series, era } = kindOf(s.set_id);
      out.push({
        id: s.set_id,
        gameId: 'one-piece',
        // "Extra Booster: …" / "Premium Booster - …": el tipo ya sale como grupo en la lista.
        name: s.set_name.replace(/^(Extra|Premium) Booster\s*[:-]\s*/i, '').trim() || s.set_name,
        series,
        era,
        // Sin fecha conocida: orden de la API a partir de la última conocida.
        releaseDate: RELEASE[s.set_id] ?? `2026-12-${String(Math.min(28, i + 1)).padStart(2, '0')}`,
        logoUrl: '',
        symbolUrl: '',
        totalCards: 0,
      });
    }
    return out;
  }

  async fetchCards(expansion: Expansion): Promise<Card[]> {
    const raw = await this.client.getJson<OptcgCard[]>(`${API}/sets/${encodeURIComponent(expansion.id)}/`);
    const seen = new Set<string>();
    const cards: Card[] = [];
    for (const c of raw) {
      if (!c.card_image_id || seen.has(c.card_image_id)) continue;
      seen.add(c.card_image_id);
      cards.push({
        id: c.card_image_id,
        expansionId: expansion.id,
        number: c.card_set_id,
        name: c.card_name,
        rarity: treasureFix(expansion.id, c, onePieceRarity(c)),
        imageSmall: c.card_image,
        imageLarge: c.card_image,
        supertype: c.card_type,
        ...(c.card_color ? { subtypes: c.card_color.split(/[\s/]+/).filter(Boolean) } : {}),
      });
    }
    cards.sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }) || a.id.localeCompare(b.id));
    expansion.totalCards = cards.length;
    // Portada del set en la lista (no hay logos): la carta más vistosa.
    const COVER = ['Manga Rare', 'Secret Alternate Art', 'Leader Alternate Art', 'Super Parallel', 'Alternate Art', 'Secret Rare', 'Super Rare', 'Leader'];
    const cover = COVER.map((r) => cards.find((c) => c.rarity === r)).find(Boolean);
    if (cover) expansion.coverUrl = cover.imageSmall;
    expansion.printedTotal = new Set(cards.map((c) => c.number)).size;
    return cards;
  }
}
