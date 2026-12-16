/**
 * Marvel Snap: una carta por personaje (arte básico) y una por cada variante de arte publicada.
 *   npx tsx scripts/ingest-marvel-snap.ts
 * Fuente: Marvel Snap Zone (datos e imágenes públicos del juego; en inglés, sin fuente abierta en español). App de fans
 * gratuita; el aviso legal sale en la ficha.
 * Expansiones: por serie del personaje (las variantes van con su personaje), todas de cientos de cartas.
 * Rarezas: Básica, Variante rara, Súper rara, de pase y de lote (ultra), de foco y definitivas (especiales) y de
 * evento (doradas). En el hit, las altas pesan por carta y con tope, como en Fortnite.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const outDir = join(process.cwd(), 'src/assets/data/marvel-snap');
/** Dónde está la carta dentro de la imagen (1024×1024 con margen transparente): [izq, arriba, der, abajo]. */
const CROP: [number, number, number, number] = [0.148, 0.021, 0.853, 0.976];

const BLOCKS: [string, string, string[], string][] = [
  ['serie-1-2', 'Series 1 y 2 · Colección', ['Series 1', 'Series 2', 'Starter Card', 'Collection Level 1-14', 'Recruit Season'], '2022-10-18'],
  ['serie-3', 'Serie 3', ['Series 3'], '2022-11-01'],
  ['serie-4', 'Serie 4', ['Series 4'], '2023-01-01'],
  // Las novedades (sin serie aún) apenas tienen variantes: van con la Serie 5 para no hacer una expansión enana.
  ['serie-5', 'Serie 5 y novedades', ['Series 5', 'None', 'Season Pass'], '2023-06-01'],
];

/** Origen de la variante → rareza de la carta. */
function variantRarity(r: string): string {
  const k = r.toLowerCase().replace(/\s+/g, '');
  if (k === 'rare') return 'Variante rara';
  if (k === 'superrare') return 'Súper rara';
  if (k === 'seasonpass') return 'Variante de pase';
  if (k.includes('bundle')) return 'Variante de lote';
  if (k.includes('spotlight')) return 'Variante de foco';
  if (k.includes('tokenshop')) return 'Variante definitiva';
  return 'Variante de evento';
}

const ULTRA = ['Variante de pase', 'Variante de lote'];
const SPECIAL = ['Variante de foco', 'Variante definitiva'];
const HYPER = ['Variante de evento'];

interface SnapVariant {
  vid: number;
  art: string;
  rarity: string;
  status: string;
  sketcher?: string;
  colorist?: string;
}
interface SnapCard {
  cid: number;
  name: string;
  cost: number;
  power: number;
  art: string;
  status: string;
  source: string;
  sketcher?: string;
  colorist?: string;
  variants?: SnapVariant[];
}

async function main(): Promise<void> {
  const res = await fetch('https://marvelsnapzone.com/getinfo/?searchtype=cards&searchcardstype=true', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Marvel Snap Zone: ${res.status}`);
  const cards = ((await res.json()) as { success: { cards: SnapCard[] } }).success.cards.filter((c) => c.status === 'released' && c.art);

  const groups = new Map<string, Card[]>(BLOCKS.map(([id]) => [id, []]));
  for (const c of cards) {
    const block = BLOCKS.find(([, , src]) => src.includes(c.source ?? 'None')) ?? BLOCKS[BLOCKS.length - 1];
    const list = groups.get(block[0])!;
    const base = {
      expansionId: block[0],
      name: c.name,
      supertype: 'Personaje',
      typeLine: `Coste ${c.cost} · Poder ${c.power}`,
      fit: 'shape',
      crop: CROP,
    };
    const artist = (s?: string, k?: string) => [s, k].filter(Boolean).join(' / ') || undefined;
    list.push({ ...base, id: `snap-${c.cid}`, number: String(c.cid), rarity: 'Básica', imageSmall: c.art, imageLarge: c.art, artist: artist(c.sketcher, c.colorist) } as Card);
    for (const v of c.variants ?? []) {
      if (String(v.status).toLowerCase() === 'unreleased' || !v.art) continue;
      list.push({ ...base, id: `snap-v${v.vid}`, number: `${c.cid}-${v.vid}`, rarity: variantRarity(v.rarity ?? ''), imageSmall: v.art, imageLarge: v.art, artist: artist(v.sketcher, v.colorist) } as Card);
    }
  }

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const order = ['Variante de evento', 'Variante definitiva', 'Variante de foco', 'Variante de lote', 'Variante de pase', 'Súper rara', 'Variante rara', 'Básica'];
  const expansions: Expansion[] = [];
  for (const [id, name, , date] of BLOCKS) {
    const list = groups.get(id)!;
    if (list.length < 150) throw new Error(`${name}: ${list.length} cartas (sin expansiones enanas)`);
    list.sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || a.name.localeCompare(b.name));
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(list));
    expansions.push({
      id,
      gameId: 'marvel-snap' as Expansion['gameId'],
      name,
      series: 'Marvel Snap',
      era: 'SNAP',
      releaseDate: date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: list.find((c) => c.rarity === 'Variante de foco')?.imageSmall ?? list[0].imageSmall,
      totalCards: list.length,
    });
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  writePackConfigs(groups);
  const total: Record<string, number> = {};
  for (const l of groups.values()) for (const c of l) total[c.rarity] = (total[c.rarity] ?? 0) + 1;
  console.log(`${expansions.reduce((n, e) => n + e.totalCards, 0)} cartas en ${expansions.length} expansiones`, total);
  console.log(expansions.map((e) => `${e.name} (${e.totalCards})`).join(' · '));
}

/**
 * Caché de 6 cartas por expansión. En el hit cada rareza alta pesa por carta, con tope por caché (ultra ≤ 25 %,
 * especiales ≤ 8 %, doradas ≤ 3 %) y siempre por carta: ultra > especial > dorada.
 */
function writePackConfigs(groups: Map<string, Card[]>): void {
  const base = [
    { label: 'Básicas', count: 3, weights: { Básica: 80, 'Variante rara': 20 }, fallback: ['Variante rara'] },
    { label: 'Variantes', count: 2, weights: { 'Variante rara': 65, 'Súper rara': 35 }, fallback: ['Básica'] },
  ];
  const expansions: Record<string, unknown> = {};
  for (const [id, cards] of groups) {
    const count = (names: string[]) => cards.filter((c) => names.includes(c.rarity)).length;
    const each = (name: string) => cards.filter((c) => c.rarity === name).length;
    const ultraPer = Math.min(0.1, 25 / Math.max(1, count(ULTRA)));
    const specialPer = Math.min(0.05, 8 / Math.max(1, count(SPECIAL)), ultraPer * 0.6);
    const hyperPer = Math.min(0.02, 3 / Math.max(1, count(HYPER)), specialPer * 0.6);
    const hit: Record<string, number> = {};
    for (const [names, per] of [[ULTRA, ultraPer], [SPECIAL, specialPer], [HYPER, hyperPer]] as const) {
      for (const n of names) if (each(n)) hit[n] = Math.round(each(n) * per * 100) / 100;
    }
    const rest = Object.values(hit).reduce((a, b) => a + b, 0);
    expansions[id] = {
      id: 'snap-cache',
      name: 'Caché (6 cartas)',
      slots: [...base, { label: 'Hit (% por caché)', count: 1, weights: { 'Súper rara': Math.round((100 - rest) * 100) / 100, ...hit }, fallback: ['Súper rara', 'Variante rara'] }],
    };
  }
  const file = {
    gameId: 'marvel-snap',
    godPack: { chance: 0.0005, weights: { 'Variante de lote': 60, 'Variante de foco': 30, 'Variante de evento': 10 }, fallback: ['Súper rara'] },
    default: { id: 'snap-cache', name: 'Caché (6 cartas)', slots: [...base, { label: 'Hit (% por caché)', count: 1, weights: { 'Súper rara': 75, 'Variante de lote': 18, 'Variante de foco': 5, 'Variante de evento': 2 }, fallback: ['Súper rara'] }] },
    eras: {},
    expansions,
  };
  writeFileSync(join(process.cwd(), 'src/app/core/pack/configs/marvel-snap.pack-configs.json'), JSON.stringify(file, null, 2) + '\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
