/**
 * Cajas de armas (Counter-Strike 2): una «expansión» por caja y un «objeto» (carta) por skin.
 *   npx tsx scripts/ingest-cs2.ts
 * Fuente: CSGO-API (ByMykel, https://github.com/ByMykel/CSGO-API): datos del juego ya ordenados, con las imágenes del
 * CDN de Steam (PNG con fondo transparente). Solo en inglés: nombres de arma y skin tal cual; rarezas en español.
 * Cada caja: sus ~15-17 skins (Grado militar → Encubierto) y su bote de objetos excepcionales ★ (cuchillos y guantes),
 * que se repiten entre cajas y aquí van una vez por caja (cada caja es una colección aparte).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const API = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en';
const UA = 'TCGBoosterIngest/1.0 (fan app)';
const outDir = join(process.cwd(), 'src/assets/data/cs2');

async function json<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return (await res.json()) as T;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error(`No responde: ${url}`);
}

interface ApiRef {
  id: string;
  name: string;
  rarity: { id: string };
  phase?: string | null;
  image: string;
}
interface ApiCrate {
  id: string;
  name: string;
  type: string | null;
  first_sale_date: string | null;
  image: string;
  contains: ApiRef[];
  contains_rare: ApiRef[];
}
interface ApiSkin {
  id: string;
  name: string;
  weapon?: { name: string } | null;
  pattern?: { name: string } | null;
  category?: { name: string } | null;
  min_float?: number | null;
  max_float?: number | null;
  stattrak?: boolean;
  phase?: string | null;
}

/** Rareza del juego → rareza del objeto (en español, como se ve en la app). */
const RARITY: Record<string, string> = {
  rarity_common_weapon: 'Grado militar',
  rarity_uncommon_weapon: 'Grado militar',
  rarity_rare_weapon: 'Grado militar',
  rarity_mythical_weapon: 'Restringido',
  rarity_legendary_weapon: 'Clasificado',
  rarity_ancient_weapon: 'Encubierto',
};
const ORDER = ['Excepcional', 'Encubierto', 'Clasificado', 'Restringido', 'Grado militar'];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** «Phase 2» → «Fase 2»; Ruby, Sapphire, Emerald, Black Pearl se quedan. */
const phaseEs = (p: string) => p.replace(/^Phase (\d)$/, 'Fase $1');

async function main(): Promise<void> {
  const [crates, skins] = await Promise.all([json<ApiCrate[]>(`${API}/crates.json`), json<ApiSkin[]>(`${API}/skins.json`)]);
  const byId = new Map(skins.map((s) => [s.id, s]));
  const cases = crates.filter((c) => c.type === 'Case' && c.contains.length);

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  let skinCount = 0;
  let rareCount = 0;
  for (const crate of cases) {
    const id = slug(crate.name);
    const toCard = (ref: ApiRef, rare: boolean): Card => {
      const s = byId.get(ref.id);
      const rarity = rare ? 'Excepcional' : (RARITY[ref.rarity.id] ?? 'Grado militar');
      const phase = ref.phase ?? s?.phase ?? null;
      const name = phase ? `${ref.name} (${phaseEs(phase)})` : ref.name;
      const weapon = s?.weapon?.name ?? ref.name.replace(/^★ /, '').split(' | ')[0];
      const pattern = s?.pattern?.name ?? (ref.name.includes(' | ') ? ref.name.split(' | ')[1] : 'Vanilla');
      const glove = /glove|wraps/i.test(s?.category?.name ?? '') || /Gloves|Wraps/.test(weapon);
      const min = s?.min_float ?? null;
      const max = s?.max_float ?? null;
      return {
        id: `cs2-${id}-${ref.id.replace(/^skin-/, '')}${phase ? `-${slug(phase)}` : ''}`,
        expansionId: id,
        number: '',
        name,
        rarity,
        imageSmall: ref.image,
        imageLarge: ref.image,
        supertype: rare ? `★ ${weapon}` : weapon,
        typeLine: phase ? `${pattern} · ${phaseEs(phase)}` : pattern,
        fit: 'contain',
        cs2: {
          weapon: rare ? `★ ${weapon}` : weapon,
          skin: phase ? `${pattern} (${phaseEs(phase)})` : pattern,
          // Sin desgaste: cuchillos «de serie» (sin skin).
          ...(min !== null && max !== null && pattern !== 'Vanilla' ? { float: [min, max] as [number, number] } : {}),
          // StatTrak: todas las skins y cuchillos de caja; los guantes no.
          stattrak: s?.stattrak ?? !glove,
          ...(glove ? { kind: 'glove' as const } : rare ? { kind: 'knife' as const } : {}),
        },
      };
    };
    const seen = new Set<string>();
    const cards = [...crate.contains.map((r) => toCard(r, false)), ...crate.contains_rare.map((r) => toCard(r, true))]
      .filter((c) => !seen.has(c.id) && seen.add(c.id))
      .sort((a, b) => ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity) || a.name.localeCompare(b.name));
    cards.forEach((c, i) => (c.number = String(i + 1)));
    skinCount += cards.filter((c) => c.rarity !== 'Excepcional').length;
    rareCount += cards.filter((c) => c.rarity === 'Excepcional').length;
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(cards));
    expansions.push({
      id,
      gameId: 'cs2' as Expansion['gameId'],
      name: crate.name,
      series: 'Cajas de armas',
      era: 'CS2',
      releaseDate: (crate.first_sale_date ?? '2013/08/14').replace(/\//g, '-'),
      logoUrl: crate.image,
      symbolUrl: '',
      coverUrl: crate.image,
      totalCards: cards.length,
    });
  }
  expansions.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.name.localeCompare(b.name));
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  console.log(`${expansions.length} cajas · ${skinCount} skins · ${rareCount} objetos ★ (contando cada caja aparte)`);
}

void main();
