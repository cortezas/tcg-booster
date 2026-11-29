/**
 * League of Legends · Skins: una carta por skin, con el arte de pantalla de carga (vertical, como una carta).
 *   npx tsx scripts/ingest-lol.ts
 * Fuentes: Data Dragon (Riot, oficial: campeones e imágenes) y CommunityDragon (los mismos datos del cliente de
 * Riot ordenados por fans: rareza y línea de cada skin, en español). Riot permite su uso en proyectos de fans
 * gratuitos con su aviso legal ("Legal Jibber Jabber"), que la app muestra en la ficha de carta.
 * Expansiones: las líneas de skins con al menos MIN_LINE skins, "Campeones clásicos" (skins base) y el resto en
 * colecciones variadas por orden alfabético del campeón.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const UA = 'TCGBoosterIngest/1.0 (fan app)';
const CDRAGON = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/es_es/v1';
const MIN_LINE = 12;
const VARIETY_SIZE = 140;
const outDir = join(process.cwd(), 'src/assets/data/lol');

async function json<T>(url: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return (await res.json()) as T;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
  throw new Error(`No responde: ${url}`);
}

interface CdSkin {
  id: number;
  name: string;
  isBase: boolean;
  rarity: string;
  isLegacy: boolean;
  skinLines: { id: number }[] | null;
}

/** Rareza del juego → rareza de la carta (en español, como se ve en la app). */
function rarityOf(s: CdSkin): string {
  if (s.isBase) return 'Clásica';
  switch (s.rarity) {
    case 'kEpic':
      return 'Épica';
    case 'kLegendary':
      return 'Legendaria';
    case 'kMythic':
      return 'Mítica';
    case 'kUltimate':
      return 'Definitiva';
    case 'kTranscendent':
      return 'Trascendente';
    case 'kExalted':
      return 'Exaltada';
    default:
      return 'Normal';
  }
}

/** Colores de la placa por rareza. */
const PLATE: Record<string, { color: string; color2: string }> = {
  Clásica: { color: '#8e97ab', color2: '#5d6578' },
  Normal: { color: '#7ab8ff', color2: '#3b5b8a' },
  Épica: { color: '#7c5cff', color2: '#22d3ee' },
  Legendaria: { color: '#ff7a3d', color2: '#ffd36b' },
  Mítica: { color: '#c08bff', color2: '#ff5fb4' },
  Definitiva: { color: '#ffcf5a', color2: '#fff3b0' },
  Trascendente: { color: '#ffcf5a', color2: '#fff3b0' },
  Exaltada: { color: '#ffcf5a', color2: '#fff3b0' },
};

async function main(): Promise<void> {
  const [version] = await json<string[]>('https://ddragon.leagueoflegends.com/api/versions.json');
  const champs = await json<{ data: Record<string, { id: string; key: string; name: string; title: string }> }>(
    `https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/champion.json`,
  );
  const byKey = new Map(Object.values(champs.data).map((c) => [Number(c.key), c]));
  const skins = Object.values(await json<Record<string, CdSkin>>(`${CDRAGON}/skins.json`));
  const lines = new Map((await json<{ id: number; name: string }[]>(`${CDRAGON}/skinlines.json`)).map((l) => [l.id, l.name]));

  const cards: (Card & { lineId: number | null; champ: string })[] = [];
  for (const s of skins) {
    const champ = byKey.get(Math.floor(s.id / 1000));
    if (!champ) continue;
    const num = s.id % 1000;
    const lineId = s.skinLines?.[0]?.id ?? null;
    const lineName = lineId !== null ? lines.get(lineId) : undefined;
    const loading = `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champ.id}_${num}.jpg`;
    cards.push({
      id: `lol-${s.id}`,
      expansionId: '',
      number: String(num),
      name: s.isBase ? champ.name : s.name,
      rarity: rarityOf(s),
      imageSmall: loading,
      imageLarge: loading,
      supertype: champ.name,
      typeLine: lineName ? `${champ.name} · ${lineName}` : champ.name,
      // El arte de carga es más alargado que una carta: se ve entero, con una placa propia abajo.
      fit: 'contain',
      plate: { title: s.isBase ? champ.name : s.name, sub: lineName ?? champ.title, ...PLATE[rarityOf(s)] },
      lineId: s.isBase ? null : lineId,
      champ: champ.name,
    });
  }

  // Líneas grandes = expansión propia.
  const lineCount = new Map<number, number>();
  for (const c of cards) if (c.lineId !== null) lineCount.set(c.lineId, (lineCount.get(c.lineId) ?? 0) + 1);
  const bigLines = [...lineCount].filter(([, n]) => n >= MIN_LINE).sort((a, b) => b[1] - a[1]);
  const groups = new Map<string, { name: string; series: string; cards: typeof cards; order: number }>();
  const put = (id: string, name: string, series: string, order: number, c: (typeof cards)[number]) => {
    const g = groups.get(id) ?? { name, series, cards: [], order };
    g.cards.push(c);
    groups.set(id, g);
  };
  const bigSet = new Set(bigLines.map(([id]) => id));
  const rest: typeof cards = [];
  for (const c of cards) {
    if (c.rarity === 'Clásica') put('clasicos', 'Campeones clásicos', 'Clásicos', 0, c);
    else if (c.lineId !== null && bigSet.has(c.lineId)) put(`linea-${c.lineId}`, lines.get(c.lineId)!, 'Líneas de skins', c.lineId, c);
    else rest.push(c);
  }
  rest.sort((a, b) => a.champ.localeCompare(b.champ, 'es') || a.name.localeCompare(b.name, 'es'));
  // Grupos del mismo tamaño (~VARIETY_SIZE), sin un último grupo diminuto.
  const size = Math.ceil(rest.length / Math.ceil(rest.length / VARIETY_SIZE));
  for (let i = 0; i < rest.length; i += size) {
    const chunk = rest.slice(i, i + size);
    const from = chunk[0].champ.slice(0, 1).toUpperCase();
    const to = chunk[chunk.length - 1].champ.slice(0, 1).toUpperCase();
    const id = `variada-${i / size + 1}`;
    for (const c of chunk) put(id, `Colección variada ${from}–${to}`, 'Colección variada', 10_000 + i, c);
  }

  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  for (const [id, g] of groups) {
    g.cards.sort((a, b) => a.champ.localeCompare(b.champ, 'es') || Number(a.number) - Number(b.number));
    const out: Card[] = g.cards.map(({ lineId: _l, champ: _c, ...card }) => ({ ...card, expansionId: id }));
    writeFileSync(join(outDir, 'cards', `${id}.json`), JSON.stringify(out));
    const cover =
      out.find((c) => c.rarity === 'Definitiva' || c.rarity === 'Trascendente' || c.rarity === 'Exaltada') ??
      out.find((c) => c.rarity === 'Mítica') ??
      out.find((c) => c.rarity === 'Legendaria') ??
      out[0];
    // Sin fechas de salida en los datos: orden estable (clásicos, líneas por antigüedad de su id, variadas).
    const day = new Date(Date.UTC(2009, 9, 27) + g.order * 86_400_000).toISOString().slice(0, 10);
    expansions.push({
      id,
      gameId: 'lol' as Expansion['gameId'],
      name: g.name,
      series: g.series,
      era: 'SKINS',
      releaseDate: day,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: cover.imageSmall,
      totalCards: out.length,
    });
  }
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify(expansions));
  const total: Record<string, number> = {};
  for (const c of cards) total[c.rarity] = (total[c.rarity] ?? 0) + 1;
  console.log(`Data Dragon ${version}: ${cards.length} skins en ${expansions.length} expansiones`, total);
  console.log(expansions.map((e) => `${e.name} (${e.totalCards})`).join(' · '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
