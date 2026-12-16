/**
 * Fortnite: una carta por traje (skin), con su imagen de cuerpo entero sobre el color de su rareza (como la tienda).
 *   npx tsx scripts/ingest-fortnite.ts
 * Fuente: Fortnite-API.com (datos del juego, abiertos, en español). Epic permite el contenido de fans gratuito y no
 * comercial; el aviso legal sale en la ficha.
 * Expansiones: por capítulo y temporada de salida, en bloques de 200–400 trajes (sin expansiones enanas).
 * Rarezas: las del juego; las series (Ídolos, Leyendas de videojuegos, Congelada…) son especiales y las
 * colaboraciones Marvel, DC y Star Wars, las doradas.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const outDir = join(process.cwd(), 'src/assets/data/fortnite');

/** Bloques: [id, nombre, capítulo, temporadas (vacío = todas), fecha aproximada de inicio]. */
const BLOCKS: [string, string, string, string[], string][] = [
  ['c1-a', 'Capítulo 1 · Temporadas 1–6', '1', ['1', '2', '3', '4', '5', '6'], '2017-10-26'],
  ['c1-b', 'Capítulo 1 · Temporadas 7–X', '1', ['7', '8', '9', 'X'], '2018-12-06'],
  ['c2-a', 'Capítulo 2 · Temporadas 1–4', '2', ['1', '2', '3', '4'], '2019-10-15'],
  ['c2-b', 'Capítulo 2 · Temporadas 5–8', '2', ['5', '6', '7', '8', 'Remix'], '2020-12-02'],
  ['c3', 'Capítulo 3', '3', [], '2021-12-05'],
  ['c4', 'Capítulo 4', '4', [], '2022-12-04'],
  ['c5', 'Capítulo 5', '5', [], '2023-12-03'],
  ['c6-a', 'Capítulo 6 · Temporadas 1–3', '6', ['1', '2', '3'], '2024-12-01'],
  ['c6-b', 'Capítulo 6 · Temporadas 4–6', '6', ['4', '5', '6'], '2025-08-07'],
  ['c7-a', 'Capítulo 7 · Temporadas 1–2', '7', ['1', '2'], '2025-11-30'],
  ['c7-b', 'Capítulo 7 · Temporadas 3–5 y Capítulo 8', '7', ['3', '4', '5'], '2026-06-01'],
];

/** Rareza del juego (backendValue) → nombre en la app y colores de fondo (centro, borde). */
const RARITIES: Record<string, { name: string; bg: [string, string] }> = {
  Common: { name: 'Común', bg: ['#b4b4b4', '#5c5c5c'] },
  Uncommon: { name: 'Poco común', bg: ['#87e339', '#2e7d15'] },
  Rare: { name: 'Raro', bg: ['#37d1ff', '#1460b5'] },
  Epic: { name: 'Épico', bg: ['#e95eff', '#6b1fa8'] },
  Legendary: { name: 'Legendario', bg: ['#ffa04a', '#b0430e'] },
  Icon: { name: 'Serie de ídolos', bg: ['#4fe7f0', '#0c6b7a'] },
  Gaming: { name: 'Leyendas de videojuegos', bg: ['#8478ff', '#2a1d8c'] },
  Frozen: { name: 'Serie congelada', bg: ['#c4f2ff', '#4c9bd1'] },
  Lava: { name: 'Serie de lava', bg: ['#ffb347', '#b51c1c'] },
  Dark: { name: 'Serie oscura', bg: ['#ff42e7', '#3b0457'] },
  Golden: { name: 'Serie radiante', bg: ['#ffe27a', '#a8740c'] },
  Shadow: { name: 'Serie de las sombras', bg: ['#8a8a8a', '#1a1a1a'] },
  Slurp: { name: 'Serie sorbete', bg: ['#4dfffa', '#1b6fd6'] },
  Marvel: { name: 'Serie Marvel', bg: ['#ff3b3b', '#6e0a0a'] },
  DC: { name: 'Serie DC', bg: ['#5a8bff', '#101c4d'] },
  StarWars: { name: 'Saga Star Wars', bg: ['#606060', '#0a0a0a'] },
};

interface FnItem {
  id: string;
  name: string;
  description?: string;
  type: { value: string };
  rarity: { backendValue: string };
  series?: { backendValue?: string } | null;
  set?: { value: string } | null;
  introduction?: { chapter: string; season: string } | null;
  images: { icon?: string; featured?: string };
}

/** Clave de rareza: la serie si la tiene (las del Club, CrewSeries, son trajes normales), si no la rareza. */
function rarityKey(i: FnItem): string | null {
  const s = (i.series?.backendValue ?? '').replace('EFortRarity::', '');
  if (s) {
    if (/Marvel/i.test(s)) return 'Marvel';
    if (/DC/.test(s)) return 'DC';
    if (/Columbus|StarWars/i.test(s)) return 'StarWars';
    if (/CreatorCollab|Icon/i.test(s)) return 'Icon';
    if (/Golden/i.test(s)) return 'Golden';
    if (/Gaming|Platform/i.test(s)) return 'Gaming';
    if (/Frozen/i.test(s)) return 'Frozen';
    if (/Lava/i.test(s)) return 'Lava';
    if (/Shadow/i.test(s)) return 'Shadow';
    if (/Slurp/i.test(s)) return 'Slurp';
    if (/CUBE|Dark/i.test(s)) return 'Dark';
  }
  const r = i.rarity.backendValue.replace('EFortRarity::', '');
  return RARITIES[r] ? r : null;
}

/**
 * Llama de botín (6 trajes) por expansión. En el hueco del hit, las series y colaboraciones pesan por carta
 * (PER_CARD × cuántas hay): así una dorada (Marvel, DC, Star Wars) nunca sale más que una especial de la misma
 * expansión, tenga las que tenga de cada serie.
 */
const PER_CARD = { special: 0.3, hyper: 0.09 };
const SPECIAL = new Set(['Icon', 'Gaming', 'Frozen', 'Lava', 'Dark', 'Shadow', 'Slurp', 'Golden']);
const HYPER = new Set(['Marvel', 'DC', 'StarWars']);
function writePackConfigs(groups: Map<string, Card[]>): void {
  const base = {
    id: 'fn-llama',
    name: 'Llama de botín (6 trajes)',
    slots: [
      { label: 'Poco comunes y raros', count: 3, weights: { Común: 5, 'Poco común': 40, Raro: 55 }, fallback: ['Raro', 'Épico'] },
      { label: 'Épicos', count: 2, weights: { Épico: 1 }, fallback: ['Raro'] },
    ],
  };
  const expansions: Record<string, unknown> = {};
  for (const [id, cards] of groups) {
    const count = new Map<string, number>();
    for (const c of cards) count.set(c.rarity, (count.get(c.rarity) ?? 0) + 1);
    const hit: Record<string, number> = count.get('Legendario') ? { Legendario: 28 } : {};
    const n = (keys: Set<string>) => [...keys].reduce((a, k) => a + (count.get(RARITIES[k].name) ?? 0), 0);
    // Peso por carta, con tope por llama: especiales ≤ 12 %, doradas ≤ 3 % y siempre por debajo de una especial.
    const specialPer = Math.min(PER_CARD.special, 12 / Math.max(1, n(SPECIAL)));
    const hyperPer = Math.min(PER_CARD.hyper, 3 / Math.max(1, n(HYPER)), specialPer * 0.6);
    for (const [key, r] of Object.entries(RARITIES)) {
      const c = count.get(r.name) ?? 0;
      if (!c) continue;
      if (SPECIAL.has(key)) hit[r.name] = Math.round(c * specialPer * 100) / 100;
      if (HYPER.has(key)) hit[r.name] = Math.round(c * hyperPer * 100) / 100;
    }
    const rest = Object.values(hit).reduce((a, b) => a + b, 0);
    expansions[id] = {
      ...base,
      slots: [...base.slots, { label: 'Hit (% por llama)', count: 1, weights: { Épico: Math.round((100 - rest) * 100) / 100, ...hit }, fallback: ['Épico', 'Raro'] }],
    };
  }
  const file = {
    gameId: 'fortnite',
    godPack: { chance: 0.0005, weights: { Legendario: 50, 'Serie de ídolos': 20, 'Leyendas de videojuegos': 15, 'Serie Marvel': 15 }, fallback: ['Legendario', 'Épico'] },
    default: { ...base, slots: [...base.slots, { label: 'Hit (% por llama)', count: 1, weights: { Épico: 60, Legendario: 28, 'Serie de ídolos': 8, 'Serie Marvel': 4 }, fallback: ['Épico', 'Raro'] }] },
    eras: {},
    expansions,
  };
  writeFileSync(join(process.cwd(), 'src/app/core/pack/configs/fortnite.pack-configs.json'), JSON.stringify(file, null, 2) + '\n');
}

async function main(): Promise<void> {
  const res = await fetch('https://fortnite-api.com/v2/cosmetics/br?language=es', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Fortnite-API: ${res.status}`);
  const items = ((await res.json()) as { data: FnItem[] }).data;
  const outfits = items.filter((i) => i.type.value === 'outfit' && i.introduction && (i.images.featured || i.images.icon));

  const groups = new Map<string, Card[]>(BLOCKS.map(([id]) => [id, []]));
  const unknown = new Map<string, number>();
  for (const i of outfits) {
    const intro = i.introduction!;
    const block =
      intro.chapter === '8'
        ? BLOCKS[BLOCKS.length - 1]
        : BLOCKS.find(([, , ch, seasons]) => ch === intro.chapter && (!seasons.length || seasons.includes(intro.season)));
    const key = rarityKey(i);
    if (!block || !key) {
      unknown.set(`${intro.chapter}-${intro.season}/${i.series?.backendValue ?? i.rarity.backendValue}`, 1);
      continue;
    }
    const r = RARITIES[key];
    groups.get(block[0])!.push({
      id: `fn-${i.id.toLowerCase()}`,
      expansionId: block[0],
      number: `${intro.chapter}.${intro.season}`,
      name: i.name,
      rarity: r.name,
      imageSmall: i.images.icon ?? i.images.featured!,
      imageLarge: i.images.featured ?? i.images.icon!,
      supertype: 'Traje',
      typeLine: i.set?.value ? `Conjunto ${i.set.value}` : `Capítulo ${intro.chapter} · Temporada ${intro.season}`,
      bg: r.bg,
      plate: { title: i.name, sub: i.set?.value ?? r.name, color: r.bg[0], color2: r.bg[1] },
    } as Card);
  }
  if (unknown.size) console.warn('Sin bloque o rareza (fuera):', [...unknown.keys()].join(', '));

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const order = Object.values(RARITIES).map((r) => r.name).reverse();
  const expansions: Expansion[] = [];
  for (const [id, name, , , date] of BLOCKS) {
    const list = groups.get(id)!;
    if (list.length < 150) throw new Error(`${name}: ${list.length} trajes (sin expansiones enanas)`);
    list.sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || a.name.localeCompare(b.name, 'es'));
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(list));
    expansions.push({
      id,
      gameId: 'fortnite' as Expansion['gameId'],
      name,
      series: 'Fortnite',
      era: 'FN',
      releaseDate: date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: list.find((c) => c.rarity === 'Legendario')?.imageSmall ?? list[0].imageSmall,
      totalCards: list.length,
    });
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  writePackConfigs(groups);
  const total: Record<string, number> = {};
  for (const l of groups.values()) for (const c of l) total[c.rarity] = (total[c.rarity] ?? 0) + 1;
  console.log(`${outfits.length} trajes → ${expansions.reduce((n, e) => n + e.totalCards, 0)} en ${expansions.length} expansiones`, total);
  console.log(expansions.map((e) => `${e.name} (${e.totalCards})`).join(' · '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
