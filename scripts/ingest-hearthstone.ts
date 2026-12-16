/**
 * Hearthstone: una carta por carta coleccionable, con su imagen completa en español (marco, coste y texto).
 *   npx tsx scripts/ingest-hearthstone.ts
 * Fuente: HearthstoneJSON (datos del cliente del juego, abiertos; nombres de expansión de sus textos GLOBAL en
 * español) e imágenes de art.hearthstonejson.com. Blizzard permite el contenido de fans gratuito y no comercial;
 * el aviso legal sale en la ficha.
 * Expansiones: las reales de ≥ MIN_SET cartas; las aventuras y minisets pequeños se juntan en dos grupos para que
 * no haya expansiones enanas. Fuera: Básico/Antiguo, Esencial (reimpresiones), el Clásico duplicado y los héroes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const outDir = join(process.cwd(), 'src/assets/data/hearthstone');
const MIN_SET = 100;

/** Código de la expansión → [clave de texto GLOBAL_CARD_SET_*, fecha de salida]. */
const SETS: Record<string, [string, string]> = {
  EXPERT1: ['EXPERT1', '2014-03-11'],
  NAXX: ['NAXX', '2014-07-22'],
  GVG: ['GVG', '2014-12-08'],
  BRM: ['BRM', '2015-04-02'],
  TGT: ['TGT', '2015-08-24'],
  LOE: ['LOE', '2015-11-12'],
  OG: ['OG', '2016-04-26'],
  KARA: ['KARA', '2016-08-11'],
  GANGS: ['GANGS', '2016-12-01'],
  UNGORO: ['UNGORO', '2017-04-06'],
  ICECROWN: ['ICECROWN', '2017-08-10'],
  LOOTAPALOOZA: ['LOOTAPALOOZA', '2017-12-07'],
  GILNEAS: ['GILNEAS', '2018-04-12'],
  BOOMSDAY: ['BOOMSDAY', '2018-08-07'],
  TROLL: ['TROLL', '2018-12-04'],
  DALARAN: ['DALARAN', '2019-04-09'],
  ULDUM: ['ULDUM', '2019-08-06'],
  DRAGONS: ['DRG', '2019-12-10'],
  YEAR_OF_THE_DRAGON: ['YOD', '2020-01-21'],
  BLACK_TEMPLE: ['BT', '2020-04-07'],
  DEMON_HUNTER_INITIATE: ['DHI', '2020-04-07'],
  SCHOLOMANCE: ['SCH', '2020-08-06'],
  DARKMOON_FAIRE: ['DMF', '2020-11-17'],
  THE_BARRENS: ['BAR', '2021-03-30'],
  STORMWIND: ['SW', '2021-08-03'],
  ALTERAC_VALLEY: ['AV', '2021-12-07'],
  THE_SUNKEN_CITY: ['TSC', '2022-04-12'],
  REVENDRETH: ['REV', '2022-08-02'],
  PATH_OF_ARTHAS: ['PA', '2022-11-15'],
  RETURN_OF_THE_LICH_KING: ['RLK', '2022-12-06'],
  BATTLE_OF_THE_BANDS: ['ETC', '2023-04-11'],
  TITANS: ['TTN', '2023-08-01'],
  WILD_WEST: ['WST', '2023-11-14'],
  WHIZBANGS_WORKSHOP: ['TOY', '2024-03-19'],
  ISLAND_VACATION: ['VAC', '2024-07-23'],
  WONDERS: ['WON', '2024-09-24'],
  SPACE: ['GDB', '2024-11-05'],
  EMERALD_DREAM: ['EDR', '2025-03-25'],
  THE_LOST_CITY: ['TLC', '2025-07-08'],
  TIME_TRAVEL: ['TIME', '2025-11-04'],
  CATACLYSM: ['CATA', '2026-03-17'],
  ESCAPEFROM_VIOLET_HOLD: ['JAIL', '2026-07-14'],
  BE: ['BE', '2026-11-10'],
  EVENT: ['EVE', '2025-01-01'],
};

/** Aventuras y minisets pequeños: se juntan (sin expansiones enanas). */
const GROUPS: { id: string; name: string; sets: string[] }[] = [
  { id: 'aventuras-clasicas', name: 'Aventuras clásicas (Naxxramas, Roca Negra, Expedicionarios, Karazhan)', sets: ['NAXX', 'BRM', 'LOE', 'KARA'] },
  { id: 'aventuras-y-eventos', name: 'Galakrond, Arthas y eventos', sets: ['YEAR_OF_THE_DRAGON', 'PATH_OF_ARTHAS', 'DEMON_HUNTER_INITIATE', 'EVENT'] },
];

const RARITY: Record<string, string> = { FREE: 'Común', COMMON: 'Común', RARE: 'Rara', EPIC: 'Épica', LEGENDARY: 'Legendaria' };

interface HsCard {
  id: string;
  dbfId: number;
  name: string;
  set: string;
  rarity?: string;
  type: string;
  cardClass?: string;
  classes?: string[];
  cost?: number;
  artist?: string;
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
  const cards = await json<HsCard[]>('https://api.hearthstonejson.com/v1/latest/esES/cards.collectible.json');
  const t = await json<Record<string, string>>('https://api.hearthstonejson.com/v1/strings/esES/GLOBAL.json');
  const text = (k: string) => t[k] ?? k;
  const titleCase = (s: string) => (s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s);

  const bySet = new Map<string, HsCard[]>();
  for (const c of cards) if (SETS[c.set]) bySet.set(c.set, [...(bySet.get(c.set) ?? []), c]);

  // Expansión de destino de cada código: la suya, o el grupo de aventuras.
  const target = new Map<string, { id: string; name: string; date: string }>();
  for (const g of GROUPS) {
    const date = g.sets.map((s) => SETS[s][1]).sort()[0];
    for (const s of g.sets) target.set(s, { id: g.id, name: g.name, date });
  }
  for (const [code, [key, date]] of Object.entries(SETS)) {
    if (target.has(code)) continue;
    const n = bySet.get(code)?.length ?? 0;
    if (n < MIN_SET) throw new Error(`${code} tiene ${n} cartas: súmala a un grupo (sin expansiones enanas)`);
    target.set(code, { id: code.toLowerCase().replace(/_/g, '-'), name: titleCase(text(`GLOBAL_CARD_SET_${key}`)), date });
  }

  const out = new Map<string, { exp: { id: string; name: string; date: string }; cards: Card[] }>();
  for (const [code, list] of bySet) {
    const exp = target.get(code)!;
    const g = out.get(exp.id) ?? { exp, cards: [] };
    for (const c of list) {
      const cls = (c.classes ?? [c.cardClass ?? 'NEUTRAL']).map((k) => text(`GLOBAL_CLASS_${k}`)).join(' / ');
      g.cards.push({
        id: `hs-${c.id}`,
        expansionId: exp.id,
        number: String(c.dbfId),
        name: c.name,
        rarity: RARITY[c.rarity ?? 'FREE'] ?? 'Común',
        imageSmall: `https://art.hearthstonejson.com/v1/render/latest/esES/256x/${c.id}.png`,
        imageLarge: `https://art.hearthstonejson.com/v1/render/latest/esES/512x/${c.id}.png`,
        supertype: cls,
        typeLine: `${text(`GLOBAL_CARDTYPE_${c.type}`)} · ${cls}${c.cost !== undefined ? ` · ${c.cost} maná` : ''}`,
        // La imagen es la carta entera con su forma (no rectangular): tal cual, sin fondo ni marco.
        fit: 'shape',
        ...(c.artist ? { artist: c.artist } : {}),
      } as Card);
    }
    out.set(exp.id, g);
  }

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const order = ['Legendaria', 'Épica', 'Rara', 'Común'];
  const expansions: Expansion[] = [];
  for (const { exp, cards: list } of out.values()) {
    list.sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || Number(a.number) - Number(b.number));
    writeFileSync(join(outDir, 'cards', `${exp.id}.json`), JSON.stringify(list));
    expansions.push({
      id: exp.id,
      gameId: 'hearthstone' as Expansion['gameId'],
      name: exp.name,
      series: 'Hearthstone',
      era: 'HS',
      releaseDate: exp.date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: list[0].imageSmall,
      totalCards: list.length,
    });
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  console.log(`${cards.length} cartas → ${expansions.reduce((n, e) => n + e.totalCards, 0)} en ${expansions.length} expansiones`);
  console.log(expansions.map((e) => `${e.name} (${e.totalCards})`).join(' · '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
