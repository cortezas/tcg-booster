/**
 * Legends of Runeterra: una carta por carta coleccionable, más los campeones subidos de nivel (especiales).
 *   npx tsx scripts/ingest-runeterra.ts
 * Fuente: Data Dragon de Riot (`dd.b.pvp.net`, en español, con la imagen de cada carta). Riot permite su uso en
 * proyectos de fans gratuitos ("Legal Jibber Jabber"), con el aviso en la ficha.
 * Expansiones: las del juego; las pequeñas se juntan (sin expansiones enanas).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const DD = 'https://dd.b.pvp.net/latest';
const outDir = join(process.cwd(), 'src/assets/data/runeterra');
/** Dónde está la carta dentro de la imagen (680×1024, casi sin margen): [izq, arriba, der, abajo]. */
const CROP: [number, number, number, number] = [0.013, 0.017, 0.979, 0.98];

/** Expansiones: [id, nombre (null = el del juego), sets del juego, fecha]. */
const BLOCKS: [string, string | null, string[], string][] = [
  ['set1', null, ['set1'], '2020-04-29'],
  ['set2', null, ['set2'], '2020-08-26'],
  ['set3', null, ['set3'], '2020-12-09'],
  ['set4', null, ['set4'], '2021-03-03'],
  ['set5', null, ['set5'], '2021-08-25'],
  ['set6', 'Caminantes de mundos y La saga de los Oscuros', ['set6', 'set6cde'], '2022-06-01'],
  ['set7', 'De Navori a Senderos oníricos', ['set7', 'set7b', 'set8', 'set9'], '2023-03-01'],
];

const RARITY: Record<string, string> = { Common: 'Común', Rare: 'Rara', Epic: 'Épica', Champion: 'Campeón' };

interface LorCard {
  cardCode: string;
  name: string;
  set: string;
  collectible: boolean;
  rarityRef: string;
  type: string;
  supertype: string;
  regions: string[];
  cost: number;
  artistName?: string;
  assets: { gameAbsolutePath: string }[];
}

async function json<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return (await res.json()) as T;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error(`No responde: ${url}`);
}

async function main(): Promise<void> {
  const globals = await json<{ sets: { nameRef: string; name: string }[] }>(`${DD}/core/es_es/data/globals-es_es.json`);
  const setName = new Map(globals.sets.map((s) => [s.nameRef.toLowerCase(), s.name]));

  const expansions: Expansion[] = [];
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const total: Record<string, number> = {};
  for (const [id, name, sets, date] of BLOCKS) {
    const all: LorCard[] = [];
    for (const s of sets) all.push(...(await json<LorCard[]>(`${DD}/${s}/es_es/data/${s}-es_es.json`)));
    const byCode = new Map(all.map((c) => [c.cardCode, c]));
    const out: Card[] = [];
    const push = (c: LorCard, rarity: string) => {
      const img = c.assets[0]?.gameAbsolutePath?.replace(/^http:/, 'https:');
      if (!img) return;
      out.push({
        id: `lor-${c.cardCode}`,
        expansionId: id,
        number: c.cardCode,
        name: c.name,
        rarity,
        imageSmall: img,
        imageLarge: img,
        supertype: c.regions.join(' / '),
        typeLine: `${c.type}${c.supertype ? ` · ${c.supertype}` : ''} · ${c.regions.join(' / ')} · ${c.cost} maná`,
        fit: 'shape',
        crop: CROP,
        ...(c.artistName ? { artist: c.artistName } : {}),
      } as Card);
      total[rarity] = (total[rarity] ?? 0) + 1;
    };
    for (const c of all) {
      if (!c.collectible || !RARITY[c.rarityRef]) continue;
      push(c, RARITY[c.rarityRef]);
      // Campeón subido de nivel: la carta en que se convierte (mismo código + T…, mismo nombre).
      if (c.rarityRef === 'Champion') {
        const up = [...byCode.values()].find((u) => u.cardCode.startsWith(`${c.cardCode}T`) && u.name === c.name && !u.collectible);
        if (up) push(up, 'Campeón de nivel 2');
      }
    }
    const order = ['Campeón de nivel 2', 'Campeón', 'Épica', 'Rara', 'Común'];
    out.sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || a.number.localeCompare(b.number));
    const title = name ?? setName.get(sets[0]) ?? id;
    if (out.length < 100) throw new Error(`${title}: ${out.length} cartas (sin expansiones enanas)`);
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(out));
    expansions.push({
      id,
      gameId: 'runeterra' as Expansion['gameId'],
      name: title,
      series: 'Legends of Runeterra',
      era: 'LOR',
      releaseDate: date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: out[0].imageSmall,
      totalCards: out.length,
    });
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  console.log(`${expansions.reduce((n, e) => n + e.totalCards, 0)} cartas en ${expansions.length} expansiones`, total);
  console.log(expansions.map((e) => `${e.name} (${e.totalCards})`).join(' · '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
