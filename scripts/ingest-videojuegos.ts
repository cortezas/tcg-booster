/**
 * Videojuegos (prototipo): juegos famosos con el arte oficial de su página de Steam (API pública de la tienda, sin
 * clave). `npx tsx scripts/ingest-videojuegos.ts`. Respuestas en `scripts/.cache/steam` (fuera del repo).
 *
 * Cada expansión es un tema con 15 juegos (EXPANSIONS). De Steam: carátula vertical (library_600x900), una captura,
 * el logo en PNG transparente, año, estudio, géneros, nota de Metacritic, descripción y recomendaciones.
 * Cada juego sale en varias ediciones, que son las rarezas:
 *   según lo recomendado que está en la expansión (`videojuegos-editions.ts`): los 12 primeros en estándar y
 *   Deluxe (y los de arriba en arte completo, Steelbook y coleccionista); el resto, una sola (reserva o estándar).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

import type { Card, Expansion, VideoGameInfo } from '../src/app/core/models';
import { editionsFor, GAMES_PER_EXPANSION } from './videojuegos-editions';

const root = process.cwd();
const outDir = join(root, 'src/assets/data/videojuegos');
const cacheDir = join(root, 'scripts/.cache/steam');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'Mozilla/5.0' };
const ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps';

/** Expansiones temáticas: [nombre en Steam (búsqueda), id de Steam si la búsqueda no acierta]. */
/**
 * Además de su lista fija, cada expansión se rellena hasta TARGET juegos con los mejor valorados de Steam (SteamSpy) que
 * encajan en su tema: con alguna de sus etiquetas entre las 5 más votadas del juego, o con su género de la tienda.
 */
const TARGET = GAMES_PER_EXPANSION;
const EXPANSIONS: { id: string; name: string; date: string; fill: { tags: string[]; genre?: string }; games: (string | [string, number])[] }[] = [
  {
    id: 'mundos-abiertos',
    fill: { tags: ['Open World'] },
    name: 'Open Worlds',
    date: '2026-12-01',
    games: [
      ['ELDEN RING', 1245620], ['The Witcher 3: Wild Hunt', 292030], ['Red Dead Redemption 2', 1174180], ['Grand Theft Auto V Legacy', 271590],
      ['The Elder Scrolls V: Skyrim Special Edition', 489830], ['Cyberpunk 2077', 1091500], ['Horizon Zero Dawn Remastered', 2561580],
      ["Ghost of Tsushima DIRECTOR'S CUT", 2215430], ['God of War', 1593500], ["Marvel's Spider-Man Remastered", 1817070],
      ["DEATH STRANDING DIRECTOR'S CUT", 1850570], ["Assassin's Creed Odyssey", 812140], ['Hogwarts Legacy', 990080],
      ["No Man's Sky", 275850], ['Fallout 4', 377160],
    ],
  },
  {
    id: 'leyendas-indie',
    fill: { tags: ['Indie'], genre: 'Indie' },
    name: 'Indie Legends',
    date: '2026-12-02',
    games: [
      ['Hollow Knight', 367520], ['Celeste', 504230], ['Hades', 1145360], ['Stardew Valley', 413150], ['Undertale', 391540],
      ['Cuphead', 268910], ['Dead Cells', 588650], ['Terraria', 105600], ['Ori and the Will of the Wisps', 1057090], ['INSIDE', 304430],
      ['Slay the Spire', 646570], ['Disco Elysium - The Final Cut', 632470], ['Outer Wilds', 753640], ['Balatro', 2379780],
      ['Vampire Survivors', 1794680],
    ],
  },
  {
    id: 'noches-de-terror',
    fill: { tags: ['Horror', 'Psychological Horror', 'Survival Horror'] },
    name: 'Horror Nights',
    date: '2026-12-03',
    games: [
      ['Resident Evil 2', 883710], ['Resident Evil 4', 2050650], ['Resident Evil Village', 1196590], ['Dead Space', 1693980],
      ['SILENT HILL 2', 2124490], ['Alien: Isolation', 214490], ['Outlast', 238320], ['Lethal Company', 1966720],
      ['Phasmophobia', 739630], ['Little Nightmares', 424840], ['The Evil Within 2', 601430], ['SOMA', 282140],
      ['Dead by Daylight', 381210], ['Until Dawn', 2172010], ['Amnesia: The Bunker', 1944430],
    ],
  },
  {
    id: 'disparos-legendarios',
    fill: { tags: ['FPS', 'Shooter'] },
    name: 'Legendary Shooters',
    date: '2026-12-04',
    games: [
      ['Half-Life 2', 220], ['Portal 2', 620], ['DOOM Eternal', 782330], ['Counter-Strike 2', 730], ['Halo: The Master Chief Collection', 976730],
      ['Titanfall 2', 1237970], ['BioShock Infinite', 8870], ['Borderlands 2', 49520], ['Destiny 2', 1085660], ['Apex Legends', 1172470],
      ['Left 4 Dead 2', 550], ['Team Fortress 2', 440], ['Battlefield 1', 1238840], ['Overwatch 2', 2357570], ['HELLDIVERS 2', 553850],
    ],
  },
  {
    id: 'rol-epico',
    fill: { tags: ['RPG', 'Action RPG', 'JRPG', 'CRPG', 'Souls-like'] },
    name: 'Epic RPGs',
    date: '2026-12-05',
    games: [
      ["Baldur's Gate 3", 1086940], ['Mass Effect Legendary Edition', 1328670], ['DARK SOULS III', 374320], ['Sekiro: Shadows Die Twice', 814380],
      ['Persona 5 Royal', 1687950], ['FINAL FANTASY VII REMAKE INTERGRADE', 1462040], ['Divinity: Original Sin 2', 435150],
      ['Fallout: New Vegas', 22380], ['Monster Hunter: World', 582010], ['NieR:Automata', 524220], ["Dragon's Dogma 2", 2054970],
      ['Kingdom Come: Deliverance II', 1771300], ['Clair Obscur: Expedition 33', 1903340], ['Black Myth: Wukong', 2358720],
      ['Diablo IV', 2344520],
    ],
  },
  {
    id: 'fiesta-y-velocidad',
    fill: { tags: ['Racing', 'Fighting', 'Party Game', 'Sports', 'Local Co-Op', 'Platformer'] },
    name: 'Party & Racing',
    date: '2026-12-06',
    games: [
      ['Forza Horizon 5', 1551360], ['It Takes Two', 1426210], ['Split Fiction', 2001120], ['Among Us', 945360], ['Fall Guys', 1097150],
      ['Street Fighter 6', 1364780], ['TEKKEN 8', 1778820], ['Mortal Kombat 1', 1971870], ['Sonic Mania', 584400], ['Overcooked! 2', 728880],
      ['Need for Speed Heat', 1222680], ['Rocket League', 252950], ['Gang Beasts', 285900], ['Brawlhalla', 291550],
      ['Crash Bandicoot N. Sane Trilogy', 731490],
    ],
  },
  // 10-12-2026: más expansiones, solo con relleno de SteamSpy (las 6 de arriba quedan congeladas).
  { id: 'estrategia', fill: { tags: ['Strategy', 'RTS', 'Grand Strategy', '4X', 'Turn-Based Strategy'], genre: 'Estrategia' }, name: 'Strategy Masters', date: '2026-12-10', games: [] },
  { id: 'simulacion', fill: { tags: ['Simulation', 'City Builder', 'Management', 'Farming Sim', 'Base Building'], genre: 'Simuladores' }, name: 'Sim & Build', date: '2026-12-10', games: [] },
  { id: 'accion-aventura', fill: { tags: ['Action-Adventure', 'Hack and Slash', 'Stealth', 'Third-Person Shooter', 'Adventure'] }, name: 'Action & Adventure', date: '2026-12-10', games: [] },
  { id: 'supervivencia', fill: { tags: ['Survival', 'Crafting', 'Sandbox', 'Open World Survival Craft', 'Zombies', 'Post-apocalyptic'] }, name: 'Survival & Crafting', date: '2026-12-10', games: [] },
  { id: 'roguelikes', fill: { tags: ['Roguelike', 'Roguelite', 'Action Roguelike', 'Deckbuilding', 'Platformer', '2D Platformer', 'Metroidvania', 'Pixel Graphics', 'Arcade', "Shoot 'Em Up"] }, name: 'Roguelikes & Platformers', date: '2026-12-10', games: [] },
  { id: 'puzles-e-historias', fill: { tags: ['Puzzle', 'Story Rich', 'Visual Novel', 'Walking Simulator', 'Point & Click', 'Detective', 'Mystery', 'Anime'] }, name: 'Puzzles & Stories', date: '2026-12-10', games: [] },
  { id: 'multijugador', fill: { tags: ['Massively Multiplayer', 'MOBA', 'Battle Royale', 'PvP', 'Online Co-Op', 'Co-op', 'Sci-fi', 'Space', 'Sports', 'Racing'] }, name: 'Online, Sci-Fi & Sports', date: '2026-12-10', games: [] },
];

/** Expansiones sin lista fija (10-12-2026): solo juegos con al menos estas reseñas positivas en SteamSpy (sin esto, la
 * mitad de cada una eran juegos que no conoce nadie). */
const MIN_POSITIVE = 2500;
/** Fuera del relleno: no son del tema en el que caían, contenido para adultos o juegos que no lo son. */
const SKIP_FILL = new Set(
  [
    'Marvel Rivals', 'SMITE', 'World of Warships', 'Shakes and Fidget', 'Business Tour – Juego de mesa multijugador', 'Liar\'s Bar',
    'Volcano Princess', 'Wandering Sword', '活俠傳', 'Town of Salem', '20 Minutes Till Dawn', 'Hydroneer', 'Soul Dossier',
    'Mr.Mine', 'DYNASTY WARRIORS: ORIGINS', 'PlateUp!', 'Age of Empires II (Retired)', 'EVE Online', 'Empyrion - Galactic Survival',
    'War Thunder', 'VRChat', 'eFootball', '鬼谷八荒 Tale of Immortal', 'Slay the Princess — The Pristine Cut', 'LoveChoice 拣爱',
    'Emily is Away', 'VA-11 Hall-A: Cyberpunk Bartender Action', 'Love Is All Around', 'Unheard', 'The Test', 'Who\'s Your Daddy?!',
    'Core Keeper', 'IdleOn - The Idle RPG', 'Project Wingman', 'Miscreated', 'Call to Arms', 'Arma 2: Operation Arrowhead',
    'A Date with Death', 'Shop Titans', 'ABZU', 'Escape Simulator', 'STAR WARS: Squadrons', 'Spirit City: Lofi Sessions', '大侠立志传',
    'GoreBox', 'Rain World', 'CRSED: Cuisine Royale', 'BONELAB', 'Darwin Project', 'Amazing Frog?', 'Shadows of Doubt',
    'DRAGON BALL: THE BREAKERS', 'S.T.A.L.K.E.R.: Clear Sky', 'The Escapists',
    'UNO', 'Artifact', 'Thronebreaker: The Witcher Tales', 'Marvel\'s Midnight Suns', 'Encore Classic Card Games', 'Encore Classic Casino Games',
    'DDNet', 'I Wanna Maker', 'ALTF4', 'CONVERGENCE: A League of Legends Story', 'Clustertruck', 'Refunct', 'Gensokyo Night Festival',
    'Senren＊Banka', 'Old School RuneScape', 'NGU IDLE', 'Melvor Idle 2: A RuneScape Adventure', 'Just Cause 2: Multiplayer Mod', 'Lost Ark',
    'The WereCleaner', 'Baldi\'s Basics Plus', 'Geometry Arena', 'Raging Loop', '探灵笔记/拾遗记-1V5(Notes of Soul)', 'Plants vs. Zombies Garden Warfare 2: Edición Deluxe',
    'Plants vs. Zombies La Batalla de Neighborville', 'Chivalry 2', 'Tom Clancy’s The Division 2', 'Aliens: Fireteam Elite',
    'There Is No Game: Wrong Dimension', 'The Room 4: Old Sins', 'The Room Three', 'Impostor Factory', 'Florence', 'Myst', 'Hyperbolica',
    'Escape the Backrooms', 'Backrooms: Escape Together', 'Draw & Guess', 'The Past Within', 'We Were Here Forever', 'We Were Here Together',
    'Construction Simulator', 'Pro Soccer Online',
    'Mafia II (Classic)', 'Mafia III: Edición Definitiva', 'Poppy Playtime', 'The Coffin of Andy and Leyley', 'Inside the Backrooms', 'Transistor',
    'NEKOPARA Vol. 0', 'NEKOPARA Vol. 1', 'NEKOPARA Vol. 2', 'Kinkoi: Golden Loveriche', 'Riddle Joker', 'ATRI -My Dear Moments-', 'Pillars of Eternity',
    'Baldur\'s Gate: Enhanced Edition', 'Mass Effect (2007)', 'Tales of Berseria', 'Pillars of Eternity II: Deadfire', 'Symphony of War: The Nephilim Saga',
    'FINAL FANTASY IX', 'Tactical Breach Wizards', 'Everhood', 'I Love You, Colonel Sanders! A Finger Lickin’ Good Dating Simulator', 'Kidnapped Girl',
    'My Lovely Wife', 'Xuan-Yuan Sword VII', 'The Lord of the Rings: Gollum', 'Cyber Manhunt', 'Milk outside a bag of milk outside a bag of milk',
    'Russian Fishing 4', 'Car Mechanic Simulator 2018', 'Car Mechanic Simulator 2015', 'MudRunner', 'DJMAX RESPECT V', 'Farming Simulator 15',
    'Flashing Lights - Police, Firefighting, Emergency Services (EMS) Simulator', 'Superflight', 'Poker Championship', 'Desire Gambling House/欲望赌馆',
    'Hunting Simulator 2', 'Stilt Fella', 'Baby Walking Simulator', 'Réussir : Code de la Route - Nouvelle Édition (Código de Tráfico francés)',
    'LOCKDOWN Protocol', 'Roller Riot', 'Family Mysteries 2: Echoes of Tomorrow', 'Sakura Clicker', 'Succumate', 'Yukikoi Melt', 'My Dangerous Life',
    'からかい上手の高木さんVR 1学期', 'KinitoPET', 'Kindergarten', 'Yes, Your Grace', 'Coloring Game 3', 'Corpse Party (2021)', 'Sloppy Forgeries',
    'Ninja Kiwi Archive', 'Date Night Bowling',
  ].map((n) => n.toLowerCase()),
);

const FINISH_CODE: Record<VideoGameInfo['finish'], string> = { standard: 'E', preorder: 'R', deluxe: 'D', fullart: 'A', steelbook: 'S', collector: 'C' };
export const VIDEOJUEGOS_RARITIES = ['Edición estándar', 'Edición reserva', 'Edición Deluxe', 'Arte completo', 'Steelbook', 'Edición coleccionista'] as const;

interface SteamApp {
  type?: string;
  name: string;
  content_descriptors?: { ids?: number[] };
  steam_appid: number;
  short_description?: string;
  developers?: string[];
  genres?: { description: string }[];
  metacritic?: { score: number };
  recommendations?: { total: number };
  release_date?: { date: string };
  screenshots?: { path_full: string }[];
  header_image: string;
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const file = join(cacheDir, createHash('sha1').update(key).digest('hex') + '.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as T;
  const value = await load();
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
}

/** Ficha de la tienda (en español). Unas 200 peticiones cada 5 min: se espera entre una y otra. */
async function appDetails(id: number): Promise<SteamApp | null> {
  return cached(`app/${id}`, async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await sleep(1600);
      const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${id}&l=spanish&cc=es`, { headers: UA });
      if (res.status === 429 || res.status === 403) {
        await sleep(60000);
        continue;
      }
      const json = (await res.json()) as Record<string, { success: boolean; data?: SteamApp }> | null;
      return json?.[id]?.success ? (json[id].data ?? null) : null;
    }
    return null;
  });
}

/** SteamSpy (sin clave, ~1 petición/s; las de etiqueta, más lentas): juegos con una etiqueta y sus votos. */
async function spy<T>(query: string): Promise<T> {
  return cached(`spy/${query}`, async () => {
    for (let attempt = 0; ; attempt++) {
      await sleep(query.startsWith('request=tag') ? 3000 : 1100);
      const res = await fetch(`https://steamspy.com/api.php?${query}`, { headers: UA });
      if (res.ok) return (await res.json()) as T;
      if (attempt >= 4) throw new Error(`SteamSpy ${query}: ${res.status}`);
      await sleep(30000);
    }
  });
}

/** ¿Existe la imagen? (no todos los juegos tienen carátula vertical o logo). */
async function exists(url: string): Promise<boolean> {
  return cached(`head/${url}`, async () => {
    const res = await fetch(url, { method: 'HEAD', headers: UA });
    return res.ok;
  });
}

/** «24 FEB 2022», «12 de nov. de 2020», «2007»… → el año. */
function yearOf(date: string | undefined): string {
  return /\b(19|20)\d{2}\b/.exec(date ?? '')?.[0] ?? '';
}

/** Nombre base para no repetir el mismo juego en otra versión («GTA V Legacy» = «GTA V Enhanced»). */
export function baseName(name: string): string {
  return cleanName(name)
    .toLowerCase()
    .replace(/(?<![a-z])(legacy|enhanced|special edition|remastered|remasterizado|definitive edition|complete edition|game of the year edition|goty edition|goty|director'?s cut|versión del director|anniversary edition|edition)(?![a-z])/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function cleanName(name: string): string {
  return name.replace(/[™®©]/g, '').replace(/\s+/g, ' ').trim();
}

async function main(): Promise<void> {
  mkdirSync(join(outDir, 'cards'), { recursive: true });
  const expansions: Expansion[] = [];
  type Game = { app: SteamApp; cover: string; cover2x: string; logo?: string; art?: string; year: string };
  /** Datos e imágenes de un juego; null si no sirve (no es un juego, contenido adulto, sin carátula vertical). */
  const load = async (id: number, curated: boolean): Promise<Game | null> => {
    const app = await appDetails(id);
    if (!app) return null;
    if (!curated) {
      if (app.type && app.type !== 'game') return null;
      if ((app.content_descriptors?.ids ?? []).some((d) => d === 3 || d === 4)) return null;
      if (/soundtrack|demo|playtest|dedicated server|sdk|postal/i.test(app.name)) return null;
      // Programas (Wallpaper Engine…): géneros de software.
      if ((app.genres ?? []).some((x) => /utilidades|software|diseño|animación|edición de|producción|formación|contabilidad/i.test(x.description))) return null;
      if (names.has(baseName(app.name))) return null;
    }
    const base = `${ASSETS}/${app.steam_appid}`;
    const vertical = await exists(`${base}/library_600x900.jpg`);
    if (!vertical && !curated) return null;
    const cover = vertical ? `${base}/library_600x900.jpg` : app.header_image;
    const cover2x = vertical && (await exists(`${base}/library_600x900_2x.jpg`)) ? `${base}/library_600x900_2x.jpg` : cover;
    const logo = (await exists(`${base}/logo.png`)) ? `${base}/logo.png` : undefined;
    const art = app.screenshots?.[0]?.path_full.replace(/\?t=\d+$/, '');
    return { app, cover, cover2x, logo, art, year: yearOf(app.release_date?.date) };
  };
  // Los de las listas fijas no se repiten en el relleno de otra expansión.
  const used = new Set(EXPANSIONS.flatMap((e) => e.games.map((g) => (typeof g === 'string' ? 0 : g[1]))));
  const names = new Set<string>();
  // Las expansiones que ya existen NO se regeneran (rareza por puesto de fama: cambiaría la de cartas que alguien
  // tiene); `--rehacer` lo fuerza. Sus juegos (y los de consolas) no se repiten en las nuevas.
  const REHACER = process.argv.includes('--rehacer');
  const prevSets = existsSync(join(outDir, 'sets.json')) ? (JSON.parse(readFileSync(join(outDir, 'sets.json'), 'utf8')) as Expansion[]) : [];
  const frozen = new Set<string>();
  for (const file of existsSync(join(outDir, 'cards')) ? readdirSync(join(outDir, 'cards')) : []) {
    const id = file.replace(/\.json$/, '');
    const isOwn = EXPANSIONS.some((e) => e.id === id);
    if (isOwn && REHACER) continue;
    for (const c of JSON.parse(readFileSync(join(outDir, 'cards', file), 'utf8')) as Card[]) {
      names.add(baseName(c.name));
      const m = /^vg-(\d+)-/.exec(c.id);
      if (m) used.add(Number(m[1]));
    }
    if (isOwn) frozen.add(id);
  }
  for (const exp of EXPANSIONS) {
    if (frozen.has(exp.id)) {
      const set = prevSets.find((e) => e.id === exp.id);
      if (set) {
        expansions.push(set);
        console.log(`${exp.name}: se queda como estaba (${set.totalCards} cartas)`);
        continue;
      }
    }
    const games: Game[] = [];
    for (const entry of exp.games) {
      const [label, id] = typeof entry === 'string' ? [entry, 0] : entry;
      const g = id ? await load(id, true) : null;
      if (!g) console.warn(`  ${exp.name}: no encuentro «${label}»`);
      else {
        games.push(g);
        names.add(baseName(g.app.name));
      }
    }
    // Relleno: los más valorados con alguna de sus etiquetas.
    const pool = new Map<number, number>();
    for (const tag of exp.fill.tags) {
      const list = await spy<Record<string, { appid: number; positive: number }>>(`request=tag&tag=${encodeURIComponent(tag)}`);
      for (const a of Object.values(list)) pool.set(a.appid, Math.max(pool.get(a.appid) ?? 0, a.positive));
    }
    const candidates = [...pool]
      .filter(([, positive]) => exp.games.length > 0 || positive >= MIN_POSITIVE)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);
    let looked = 0;
    for (const id of candidates) {
      if (games.length >= TARGET || looked >= 600) break;
      if (used.has(id)) continue;
      looked++;
      const info = await spy<{ tags?: Record<string, number> | [] }>(`request=appdetails&appid=${id}`);
      const top5 = Object.keys(Array.isArray(info.tags) ? {} : (info.tags ?? {})).slice(0, 5);
      const byTag = exp.fill.tags.some((t) => top5.includes(t));
      let g: Game | null = null;
      if (byTag || exp.fill.genre) {
        g = await load(id, false);
        if (g && !byTag && !(g.app.genres ?? []).some((x) => x.description === exp.fill.genre)) g = null;
      }
      if (g && exp.games.length === 0 && SKIP_FILL.has(cleanName(g.app.name).toLowerCase())) g = null;
      if (!g) continue;
      used.add(id);
      names.add(baseName(g.app.name));
      games.push(g);
    }
    if (!games.every((g) => g.logo)) console.warn(`  ${exp.name}: sin logo: ${games.filter((g) => !g.logo).map((g) => cleanName(g.app.name)).join(', ')}`);
    const byLove = [...games].sort((a, b) => (b.app.recommendations?.total ?? 0) - (a.app.recommendations?.total ?? 0));
    const rank = new Map(byLove.map((g, i) => [g.app.steam_appid, i]));
    const cards: Card[] = [];
    games.forEach((g, i) => {
      const { app } = g;
      const editions = editionsFor(rank.get(app.steam_appid)!);
      const studio = app.developers?.[0] ?? '';
      const genres = (app.genres ?? []).map((x) => x.description).filter((x) => !/acceso anticipado|free to play|gratuito/i.test(x)).slice(0, 2).join(', ');
      for (const [rarity, finish] of editions) {
        const info: VideoGameInfo = {
          finish,
          ...(g.logo ? { logo: g.logo } : {}),
          ...(g.art ? { art: g.art } : {}),
          ...(app.metacritic ? { score: app.metacritic.score } : {}),
        };
        cards.push({
          id: `vg-${app.steam_appid}-${finish}`,
          expansionId: exp.id,
          number: `${String(i + 1).padStart(2, '0')}-${FINISH_CODE[finish]}`,
          name: cleanName(app.name),
          rarity,
          imageSmall: g.cover,
          imageLarge: g.cover2x,
          supertype: 'Videojuego',
          ...(g.year ? { subtypes: [g.year] } : {}),
          typeLine: studio,
          facts: [
            ...(g.year ? [{ label: 'Año', value: g.year }] : []),
            ...(genres ? [{ label: 'Género', value: genres }] : []),
            ...(app.metacritic ? [{ label: 'Metacritic', value: String(app.metacritic.score) }] : []),
            ...(app.recommendations ? [{ label: 'Reseñas en Steam', value: app.recommendations.total.toLocaleString('es-ES') }] : []),
            ...(app.short_description ? [{ label: 'De qué va', value: app.short_description.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim() }] : []),
          ],
          videogame: info,
        });
      }
    });
    writeFileSync(join(outDir, 'cards', `${exp.id}.json`), JSON.stringify(cards));
    expansions.push({
      id: exp.id,
      gameId: 'videojuegos',
      name: exp.name,
      series: 'Colecciones',
      era: 'MAIN',
      releaseDate: exp.date,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: byLove[0]?.cover ?? '',
      totalCards: cards.length,
    });
    console.log(`${exp.name}: ${games.length} juegos (${exp.games.length} fijos), ${cards.length} cartas · ${games.map((g) => cleanName(g.app.name)).join(' | ')}`);
  }
  // Las de consolas (`ingest-videojuegos-consolas.ts`) se quedan.
  writeFileSync(join(outDir, 'sets.json'), JSON.stringify([...expansions, ...prevSets.filter((e) => e.series === 'Consolas')]));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
