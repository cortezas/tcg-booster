/**
 * Valorant · Skins: una carta por skin de arma, con su imagen sobre el color de su edición (como la tienda).
 *   npx tsx scripts/ingest-valorant.ts
 * Fuente: Valorant-API.com (datos del juego, abiertos, en español). Riot permite su uso en proyectos de fans gratuitos
 * ("Legal Jibber Jabber"), con el aviso en la ficha.
 * Expansiones: por tipo de arma, en bloques de 170–440 (sin expansiones enanas). Fuera: las skins de serie
 * (Standard/Random). Ediciones: Selecta, De lujo, Prémium, Exclusiva y Ultra, y las del pase. Se abren como las cajas
 * de CS2 (ruleta de 1 objeto).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const API = 'https://valorant-api.com/v1';
const outDir = join(process.cwd(), 'src/assets/data/valorant');

/** Expansiones: [id, nombre, categorías del juego]. */
const BLOCKS: [string, string, string[]][] = [
  ['pistolas', 'Pistolas', ['Sidearm']],
  ['fusiles', 'Fusiles', ['Rifle']],
  ['francotiradores-escopetas', 'Francotiradores y escopetas', ['Sniper', 'Shotgun']],
  ['subfusiles-pesadas', 'Subfusiles y ametralladoras', ['SMG', 'Heavy']],
];

/** Edición (devName) → nombre en la app y colores de fondo. Sin edición: skins del pase de batalla. */
const EDITIONS: Record<string, { name: string; bg: [string, string] }> = {
  Battlepass: { name: 'Pase de batalla', bg: ['#6b7686', '#262b33'] },
  Select: { name: 'Selecta', bg: ['#5a9fe2', '#1b3a63'] },
  Deluxe: { name: 'De lujo', bg: ['#1fbfa8', '#0b4a42'] },
  Premium: { name: 'Prémium', bg: ['#d1548d', '#55173a'] },
  Exclusive: { name: 'Exclusiva', bg: ['#f5955b', '#6b2f12'] },
  Ultra: { name: 'Ultra', bg: ['#fad663', '#7a5a10'] },
};
/** Las armas cuerpo a cuerpo son el «★» de las cajas (como los cuchillos de CS2): se reparten entre las 4 cajas. */
const MELEE = { name: '★ Cuerpo a cuerpo', bg: ['#ffd56a', '#5a3d08'] as [string, string] };
/** Mismas probabilidades por caja que CS2 (% por rareza); la más baja se queda con el resto. */
const TARGET: [string, number][] = [['De lujo', 15.98], ['Prémium', 3.2], ['Exclusiva', 0.5], ['Ultra', 0.14], [MELEE.name, 0.26]];
/** `TIER_RATE_SCALE` del abridor (Ultra = especial ×0,6; ★ = hiper ×0,5): el peso se divide para que salga el real. */
const SCALE: Record<string, number> = { Ultra: 0.6, [MELEE.name]: 0.5 };

interface VSkin {
  uuid: string;
  displayName: string;
  themeUuid: string;
  contentTierUuid: string | null;
  displayIcon: string | null;
  chromas: { fullRender: string | null; displayIcon: string | null }[];
  levels: { displayIcon: string | null }[];
}
interface VWeapon {
  displayName: string;
  category: string;
  shopData: { categoryText: string } | null;
  skins: VSkin[];
}

async function json<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return ((await res.json()) as { data: T }).data;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error(`No responde: ${url}`);
}

async function main(): Promise<void> {
  const weapons = await json<VWeapon[]>(`${API}/weapons?language=es-ES`);
  const tiers = new Map((await json<{ uuid: string; devName: string }[]>(`${API}/contenttiers`)).map((t) => [t.uuid, t.devName]));
  const themes = new Map((await json<{ uuid: string; displayName: string }[]>(`${API}/themes?language=es-ES`)).map((t) => [t.uuid, t.displayName]));
  const themesEn = new Map((await json<{ uuid: string; displayName: string }[]>(`${API}/themes`)).map((t) => [t.uuid, t.displayName]));

  const groups = new Map<string, Card[]>(BLOCKS.map(([id]) => [id, []]));
  let melee = 0;
  for (const w of weapons) {
    const cat = w.category.replace('EEquippableCategory::', '');
    const isMelee = cat === 'Melee';
    if (!isMelee && !BLOCKS.some(([, , cats]) => cats.includes(cat))) continue;
    for (const s of w.skins) {
      const themeEn = themesEn.get(s.themeUuid) ?? '';
      if (themeEn === 'Standard' || themeEn === 'Random' || /^(Standard|Random)\b/.test(s.displayName)) continue;
      const img = s.displayIcon ?? s.chromas[0]?.fullRender ?? s.chromas[0]?.displayIcon ?? s.levels[0]?.displayIcon;
      if (!img) continue;
      const ed = isMelee ? MELEE : (EDITIONS[(s.contentTierUuid && tiers.get(s.contentTierUuid)) || 'Battlepass'] ?? EDITIONS['Battlepass']);
      // Cuerpo a cuerpo: por turnos en las 4 cajas (cada una en una sola, sin cartas repetidas entre cajas).
      const block = isMelee ? BLOCKS[melee++ % BLOCKS.length] : BLOCKS.find(([, , cats]) => cats.includes(cat))!;
      const theme = themes.get(s.themeUuid);
      groups.get(block[0])!.push({
        id: `val-${s.uuid}`,
        expansionId: block[0],
        number: w.displayName,
        name: s.displayName,
        rarity: ed.name,
        imageSmall: img,
        imageLarge: img,
        supertype: w.displayName,
        // Solo el nombre de la skin (sin el arma): la ruleta y el resumen lo enseñan como «Arma | Skin», como CS2.
        typeLine: s.displayName.startsWith(`${w.displayName} `) ? s.displayName.slice(w.displayName.length + 1) : s.displayName,
        // El arma es apaisada y sin fondo: entera, sobre el color de su edición.
        fit: 'contain',
        bg: ed.bg,
        plate: { title: s.displayName, sub: theme ? `Colección ${theme}` : w.displayName, color: ed.bg[0], color2: ed.bg[1] },
      } as Card);
    }
  }

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const order = [MELEE.name, ...Object.values(EDITIONS).map((e) => e.name).reverse()];
  const expansions: Expansion[] = [];
  BLOCKS.forEach(([id, name], i) => {
    const list = groups.get(id)!;
    if (list.length < 150) throw new Error(`${name}: ${list.length} skins (sin expansiones enanas)`);
    list.sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity) || a.number.localeCompare(b.number) || a.name.localeCompare(b.name));
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(list));
    expansions.push({
      id,
      gameId: 'valorant' as Expansion['gameId'],
      name,
      series: 'Valorant',
      era: 'VAL',
      // Sin fechas en los datos: orden fijo.
      releaseDate: `2020-06-0${BLOCKS.length - i}`,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: list[0].imageSmall,
      totalCards: list.length,
    });
  });
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  writePackConfigs(groups);
  const total: Record<string, number> = {};
  for (const l of groups.values()) for (const c of l) total[c.rarity] = (total[c.rarity] ?? 0) + 1;
  console.log(`${expansions.reduce((n, e) => n + e.totalCards, 0)} skins en ${expansions.length} expansiones`, total);
  console.log(expansions.map((e) => `${e.name} (${e.totalCards})`).join(' · '));
}

/**
 * Caja de 1 objeto, como las de CS2: las mismas probabilidades por rareza (79,92 / 15,98 / 3,2 / … %), pero cada rareza
 * más alta sale menos por skin que la de debajo (como mucho el 60 %): en Valorant hay rarezas altas con muchas skins.
 * Los pesos se dividen por `TIER_RATE_SCALE` (Ultra ×0,6, ★ ×0,5) para que salgan los reales.
 */
function writePackConfigs(groups: Map<string, Card[]>): void {
  const expansions: Record<string, unknown> = {};
  for (const [id, cards] of groups) {
    const n = (r: string) => cards.filter((c) => c.rarity === r).length;
    const low = ['Selecta', 'Pase de batalla'].filter((r) => n(r));
    let perCard = 79.92 / Math.max(1, low.reduce((a, r) => a + n(r), 0));
    const real: Record<string, number> = {};
    for (const [r, target] of TARGET) {
      if (!n(r)) continue;
      const pct = Math.min(target, perCard * 0.6 * n(r));
      real[r] = pct;
      perCard = pct / n(r);
    }
    const rest = 100 - Object.values(real).reduce((a, b) => a + b, 0);
    const weights: Record<string, number> = {};
    for (const r of low) weights[r] = +((rest * n(r)) / low.reduce((a, x) => a + n(x), 0)).toFixed(4);
    for (const [r, pct] of Object.entries(real)) weights[r] = +(pct / (SCALE[r] ?? 1)).toFixed(5);
    expansions[id] = {
      id: 'val-caja',
      name: 'Caja de skins (1 objeto)',
      slots: [{ label: 'Objeto', count: 1, weights, fallback: ['Selecta', 'De lujo'] }],
    };
  }
  const file = {
    gameId: 'valorant',
    default: (Object.values(expansions)[0] as object),
    eras: {},
    expansions,
  };
  writeFileSync(join(process.cwd(), 'src/app/core/pack/configs/valorant.pack-configs.json'), JSON.stringify(file, null, 2) + '\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
