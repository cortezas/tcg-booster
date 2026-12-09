import { Card, CollectionEntry, Expansion, GameId, RarityTier, TIER_LABELS, tierScore } from '../models';
import { CRAFT_COST } from '../economy/dust';
import { GOLDEN_COPIES } from '../collection/collection.repository';
import type { Grading } from '../grading/grading';
import { seriesLabel } from '../../shared/pipes/series-label.pipe';
import { GAMES } from '../data/games';
import { expansionsOf } from '../collection/shared-cards';

/**
 * Misiones (fase 4 de «Bóveda · Tasación», diseño de Claude Design): retos largos que salen del catálogo.
 *
 * Lógica PURA: recibe el catálogo cargado (expansiones y cartas de los juegos empezados), la colección, las doradas, las
 * tasaciones y lo ya reclamado, y devuelve las misiones con su progreso. Sin estado: los ids son estables (dependen del
 * catálogo, no del momento), así que una misión reclamada sigue reclamada.
 *
 * Reglas del diseño:
 * - Solo se generan misiones que se pueden completar con el catálogo cargado (nada sin sobre).
 * - Cada carta que falta dice dónde sale y cuánto cuesta fabricarla.
 * - El premio crece con la dificultad: cuenta la rareza de lo que pide, no solo el número de cartas.
 * - Las escaleras (3 → 5 → 10…) enseñan solo el siguiente peldaño sin reclamar.
 */

export type MissionType = 'cruzada' | 'personaje' | 'rareza' | 'juego' | 'temporal';

export const MISSION_TYPE_LABELS: Record<MissionType, string> = {
  cruzada: 'Cruzada',
  personaje: 'Personaje',
  rareza: 'Rareza y acabado',
  juego: 'Por juego',
  temporal: 'Temporal',
};

/** Carta del catálogo dentro de una misión (para «Me faltan» y «Tengo»). */
export interface MissionCard {
  cardId: string;
  gameId: GameId;
  expansionId: string;
  expansionName: string;
  name: string;
  number: string;
  tier: RarityTier;
  image: string;
  /** La carta del catálogo (para abrir su ficha). */
  src: Card;
}

/** Algo que falta: una carta concreta o un paso (una era, un año, un juego, una funda…). */
export interface MissionStep {
  key: string;
  name: string;
  info: string;
  /** Polvo para fabricarla (solo cartas). */
  cost?: number;
  card?: MissionCard;
  /** Atajo: ruta y texto del botón. */
  go?: { label: string; route: string[]; query?: Record<string, string> };
}

export interface Mission {
  id: string;
  title: string;
  desc: string;
  type: MissionType;
  /** Juegos de la misión ('*' = cualquiera). */
  games: (GameId | '*')[];
  have: number;
  total: number;
  /** Polvo del premio (0 = se reclama fuera, p. ej. los retos semanales del pase). */
  reward: number;
  /** Texto del premio cuando no es polvo. */
  rewardText?: string;
  /** Lo que falta (todo; la pantalla enseña los primeros). */
  missing: MissionStep[];
  /** Cartas que ya tienes (para «Tengo»; puede estar vacía en misiones sin cartas). */
  owned: MissionCard[];
  /** Atajo principal del pie del detalle. */
  shortcut?: { label: string; sub?: string; route: string[]; query?: Record<string, string> };
  /** Plazo («Quedan 3 días») en las temporales. */
  deadline?: string;
  /** Peldaños de la escalera que vienen después de este (aún no se enseñan, pero cuentan en el total). */
  later?: number;
  /** Se reclama en otra pantalla (retos semanales → pase). */
  claimElsewhere?: { label: string; route: string[] };
  /** Premio extra además del polvo: sobres que se guardan con los del pase (`missionBonus`). */
  bonus?: MissionBonus;
}

export interface MissionBonus {
  kind: 'hit_pack' | 'gold_pack';
  amount: number;
}

export const BONUS_LABEL: Record<MissionBonus['kind'], [string, string]> = {
  hit_pack: ['sobre con hit', 'sobres con hit'],
  gold_pack: ['sobre dorado', 'sobres dorados'],
};

export function bonusText(b: MissionBonus): string {
  return `${b.amount} ${BONUS_LABEL[b.kind][b.amount === 1 ? 0 : 1]}`;
}

/** Las misiones gordas dan además sobres (por su id; el servidor acepta 1-3 sobres por misión). */
export function missionBonus(id: string): MissionBonus | undefined {
  const p = id.split(':')[0];
  const n = Number(id.split(':').pop());
  switch (p) {
    case 'full':
    case 'hits':
      return { kind: 'hit_pack', amount: 1 };
    case 'ps':
    case 'ef':
      return { kind: 'gold_pack', amount: 1 };
    case 'ed':
      return n >= 10 ? { kind: 'gold_pack', amount: 1 } : { kind: 'hit_pack', amount: n >= 3 ? 2 : 1 };
    case 'pg':
      return n === 100 ? { kind: 'gold_pack', amount: 3 } : n >= 50 ? { kind: 'gold_pack', amount: 1 } : n >= 25 ? { kind: 'hit_pack', amount: 1 } : undefined;
    case 'g10':
      return { kind: 'hit_pack', amount: n >= 5 ? 2 : 1 };
    case 'gold':
      return n >= 10 ? { kind: 'gold_pack', amount: 1 } : undefined;
    case 'gu':
      return n >= 5000 ? { kind: 'gold_pack', amount: 1 } : undefined;
    default:
      return undefined;
  }
}

/** Títulos y dorsos por misiones reclamadas (sin servidor: salen de `mission_claims`). */
export interface MissionCosmetic {
  at: number;
  kind: 'title' | 'back';
  value: string;
  name: string;
}
export const MISSION_COSMETICS: readonly MissionCosmetic[] = [
  { at: 10, kind: 'title', value: 'Aventurero', name: 'Título: Aventurero' },
  { at: 50, kind: 'back', value: 'mision-brujula', name: 'Dorso Brújula' },
  { at: 150, kind: 'title', value: 'Cazamisiones', name: 'Título: Cazamisiones' },
  { at: 400, kind: 'back', value: 'mision-mapa', name: 'Dorso Mapa' },
  { at: 1000, kind: 'title', value: 'Leyenda de las misiones', name: 'Título: Leyenda de las misiones' },
  { at: 2500, kind: 'back', value: 'mision-trofeo', name: 'Dorso Trofeo' },
];

/** Catálogo cargado de un juego. */
export interface GameCatalog {
  gameId: GameId;
  gameName: string;
  expansions: readonly Expansion[];
  /** Cartas por expansión (solo las cargadas). */
  cards: ReadonlyMap<string, readonly Card[]>;
  tierOf: (card: Card) => RarityTier;
}

export interface MissionInput {
  games: readonly GameCatalog[];
  entries: ReadonlyMap<string, CollectionEntry>;
  golden: ReadonlyMap<string, number>;
  gradings: readonly Grading[];
  claimed: ReadonlySet<string>;
  /** Cartas compradas con polvo (misiones de «A medida»). */
  crafted?: number;
  /** Sets de LEGO que has montado alguna vez (misiones de montaje). */
  legoBuilt?: ReadonlySet<string>;
}

// ───────────── Premios ─────────────

/** Peso de cada rareza en el premio (polvo por carta pedida). */
export const MISSION_WEIGHT: Record<RarityTier, number> = {
  common: 4,
  uncommon: 6,
  rare: 12,
  holo: 25,
  ultra: 60,
  illustration: 120,
  special: 300,
  hyper: 450,
};
export const MISSION_MIN_REWARD = 100;
/** Tope por misión (igual en SQL: `mission_claim`). */
export const MISSION_MAX_REWARD = 3000;

export function missionReward(raw: number): number {
  const r = Math.round(raw / 50) * 50;
  return Math.max(MISSION_MIN_REWARD, Math.min(MISSION_MAX_REWARD, r));
}

export function rewardForTiers(tiers: readonly RarityTier[]): number {
  return missionReward(tiers.reduce((s, t) => s + MISSION_WEIGHT[t], 0));
}

// ───────────── Utilidades ─────────────

/** Sin mayúsculas ni tildes. */
export function norm(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function wordMatcher(name: string): RegExp {
  const esc = norm(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`);
}

/** Primer peldaño de la escalera sin reclamar (null = todos reclamados o ninguno alcanzable). */
export function nextStep(steps: readonly number[], max: number, isClaimed: (n: number) => boolean): number | null {
  for (const n of steps) {
    if (n > max) return null;
    if (!isClaimed(n)) return n;
  }
  return null;
}

const PLURAL: Record<RarityTier, string> = {
  common: 'comunes',
  uncommon: 'poco comunes',
  rare: 'raras',
  holo: 'holo',
  ultra: 'ultra raras',
  illustration: 'ilustraciones',
  special: 'especiales',
  hyper: 'hiper',
};

function cardRef(c: Card, g: GameCatalog, expName: string): MissionCard {
  return {
    cardId: c.id,
    gameId: g.gameId,
    expansionId: c.expansionId,
    expansionName: expName,
    name: c.name,
    number: c.number,
    tier: g.tierOf(c),
    image: c.imageSmall,
    src: c,
  };
}

function cardStep(m: MissionCard): MissionStep {
  return {
    key: m.cardId,
    name: m.name,
    info: `${m.number} · ${TIER_LABELS[m.tier]} · ${m.expansionName}`,
    cost: CRAFT_COST[m.tier],
    card: m,
    go: { label: 'Ir a la expansión', route: ['/', m.gameId, m.expansionId], query: { carta: m.cardId } },
  };
}

/** Lo que falta, de lo más barato a lo más caro (lo más fácil primero). */
function byCost(a: MissionStep, b: MissionStep): number {
  return (a.cost ?? 0) - (b.cost ?? 0) || a.name.localeCompare(b.name);
}

/** La expansión que más faltas cubre (atajo «Abrir …»). */
function bestExpansion(missing: readonly MissionCard[]): { id: string; gameId: GameId; name: string; n: number } | null {
  const by = new Map<string, { id: string; gameId: GameId; name: string; n: number }>();
  for (const m of missing) {
    const cur = by.get(m.expansionId) ?? { id: m.expansionId, gameId: m.gameId, name: m.expansionName, n: 0 };
    cur.n++;
    by.set(m.expansionId, cur);
  }
  return [...by.values()].sort((a, b) => b.n - a.n)[0] ?? null;
}

function openShortcut(missing: readonly MissionCard[]): Mission['shortcut'] {
  const best = bestExpansion(missing);
  if (!best) return undefined;
  return {
    label: `Abrir ${best.name}`,
    sub: best.n === 1 ? 'Ahí sale la que te falta' : `Ahí salen ${best.n} de las que te faltan`,
    route: ['/', best.gameId, best.id],
  };
}

/** Misión de cartas: «tener N de este conjunto» (todas si `target` no se da). */
function cardMission(
  base: Omit<Mission, 'have' | 'total' | 'missing' | 'owned' | 'reward' | 'shortcut'>,
  pool: readonly MissionCard[],
  entries: ReadonlyMap<string, CollectionEntry>,
  target = pool.length,
  reward?: number,
): Mission {
  const owned = pool.filter((c) => (entries.get(c.cardId)?.count ?? 0) > 0);
  const missingCards = pool.filter((c) => !((entries.get(c.cardId)?.count ?? 0) > 0));
  const have = Math.min(target, owned.length);
  // Premio: lo que pide (las `target` más baratas del conjunto, que es lo mínimo para cumplirla).
  const tiers = target >= pool.length ? pool.map((c) => c.tier) : [...pool].sort((a, b) => tierScore(a.tier) - tierScore(b.tier)).slice(0, target).map((c) => c.tier);
  return {
    ...base,
    have,
    total: target,
    reward: reward ?? rewardForTiers(tiers),
    missing: have >= target ? [] : missingCards.map(cardStep).sort(byCost),
    owned,
    shortcut: have >= target ? undefined : openShortcut(missingCards),
  };
}

/** Nombre base de una carta para agrupar personajes: sin paréntesis ni coletillas («ex», «VMAX», «GX»…). */
export function baseName(name: string): string {
  let s = name.replace(/\s*[([].*?[)\]]/g, '').trim();
  const tail = /\s+(ex|EX|GX|V|VMAX|VSTAR|V-UNION|BREAK|LV\.?\s?X|Prime|LEGEND|δ|☆|◇|★|Star|TAG TEAM)$/;
  for (let i = 0; i < 3 && tail.test(s); i++) s = s.replace(tail, '').trim();
  return s;
}

// ───────────── Personajes ─────────────

/** Personajes por juego («<nombre> en N cartas»). Solo salen si hay bastantes cartas y ya tienes alguna. */
export const CHARACTERS: Partial<Record<GameId, readonly string[]>> = {
  pokemon: [
    'Pikachu', 'Charizard', 'Mewtwo', 'Mew', 'Eevee', 'Gengar', 'Lucario', 'Snorlax', 'Rayquaza', 'Greninja', 'Umbreon',
    'Espeon', 'Sylveon', 'Gardevoir', 'Dragonite', 'Gyarados', 'Blastoise', 'Venusaur', 'Bulbasaur', 'Squirtle',
    'Charmander', 'Jigglypuff', 'Psyduck', 'Magikarp', 'Lugia', 'Ho-Oh', 'Celebi', 'Tyranitar', 'Arceus', 'Giratina',
    'Dialga', 'Palkia', 'Darkrai', 'Zoroark', 'Garchomp', 'Mimikyu', 'Lapras', 'Vaporeon', 'Jolteon', 'Flareon',
    'Leafeon', 'Glaceon', 'Alakazam', 'Machamp', 'Arcanine', 'Ninetales', 'Raichu', 'Zapdos', 'Moltres', 'Articuno',
    'Pidgeot', 'Scizor', 'Metagross', 'Salamence', 'Kyogre', 'Groudon', 'Latias', 'Latios', 'Lucario', 'Togepi',
  ],
  'one-piece': [
    'Luffy', 'Zoro', 'Nami', 'Sanji', 'Usopp', 'Chopper', 'Robin', 'Franky', 'Brook', 'Jinbe', 'Shanks', 'Ace', 'Sabo',
    'Law', 'Boa Hancock', 'Kaido', 'Yamato', 'Big Mom', 'Kid', 'Katakuri', 'Doflamingo', 'Crocodile', 'Mihawk',
    'Buggy', 'Smoker', 'Koby', 'Garp', 'Whitebeard', 'Blackbeard', 'Akainu', 'Kizaru', 'Aokiji', 'Enel', 'Uta',
  ],
  'dragon-ball-fw': ['Goku', 'Vegeta', 'Gohan', 'Goten', 'Trunks', 'Piccolo', 'Frieza', 'Cell', 'Majin Buu', 'Broly', 'Bulma', 'Krillin', 'Beerus', 'Whis', 'Jiren', 'Android 18', 'Android 17', 'Gogeta', 'Vegito', 'Hit'],
  magic: [
    'Jace', 'Chandra', 'Liliana', 'Nissa', 'Gideon', 'Ajani', 'Garruk', 'Sorin', 'Elspeth', 'Teferi', 'Karn', 'Ugin',
    'Nicol Bolas', 'Sarkhan', 'Vraska', 'Tezzeret', 'Nahiri', 'Kaya', 'Ral', 'Tamiyo', 'Urza', 'Yawgmoth', 'Sliver',
    'Dragon', 'Angel', 'Goblin', 'Elf', 'Zombie', 'Vampire', 'Merfolk',
  ],
  yugioh: ['Dark Magician', 'Blue-Eyes', 'Red-Eyes', 'Kuriboh', 'Exodia', 'Elemental HERO', 'Cyber Dragon', 'Stardust', 'Black Luster', 'Summoned Skull', 'Harpie', 'Toon', 'Gladiator Beast', 'Blackwing', 'Sky Striker', 'Dragonmaid', 'Branded', 'Despia'],
  lorcana: ['Mickey', 'Minnie', 'Donald', 'Goofy', 'Stitch', 'Elsa', 'Anna', 'Ariel', 'Simba', 'Maleficent', 'Ursula', 'Belle', 'Beast', 'Rapunzel', 'Moana', 'Hades', 'Hercules', 'Aladdin', 'Jasmine', 'Genie', 'Jafar', 'Mulan', 'Pinocchio', 'Peter Pan', 'Tinker Bell', 'Captain Hook', 'Scar', 'Cinderella', 'Robin Hood', 'Merlin'],
  'star-wars-unlimited': ['Darth Vader', 'Luke Skywalker', 'Han Solo', 'Leia', 'Boba Fett', 'Yoda', 'Obi-Wan', 'Chewbacca', 'Palpatine', 'Grogu', 'Mandalorian', 'Ahsoka', 'Anakin', 'Thrawn', 'Lando', 'Kylo Ren', 'Rey', 'Padme', 'Maul', 'Dooku', 'Jabba', 'Cassian', 'Hera', 'Sabine', 'Rebel', 'Stormtrooper', 'TIE', 'X-Wing'],
  digimon: ['Agumon', 'Gabumon', 'Patamon', 'Gatomon', 'Tailmon', 'Biyomon', 'Tentomon', 'Palmon', 'Gomamon', 'Veemon', 'Guilmon', 'Renamon', 'Terriermon', 'Omnimon', 'Omegamon', 'Imperialdramon', 'WarGreymon', 'MetalGarurumon', 'Greymon', 'Garurumon', 'Angemon', 'Angewomon', 'Gallantmon', 'Dukemon', 'Beelzemon', 'Lucemon'],
  gundam: ['Gundam', 'Zaku', 'Char', 'Amuro', 'Strike Freedom', 'Freedom', 'Justice', 'Exia', 'Unicorn', 'Barbatos', 'Aerial', 'Wing', 'Sazabi', 'Nu Gundam', 'Gouf', 'Dom'],
  riftbound: ['Jinx', 'Vi', 'Ahri', 'Yasuo', 'Lux', 'Teemo', 'Darius', 'Garen', 'Ezreal', 'Caitlyn', 'Ekko', 'Viktor', 'Leona', 'Miss Fortune', 'Annie', 'Lee Sin', 'Master Yi', 'Volibear', 'Sett', 'Kai\'Sa'],
  lol: ['Jinx', 'Vi', 'Ahri', 'Yasuo', 'Lux', 'Teemo', 'Darius', 'Garen', 'Ezreal', 'Caitlyn', 'Ekko', 'Leona', 'Miss Fortune', 'Annie', 'Lee Sin', 'Master Yi', 'Kai\'Sa', 'Akali', 'Thresh', 'Zed', 'Katarina', 'Seraphine', 'Sona', 'Lulu'],
  comics: ['Spider-Man', 'Batman', 'Superman', 'Wonder Woman', 'Wolverine', 'Iron Man', 'Captain America', 'Thor', 'Hulk', 'Black Widow', 'Joker', 'Harley Quinn', 'Deadpool', 'Venom', 'Flash', 'Green Lantern', 'Aquaman', 'Catwoman', 'Magneto', 'Storm', 'Thanos', 'Doctor Strange', 'Black Panther', 'Robin', 'Green Goblin', 'Daredevil', 'Punisher', 'Loki'],
  anime: ['Goku', 'Vegeta', 'Naruto', 'Sasuke', 'Luffy', 'Zoro', 'Pikachu', 'Eren', 'Mikasa', 'Levi', 'Tanjiro', 'Nezuko', 'Gojo', 'Itadori', 'Deku', 'Bakugo', 'Ichigo', 'Light', 'Saitama', 'Edward', 'Sailor Moon', 'Totoro', 'Asuka', 'Rei', 'Shinji', 'Spike', 'Kakashi', 'Gon', 'Killua', 'Anya', 'Frieren'],
  wwe: ['John Cena', 'The Rock', 'Undertaker', 'Stone Cold', 'Rey Mysterio', 'Roman Reigns', 'Seth Rollins', 'CM Punk', 'Randy Orton', 'Triple H', 'Shawn Michaels', 'Bret Hart', 'Hulk Hogan', 'Rhea Ripley', 'Becky Lynch', 'Charlotte', 'Bianca Belair', 'Cody Rhodes', 'Kane', 'Batista', 'Edge', 'Kurt Angle'],
};

/** Personajes que cruzan juegos («Goku en dos juegos»). */
export const CROSS_CHARACTERS: readonly string[] = ['Goku', 'Vegeta', 'Luffy', 'Zoro', 'Pikachu', 'Spider-Man', 'Batman', 'Jinx', 'Ahri', 'Yasuo', 'Lux', 'Mickey', 'Stitch', 'Darth Vader', 'Agumon', 'Naruto', 'Gundam'];

const CHAR_STEPS = [3, 5, 10, 20, 40, 80, 150, 300];
const TIER_STEPS = [3, 5, 10, 25, 50, 100, 250, 500, 1000, 2500];
const UNIQUE_STEPS = [50, 100, 250, 500, 1000, 1500, 2500, 4000, 6000, 8000, 10000, 15000, 20000, 30000];
const EXP_DONE_STEPS = [1, 3, 5, 10, 15, 25, 40, 60, 100];
const REVERSE_STEPS = [10, 25, 50, 100, 250, 500, 1000, 1500, 2500, 5000];
const GOLD_STEPS = [1, 3, 5, 10, 25, 50, 100];
const GRADED_STEPS = [1, 3, 5, 10, 25, 50];
const TEN_STEPS = [1, 3, 5, 10];
const ARTIST_STEPS = [5, 10, 20, 40, 80, 150];
const HIT_STEPS = [5, 10, 25, 50, 100, 250, 500, 1000, 2000, 4000];
const EXP_START_STEPS = [3, 5, 10, 20, 40, 80, 150, 250];
const GAME_GOLD_STEPS = [1, 3, 10, 25, 50];
const COPIES_STEPS = [100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 30000, 40000, 50000, 75000, 100000, 150000, 250000];
const ALL_UNIQUE_STEPS = [100, 250, 500, 1000, 2500, 4000, 5000, 7500, 10000, 12500, 15000, 20000, 25000, 35000, 50000];
const DUPES_STEPS = [10, 25, 50, 100, 250, 500, 1000, 1500, 2500, 4000, 6000];
const DUPES10_STEPS = [5, 25, 100, 250, 500, 1000, 2000, 3000];
const MAX_COPIES_STEPS = [10, 25, 50, 100, 150, 200, 300, 500];
const HIT_COPIES_STEPS = [2, 3, 5, 10, 25];
const CRAFT_STEPS = [1, 5, 10, 25, 50, 100, 250, 500];
const GAME_PCT_STEPS = [5, 10, 25, 50, 75, 90, 100];
const ALL_HITS_STEPS = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
const GAMES_STEPS = [2, 3, 5, 8, 12, 16, 20, 25];
/** Personajes sacados solos de los nombres de las cartas, por juego. */
const AUTO_CHARS = 60;
/** Rarezas con misión «todas las X de la expansión». */
const EXP_TIERS: readonly RarityTier[] = ['common', 'uncommon', 'rare', 'holo', 'ultra', 'illustration', 'special', 'hyper'];
/** Juegos con ilustrador en los datos (en fútbol/NBA/WWE el «artista» es el autor de la foto). */
const ARTIST_GAMES = new Set<string>(['magic', 'pokemon', 'lorcana', 'star-wars-unlimited', 'riftbound', 'digimon', 'one-piece', 'gundam', 'dragon-ball-fw', 'yugioh']);

// ───────────── Generación ─────────────

/** Escalera de sets montados. */
export const LEGO_BUILT_STEPS: readonly number[] = [1, 3, 5, 10, 25, 50, 100, 180];

/** Premio de montar un set: ~1,5 de polvo por pieza (mín. 100, máx. 3.000, de 50 en 50). */
export function legoBuildReward(pieces: number): number {
  return Math.min(MISSION_MAX_REWARD, Math.max(MISSION_MIN_REWARD, Math.round((pieces * 1.5) / 50) * 50));
}

export function generateMissions(input: MissionInput): Mission[] {
  const out: Mission[] = [];
  const { entries, claimed } = input;
  const owns = (id: string) => (entries.get(id)?.count ?? 0) > 0;
  /** Escalera: añade la misión del siguiente peldaño sin reclamar. */
  const ladder = (prefix: string, steps: readonly number[], max: number, make: (n: number, id: string) => Mission | null) => {
    const n = nextStep(steps, max, (k) => claimed.has(`${prefix}:${k}`));
    if (n === null) return;
    const m = make(n, `${prefix}:${n}`);
    if (!m) return;
    const later = steps.filter((k) => k > n && k <= max && !claimed.has(`${prefix}:${k}`)).length;
    if (later > 0) m.later = later;
    out.push(m);
  };

  const crossPools = new Map<string, Map<GameId, MissionCard[]>>();

  for (const g of input.games) {
    const expById = new Map(g.expansions.map((e) => [e.id, e]));
    const started = new Set<string>();
    for (const e of entries.values()) if (e.gameId === g.gameId && e.count > 0) started.add(e.expansionId);
    if (started.size === 0) continue;

    // Todas las cartas cargadas del juego.
    const all: MissionCard[] = [];
    for (const [expId, cards] of g.cards) {
      const exp = expById.get(expId);
      if (!exp) continue;
      for (const c of cards) all.push(cardRef(c, g, exp.name));
    }

    // ── LEGO: juntar todas las bolsas de cada set (con ellas se monta en 3D) ──
    const bySet = new Map<string, MissionCard[]>();
    for (const m of all) {
      const b = m.src.bloques;
      if (b) bySet.set(b.set, [...(bySet.get(b.set) ?? []), m]);
    }
    for (const [setId, bags] of bySet) {
      if (!bags.some((c) => owns(c.cardId))) continue;
      const b = bags[0].src.bloques!;
      const mission = cardMission(
        {
          id: `lego:${g.gameId}:${setId}`,
          games: [g.gameId],
          type: 'juego',
          title: `Junta las bolsas de ${b.setName}`,
          desc: `Las ${b.bags} bolsas del set (${b.pieces} piezas). Con todas, podrás montarlo en 3D.`,
        },
        bags,
        entries,
      );
      if (mission.have >= mission.total) mission.shortcut = { label: `Montar ${b.setName}`, route: ['/montar', setId] };
      out.push(mission);

      // Con todas las bolsas: montarlo (premio según piezas).
      if (mission.have >= mission.total) {
        const built = input.legoBuilt?.has(setId) ?? false;
        out.push({
          id: `lego-build:${g.gameId}:${setId}`,
          games: [g.gameId],
          type: 'juego',
          title: `Monta ${b.setName}`,
          desc: `Coloca las ${b.pieces} piezas del set, una a una, hasta terminarlo.`,
          have: built ? 1 : 0,
          total: 1,
          reward: legoBuildReward(b.pieces),
          missing: built ? [] : [{ key: setId, name: b.setName, info: `${b.pieces} piezas`, go: { label: 'Montar', route: ['/montar', setId] } }],
          owned: [],
          shortcut: built ? undefined : { label: `Montar ${b.setName}`, route: ['/montar', setId] },
        });
      }
    }

    // Sets montados de este juego (escalera).
    if (bySet.size) {
      const builtHere = [...bySet.keys()].filter((id) => input.legoBuilt?.has(id));
      ladder(`lego-built:${g.gameId}`, LEGO_BUILT_STEPS, bySet.size, (n, id) => ({
        id,
        games: [g.gameId],
        type: 'juego',
        title: n === 1 ? 'Monta tu primer set' : `Monta ${n} sets distintos`,
        desc: `Termina ${n === 1 ? 'un set' : `${n} sets distintos`} de ${g.gameName} (los que quieras).`,
        have: Math.min(n, builtHere.length),
        total: n,
        reward: missionReward(n * 150),
        missing: [],
        owned: [],
        shortcut: builtHere.length >= n ? undefined : { label: 'Ver la Vitrina', route: ['/vitrina'] },
      }));
    }

    // ── Por expansión: mitad, completa y todas las de cada rareza ──
    for (const expId of started) {
      const exp = expById.get(expId);
      const cards = g.cards.get(expId);
      if (!exp || !cards || cards.length === 0) continue;
      const pool = cards.map((c) => cardRef(c, g, exp.name));
      const have = pool.filter((c) => owns(c.cardId)).length;
      const base = { games: [g.gameId], type: 'juego' as const, desc: '' };
      if (pool.length >= 20) {
        const half = Math.ceil(pool.length / 2);
        out.push(
          cardMission(
            { ...base, id: `half:${g.gameId}:${expId}`, title: `La mitad de ${exp.name}`, desc: `Consigue ${half} de las ${pool.length} cartas de la expansión.` },
            pool,
            entries,
            half,
            missionReward(half * 6),
          ),
        );
      }
      if (pool.length >= 40) {
        // Un cuarto y tres cuartos: peldaños intermedios para las expansiones grandes.
        for (const [key, frac, word] of [['q1', 0.25, 'Un cuarto'], ['q3', 0.75, 'Tres cuartos']] as const) {
          if (key === 'q3' && have * 2 < pool.length * 0.4) continue;
          const n = Math.ceil(pool.length * frac);
          out.push(
            cardMission(
              { ...base, id: `${key}:${g.gameId}:${expId}`, title: `${word} de ${exp.name}`, desc: `Consigue ${n} de las ${pool.length} cartas de la expansión.` },
              pool,
              entries,
              n,
              missionReward(n * 6),
            ),
          );
        }
      }
      const hits = pool.filter((c) => tierScore(c.tier) >= tierScore('ultra'));
      if (hits.length >= 3 && hits.length < pool.length && hits.some((c) => owns(c.cardId))) {
        out.push(
          cardMission(
            { ...base, type: 'rareza', id: `hits:${g.gameId}:${expId}`, title: `Todos los hits de ${exp.name}`, desc: `Las ${hits.length} cartas ultra raras o mejores de la expansión.` },
            hits,
            entries,
          ),
        );
      }
      // Una de cada rareza de la expansión.
      const tiersHere = [...new Set(pool.map((c) => c.tier))].sort((a, b) => tierScore(a) - tierScore(b));
      if (tiersHere.length >= 3) {
        const got = tiersHere.filter((t) => pool.some((c) => c.tier === t && owns(c.cardId)));
        out.push({
          id: `rb:${g.gameId}:${expId}`,
          games: [g.gameId],
          type: 'rareza',
          title: `Arcoíris de ${exp.name}`,
          desc: `Una carta de cada rareza de la expansión (${tiersHere.length} rarezas).`,
          have: got.length,
          total: tiersHere.length,
          reward: rewardForTiers(tiersHere),
          missing: tiersHere
            .filter((t) => !got.includes(t))
            .map((t) => {
              const cheapest = pool.filter((c) => c.tier === t).sort((a, b) => a.number.localeCompare(b.number, 'es', { numeric: true }))[0];
              return { ...cardStep(cheapest), key: `rb-${t}`, info: `Cualquier ${TIER_LABELS[t].toLowerCase()} · por ejemplo, esta` };
            }),
          owned: tiersHere.map((t) => pool.find((c) => c.tier === t && owns(c.cardId))).filter((c): c is MissionCard => !!c),
        });
      }
      // Holo inverso de toda la expansión (solo si ya tienes alguna inversa de ella: así sabemos que existen).
      const revOf = (c: MissionCard) => (entries.get(c.cardId)?.reverseCount ?? 0) > 0;
      const revHave = pool.filter(revOf);
      if (revHave.length > 0) {
        out.push({
          id: `rx:${g.gameId}:${expId}`,
          games: [g.gameId],
          type: 'rareza',
          title: `${exp.name} en holo inverso`,
          desc: `Las ${pool.length} cartas de la expansión en su versión holo inversa (o foil).`,
          have: revHave.length,
          total: pool.length,
          reward: missionReward(rewardForTiers(pool.map((c) => c.tier)) * 1.2),
          missing: revHave.length >= pool.length ? [] : pool.filter((c) => !revOf(c)).map((c) => ({ ...cardStep(c), info: 'Te falta en holo inverso' })),
          owned: revHave,
          shortcut: revHave.length >= pool.length ? undefined : { label: `Abrir ${exp.name}`, route: ['/', g.gameId, expId] },
        });
      }
      // Del 1 al 20: las primeras cartas de la lista (para expansiones grandes).
      if (pool.length >= 40) {
        const first = [...pool].sort((a, b) => a.number.localeCompare(b.number, 'es', { numeric: true })).slice(0, 20);
        out.push(
          cardMission(
            { ...base, type: 'cruzada', id: `n20:${g.gameId}:${expId}`, title: `Del 1 al 20 de ${exp.name}`, desc: `Las 20 primeras cartas de la expansión, por número.` },
            first,
            entries,
          ),
        );
      }
      // Dos de cada: a partir de la mitad de la expansión.
      if (have * 2 >= pool.length && pool.length >= 10) {
        const two = pool.filter((c) => (entries.get(c.cardId)?.count ?? 0) >= 2);
        out.push({
          id: `p2:${g.gameId}:${expId}`,
          games: [g.gameId],
          type: 'juego',
          title: `${exp.name} x2`,
          desc: `2 copias de cada una de las ${pool.length} cartas de la expansión.`,
          have: two.length,
          total: pool.length,
          reward: missionReward(rewardForTiers(pool.map((c) => c.tier)) * 0.8),
          missing:
            two.length >= pool.length
              ? []
              : pool
                  .filter((c) => (entries.get(c.cardId)?.count ?? 0) < 2)
                  .map((c) => ({ ...cardStep(c), info: `Tienes ${entries.get(c.cardId)?.count ?? 0} de 2` }))
                  .sort(byCost),
          owned: two,
          shortcut: two.length >= pool.length ? undefined : { label: `Abrir ${exp.name}`, route: ['/', g.gameId, expId] },
        });
      }
      // Juego completo x4: para quien ya la tiene casi entera (los que abren mucho tienen 5+ copias de muchas).
      if (have * 4 >= pool.length * 3) {
        const four = pool.filter((c) => (entries.get(c.cardId)?.count ?? 0) >= 4);
        out.push({
          id: `ps:${g.gameId}:${expId}`,
          games: [g.gameId],
          type: 'juego',
          title: `${exp.name} x4`,
          desc: `4 copias de cada una de las ${pool.length} cartas de la expansión.`,
          have: four.length,
          total: pool.length,
          reward: missionReward(rewardForTiers(pool.map((c) => c.tier)) * 1.5),
          missing:
            four.length >= pool.length
              ? []
              : pool
                  .filter((c) => (entries.get(c.cardId)?.count ?? 0) < 4)
                  .map((c) => ({ ...cardStep(c), info: `Tienes ${entries.get(c.cardId)?.count ?? 0} de 4` }))
                  .sort(byCost),
          owned: four,
          shortcut: four.length >= pool.length ? undefined : { label: `Abrir ${exp.name}`, route: ['/', g.gameId, expId] },
        });
      }
      if (have * 4 >= pool.length || pool.length < 40) {
        out.push(
          cardMission(
            { ...base, id: `full:${g.gameId}:${expId}`, title: `Completa ${exp.name}`, desc: `Las ${pool.length} cartas de la expansión, de la primera a la última.` },
            pool,
            entries,
          ),
        );
      }
      const byTier = new Map<RarityTier, MissionCard[]>();
      for (const c of pool) byTier.set(c.tier, [...(byTier.get(c.tier) ?? []), c]);
      for (const t of EXP_TIERS) {
        const list = byTier.get(t) ?? [];
        const min = tierScore(t) >= tierScore('ultra') ? 2 : 4;
        if (list.length < min || list.length === pool.length) continue;
        out.push(
          cardMission(
            { ...base, id: `xt:${g.gameId}:${expId}:${t}`, title: `Todas las ${PLURAL[t]} de ${exp.name}`, desc: `Las ${list.length} cartas de rareza ${TIER_LABELS[t].toLowerCase()} de la expansión.` },
            list,
            entries,
          ),
        );
      }
    }

    // ── Rareza en un juego: escalera por rareza (holo o mejor) ──
    for (const t of EXP_TIERS) {
      if (tierScore(t) < tierScore('rare')) continue;
      const list = all.filter((c) => c.tier === t);
      if (list.length < 3) continue;
      ladder(`gt:${g.gameId}:${t}`, TIER_STEPS, list.length, (n, id) =>
        cardMission(
          { id, games: [g.gameId], type: 'rareza', title: `${n} ${PLURAL[t]} de ${g.gameName}`, desc: `${n} cartas distintas de rareza ${TIER_LABELS[t].toLowerCase()}, de cualquier expansión de ${g.gameName}.` },
          list,
          entries,
          n,
        ),
      );
    }

    // ── Cartas distintas del juego ──
    ladder(`uq:${g.gameId}`, UNIQUE_STEPS, all.length, (n, id) => {
      const m = cardMission(
        { id, games: [g.gameId], type: 'juego', title: `${n.toLocaleString('es-ES')} cartas distintas de ${g.gameName}`, desc: `Reúne ${n.toLocaleString('es-ES')} cartas diferentes de ${g.gameName}, de las expansiones que quieras.` },
        all,
        entries,
        n,
        missionReward(n * 3),
      );
      return { ...m, missing: m.missing.slice(0, 60) };
    });

    // ── Expansiones completas del juego ──
    const complete = [...started].filter((id) => {
      const cards = g.cards.get(id);
      return !!cards && cards.length > 0 && cards.every((c) => owns(c.id));
    });
    const loadedExps = [...g.cards.keys()].filter((id) => (g.cards.get(id)?.length ?? 0) > 0);
    ladder(`ed:${g.gameId}`, EXP_DONE_STEPS, loadedExps.length, (n, id) => {
      const near = loadedExps
        .filter((e) => !complete.includes(e) && started.has(e))
        .map((e) => {
          const cards = g.cards.get(e)!;
          const have = cards.filter((c) => owns(c.id)).length;
          return { e, have, total: cards.length };
        })
        .sort((a, b) => b.have / b.total - a.have / a.total)
        .slice(0, 8);
      return {
        id,
        games: [g.gameId],
        type: 'juego',
        title: n === 1 ? `Completa una expansión de ${g.gameName}` : `Completa ${n} expansiones de ${g.gameName}`,
        desc: `Expansiones de ${g.gameName} con todas sus cartas. Llevas ${complete.length}.`,
        have: Math.min(n, complete.length),
        total: n,
        reward: missionReward(n * 600),
        missing:
          complete.length >= n
            ? []
            : near.map((x) => ({
                key: x.e,
                name: expById.get(x.e)?.name ?? x.e,
                info: `Llevas ${x.have} de ${x.total}`,
                go: { label: 'Ir a la expansión', route: ['/', g.gameId, x.e] },
              })),
        owned: [],
        shortcut: near[0] ? { label: `Seguir con ${expById.get(near[0].e)?.name ?? ''}`, sub: `La que tienes más cerca`, route: ['/', g.gameId, near[0].e] } : undefined,
      };
    });

    // ── Holo inverso / foil ──
    let reverse = 0;
    for (const e of entries.values()) if (e.gameId === g.gameId && (e.reverseCount ?? 0) > 0) reverse++;
    if (reverse > 0) {
      ladder(`rv:${g.gameId}`, REVERSE_STEPS, Number.MAX_SAFE_INTEGER, (n, id) => ({
        id,
        games: [g.gameId],
        type: 'rareza',
        title: `${n} cartas en holo inverso de ${g.gameName}`,
        desc: `Cartas distintas de ${g.gameName} que tengas en su versión holo inversa (o foil).`,
        have: Math.min(n, reverse),
        total: n,
        reward: missionReward(n * 10),
        missing: reverse >= n ? [] : [{ key: 'rv', name: `${n - reverse} más en holo inverso`, info: 'Salen en los huecos de holo inverso de los sobres', go: { label: 'Ir al juego', route: ['/', g.gameId] } }],
        owned: [],
        shortcut: { label: `Abrir sobres de ${g.gameName}`, route: ['/', g.gameId] },
      }));
    }

    // ── Personajes ── (nombres normalizados una vez: son decenas de personajes por miles de cartas)
    const normNames = all.map((c) => norm(c.name));
    for (const name of new Set(CHARACTERS[g.gameId] ?? [])) {
      const re = wordMatcher(name);
      const list = all.filter((_, i) => re.test(normNames[i]));
      if (list.length < 3 || !list.some((c) => owns(c.cardId))) continue;
      ladder(`ch:${g.gameId}:${norm(name)}`, CHAR_STEPS, list.length, (n, id) =>
        cardMission(
          { id, games: [g.gameId], type: 'personaje', title: `${name} en ${n} cartas distintas`, desc: `${n} cartas diferentes de ${name}, de cualquier expansión de ${g.gameName}.` },
          list,
          entries,
          n,
        ),
      );
    }
    for (const name of CROSS_CHARACTERS) {
      const re = wordMatcher(name);
      const list = all.filter((_, i) => re.test(normNames[i]));
      if (list.length === 0) continue;
      const byGame = crossPools.get(name) ?? new Map<GameId, MissionCard[]>();
      byGame.set(g.gameId, list);
      crossPools.set(name, byGame);
    }

    // ── Ilustradores ──
    if (ARTIST_GAMES.has(g.gameId)) {
      const byArtist = new Map<string, MissionCard[]>();
      for (const [expId, cards] of g.cards) {
        const exp = expById.get(expId);
        if (!exp) continue;
        for (const c of cards) {
          if (!c.artist) continue;
          const a = c.artist.trim();
          byArtist.set(a, [...(byArtist.get(a) ?? []), cardRef(c, g, exp.name)]);
        }
      }
      const top = [...byArtist]
        .filter(([, list]) => list.length >= 5)
        .map(([a, list]) => ({ a, list, mine: list.filter((c) => owns(c.cardId)).length }))
        .filter((x) => x.mine > 0)
        .sort((x, y) => y.mine - x.mine)
        .slice(0, 12);
      for (const { a, list } of top) {
        ladder(`ar:${g.gameId}:${norm(a)}`, ARTIST_STEPS, list.length, (n, id) =>
          cardMission(
            { id, games: [g.gameId], type: 'personaje', title: `${n} cartas de ${a}`, desc: `${n} cartas distintas ilustradas por ${a} en ${g.gameName}.` },
            list,
            entries,
            n,
          ),
        );
      }
    }

    // ── Hits del juego: ultra rara o mejor ──
    const gameHits = all.filter((c) => tierScore(c.tier) >= tierScore('ultra'));
    if (gameHits.length >= 5) {
      ladder(`gb:${g.gameId}`, HIT_STEPS, gameHits.length, (n, id) => {
        const m = cardMission(
          { id, games: [g.gameId], type: 'rareza', title: `${n} hits de ${g.gameName}`, desc: `${n} cartas distintas ultra raras o mejores de ${g.gameName}.` },
          gameHits,
          entries,
          n,
        );
        return { ...m, missing: m.missing.slice(0, 60) };
      });
    }

    // ── Expansiones empezadas ──
    ladder(`es:${g.gameId}`, EXP_START_STEPS, g.expansions.length, (n, id) => {
      const next = g.expansions
        .filter((e) => !started.has(e.id))
        .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
        .slice(0, 8);
      return {
        id,
        games: [g.gameId],
        type: 'juego',
        title: `Cartas de ${n} expansiones de ${g.gameName}`,
        desc: `Ten al menos una carta en ${n} expansiones distintas de ${g.gameName}. Llevas ${started.size}.`,
        have: Math.min(n, started.size),
        total: n,
        reward: missionReward(n * 40),
        missing: started.size >= n ? [] : next.map((e) => ({ key: e.id, name: e.name, info: 'Aún no tienes ninguna', go: { label: 'Ir a la expansión', route: ['/', g.gameId, e.id] } })),
        owned: [],
        shortcut: next[0] ? { label: `Probar ${next[0].name}`, route: ['/', g.gameId, next[0].id] } : undefined,
      };
    });

    // ── Doradas del juego ──
    let gameGold = 0;
    for (const id of input.golden.keys()) if (entries.get(id)?.gameId === g.gameId) gameGold++;
    if (gameGold > 0) {
      ladder(`gg:${g.gameId}`, GAME_GOLD_STEPS, Number.MAX_SAFE_INTEGER, (n, id) => ({
        id,
        games: [g.gameId],
        type: 'rareza',
        title: n === 1 ? `Una dorada de ${g.gameName}` : `${n} doradas de ${g.gameName}`,
        desc: `Funde ${GOLDEN_COPIES} copias de cartas de ${g.gameName}. Llevas ${gameGold}.`,
        have: Math.min(n, gameGold),
        total: n,
        reward: missionReward(n * 300),
        missing: gameGold >= n ? [] : [{ key: 'gg', name: `${n - gameGold} doradas más`, info: `De cartas de ${g.gameName}`, go: { label: 'Ir a Doradas', route: ['/doradas'] } }],
        owned: [],
        shortcut: { label: 'Ver qué puedo fundir', route: ['/doradas'] },
      }));
    }

    // ── Personajes sacados de los nombres (además de la lista a mano) ──
    const curated = new Set((CHARACTERS[g.gameId] ?? []).map(norm));
    const groups = new Map<string, { name: string; list: MissionCard[]; mine: number }>();
    for (const c of all) {
      const name = baseName(c.name);
      const key = norm(name);
      if (key.length < 3 || curated.has(key)) continue;
      const grp = groups.get(key) ?? { name, list: [], mine: 0 };
      grp.list.push(c);
      if (owns(c.cardId)) grp.mine++;
      groups.set(key, grp);
    }
    const autos = [...groups]
      .filter(([, x]) => x.list.length >= 4 && x.mine > 0)
      .sort(([, a], [, b]) => b.mine - a.mine || b.list.length - a.list.length)
      .slice(0, AUTO_CHARS);
    for (const [key, { name, list }] of autos) {
      ladder(`ac:${g.gameId}:${key}`, CHAR_STEPS, list.length, (n, id) =>
        cardMission(
          { id, games: [g.gameId], type: 'personaje', title: `${name} en ${n} cartas distintas`, desc: `${n} cartas diferentes de ${name}, de cualquier expansión de ${g.gameName}.` },
          list,
          entries,
          n,
        ),
      );
    }

    // ── Porcentaje del juego entero (con el total de cartas de todas sus expansiones) ──
    const gameTotal = g.expansions.reduce((s, e) => s + (e.totalCards || 0), 0);
    let gameHave = 0;
    for (const e of entries.values()) if (e.gameId === g.gameId && e.count > 0) gameHave++;
    if (gameTotal >= 100) {
      ladder(`pg:${g.gameId}`, GAME_PCT_STEPS, 100, (pct, id) => {
        const n = Math.ceil((gameTotal * pct) / 100);
        return {
          id,
          games: [g.gameId],
          type: 'juego',
          title: pct === 100 ? `Todo ${g.gameName}` : `El ${pct} % de ${g.gameName}`,
          desc: `${n.toLocaleString('es-ES')} de las ${gameTotal.toLocaleString('es-ES')} cartas de ${g.gameName}.`,
          have: Math.min(n, gameHave),
          total: n,
          reward: missionReward(n * 1.5),
          missing: [],
          owned: [],
          shortcut: { label: `Abrir sobres de ${g.gameName}`, route: ['/', g.gameId] },
        };
      });
    }

    // ── Eras: la mitad y entera ──
    const eraKey = (e: Expansion) => e.era || e.series;
    const eraTotals = new Map<string, { total: number; ids: Set<string>; last: Expansion }>();
    for (const e of g.expansions) {
      const k = eraKey(e);
      if (!k || !e.totalCards) continue;
      const x = eraTotals.get(k) ?? { total: 0, ids: new Set<string>(), last: e };
      x.total += e.totalCards;
      x.ids.add(e.id);
      if ((e.releaseDate ?? '') > (x.last.releaseDate ?? '')) x.last = e;
      eraTotals.set(k, x);
    }
    if (eraTotals.size >= 2) {
      const haveByExp = new Map<string, number>();
      for (const e of entries.values()) if (e.gameId === g.gameId && e.count > 0) for (const x of expansionsOf(e)) haveByExp.set(x, (haveByExp.get(x) ?? 0) + 1);
      for (const [era, x] of eraTotals) {
        if (x.ids.size < 2 || x.total < 60) continue;
        let h = 0;
        for (const id of x.ids) h += haveByExp.get(id) ?? 0;
        if (h === 0) continue;
        const label = seriesLabel(era) || era;
        for (const [key, frac, word] of [['eh', 0.5, 'La mitad de la era'], ['ef', 1, 'Toda la era']] as const) {
          if (key === 'ef' && h * 2 < x.total) continue;
          const n = Math.ceil(x.total * frac);
          out.push({
            id: `${key}:${g.gameId}:${norm(era)}`,
            games: [g.gameId],
            type: 'cruzada',
            title: `${word} ${label}`,
            desc: `${n.toLocaleString('es-ES')} de las ${x.total.toLocaleString('es-ES')} cartas de las ${x.ids.size} expansiones de ${label} (${g.gameName}).`,
            have: Math.min(n, h),
            total: n,
            reward: missionReward(n * (frac === 1 ? 4 : 2)),
            missing: [],
            owned: [],
            shortcut: { label: `Ir a ${x.last.name}`, route: ['/', g.gameId, x.last.id] },
          });
        }
      }
    }

    // ── Una de cada era / una de cada año ──
    const eraOf = (e: Expansion) => e.era || e.series;
    const eras = new Map<string, Expansion[]>();
    for (const e of g.expansions) if (eraOf(e)) eras.set(eraOf(e)!, [...(eras.get(eraOf(e)!) ?? []), e]);
    if (eras.size >= 3) {
      const mine = [...eras].filter(([, exps]) => exps.some((e) => started.has(e.id)));
      out.push({
        id: `era:${g.gameId}:${eras.size}`,
        games: [g.gameId],
        type: 'cruzada',
        title: `Una carta de cada era de ${g.gameName}`,
        desc: `Al menos una carta de cada una de las ${eras.size} eras de ${g.gameName}.`,
        have: mine.length,
        total: eras.size,
        reward: missionReward(eras.size * 120),
        missing: [...eras]
          .filter(([, exps]) => !exps.some((e) => started.has(e.id)))
          .map(([era, exps]) => {
            const last = [...exps].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))[0];
            return { key: era, name: seriesLabel(last.series) || era, info: `${exps.length} expansiones · la última, ${last.name}`, go: { label: `Ir a ${last.name}`, route: ['/', g.gameId, last.id] } };
          }),
        owned: [],
      });
    }
    const years = new Map<string, Expansion[]>();
    for (const e of g.expansions) {
      const y = e.releaseDate?.slice(0, 4);
      if (y && /^\d{4}$/.test(y)) years.set(y, [...(years.get(y) ?? []), e]);
    }
    if (years.size >= 4) {
      const ys = [...years.keys()].sort();
      const mine = ys.filter((y) => years.get(y)!.some((e) => started.has(e.id)));
      out.push({
        id: `yr:${g.gameId}:${ys.length}`,
        games: [g.gameId],
        type: 'cruzada',
        title: `Una carta de cada año de ${g.gameName}`,
        desc: `Una carta de una expansión de cada año, de ${ys[0]} a ${ys[ys.length - 1]}.`,
        have: mine.length,
        total: ys.length,
        reward: missionReward(ys.length * 80),
        missing: ys
          .filter((y) => !mine.includes(y))
          .map((y) => {
            const exps = years.get(y)!;
            return { key: y, name: y, info: exps.slice(0, 3).map((e) => e.name).join(' · '), go: { label: `Ir a ${exps[0].name}`, route: ['/', g.gameId, exps[0].id] } };
          }),
        owned: [],
      });
    }
  }

  // ── Personaje en varios juegos ──
  for (const [name, byGame] of crossPools) {
    if (byGame.size < 2) continue;
    const games = [...byGame.keys()];
    const gamesHave = games.filter((gid) => byGame.get(gid)!.some((c) => owns(c.cardId)));
    if (gamesHave.length === 0) continue;
    const gameName = (gid: GameId) => input.games.find((g) => g.gameId === gid)?.gameName ?? gid;
    const id = `cx:${norm(name)}:${games.length}`;
    out.push({
      id,
      games,
      type: 'personaje',
      title: `${name} en ${games.length} juegos`,
      desc: `Una carta de ${name} en cada juego donde sale: ${games.map(gameName).join(', ')}.`,
      have: gamesHave.length,
      total: games.length,
      reward: missionReward(games.length * 250),
      missing: games
        .filter((gid) => !gamesHave.includes(gid))
        .map((gid) => {
          const cheapest = [...byGame.get(gid)!].sort((a, b) => CRAFT_COST[a.tier] - CRAFT_COST[b.tier])[0];
          return { ...cardStep(cheapest), key: gid, name: `${name} en ${gameName(gid)}`, info: `Cualquier carta suya de ${gameName(gid)} · la más fácil, ${cheapest.expansionName}` };
        }),
      owned: games.flatMap((gid) => byGame.get(gid)!.filter((c) => owns(c.cardId)).slice(0, 4)),
    });
  }

  // ── Toda la colección ──
  const played = new Set<string>();
  for (const e of entries.values()) if (e.count > 0) played.add(e.gameId);
  const playable = GAMES.filter((g) => g.enabled).length;
  let copies = 0;
  let distinct = 0;
  let dupes = 0;
  for (const e of entries.values()) {
    if (e.count <= 0) continue;
    copies += e.count;
    distinct++;
    if (e.count >= 5) dupes++;
  }
  const counter = (prefix: string, steps: readonly number[], have: number, title: (n: string) => string, desc: string, per: number, type: MissionType = 'juego') =>
    ladder(prefix, steps, Number.MAX_SAFE_INTEGER, (n, id) => ({
      id,
      games: ['*'],
      type,
      title: title(n.toLocaleString('es-ES')),
      desc,
      have: Math.min(n, have),
      total: n,
      reward: missionReward(n * per),
      missing: [],
      owned: [],
      shortcut: { label: 'Abrir sobres', route: ['/'] },
    }));
  counter('gu', ALL_UNIQUE_STEPS, distinct, (n) => `${n} cartas distintas en total`, 'Cartas diferentes de todos los juegos juntos.', 2);
  counter('cp', COPIES_STEPS, copies, (n) => `${n} cartas en la colección`, 'Contando todas las copias, de todos los juegos.', 0.6);
  counter('rep', DUPES_STEPS, dupes, (n) => `${n} cartas con 5 copias o más`, 'Cartas de las que tengas al menos 5 copias: perfectas para fundir doradas.', 15);
  let dupes10 = 0;
  let maxCopies = 0;
  for (const e of entries.values()) {
    if (e.count >= 10) dupes10++;
    maxCopies = Math.max(maxCopies, e.count);
  }
  counter('r10', DUPES10_STEPS, dupes10, (n) => `${n} cartas con 10 copias o más`, 'Cartas de las que tengas al menos 10 copias.', 25, 'rareza');
  counter('mc', MAX_COPIES_STEPS, maxCopies, (n) => `${n} copias de una misma carta`, `Tu carta más repetida tiene ${maxCopies.toLocaleString('es-ES')} copias.`, 12, 'rareza');
  // Hits en total y copias de un mismo hit (con el catálogo cargado).
  const hitIds = new Set<string>();
  let hitCopies = 0;
  for (const g of input.games)
    for (const cards of g.cards.values())
      for (const c of cards)
        if (tierScore(g.tierOf(c)) >= tierScore('ultra')) {
          const n = entries.get(c.id)?.count ?? 0;
          if (n > 0) hitIds.add(c.id);
          hitCopies = Math.max(hitCopies, n);
        }
  if (hitIds.size > 0) {
    counter('gh', ALL_HITS_STEPS, hitIds.size, (n) => `${n} hits en total`, 'Cartas distintas ultra raras o mejores, de todos los juegos juntos.', 8, 'rareza');
    counter('hc', HIT_COPIES_STEPS, hitCopies, (n) => `${n} copias de un mismo hit`, 'Repite una ultra rara (o mejor) hasta tener esas copias.', 300, 'rareza');
  }
  const crafted = input.crafted ?? 0;
  ladder('cr', CRAFT_STEPS, Number.MAX_SAFE_INTEGER, (n, id) => ({
    id,
    games: ['*'],
    type: 'juego',
    title: n === 1 ? 'Compra tu primera carta con polvo' : `Compra ${n} cartas con polvo`,
    desc: `Desde la ficha de una carta que te falte. Llevas ${crafted.toLocaleString('es-ES')}.`,
    have: Math.min(n, crafted),
    total: n,
    reward: missionReward(n * 40),
    missing: [],
    owned: [],
    shortcut: { label: 'Ir a la colección', route: ['/inventario'] },
  }));
  if (played.size > 0) {
    ladder('gj', GAMES_STEPS, playable, (n, id) => ({
      id,
      games: ['*'],
      type: 'cruzada',
      title: `Cartas de ${n} juegos`,
      desc: `Ten al menos una carta en ${n} juegos distintos. Llevas ${played.size}.`,
      have: Math.min(n, played.size),
      total: n,
      reward: missionReward(n * 150),
      missing: [],
      owned: [],
      shortcut: { label: 'Ver los juegos', route: ['/'] },
    }));
  }

  // ── Expansiones de todos los juegos (a la mitad y completas) y juegos con 100+ cartas ──
  const byExp = new Map<string, number>();
  const byGame = new Map<string, number>();
  for (const e of entries.values()) {
    if (e.count <= 0) continue;
    for (const x of expansionsOf(e)) byExp.set(`${e.gameId}/${x}`, (byExp.get(`${e.gameId}/${x}`) ?? 0) + 1);
    byGame.set(e.gameId, (byGame.get(e.gameId) ?? 0) + 1);
  }
  let halfExps = 0;
  let fullExps = 0;
  for (const g of input.games)
    for (const ex of g.expansions) {
      const n = byExp.get(`${g.gameId}/${ex.id}`) ?? 0;
      if (!ex.totalCards || n === 0) continue;
      if (n * 2 >= ex.totalCards) halfExps++;
      if (n >= ex.totalCards) fullExps++;
    }
  const big = [...byGame.values()].filter((n) => n >= 100).length;
  counter('hx', [1, 3, 5, 10, 25, 50, 100, 200], halfExps, (n) => `${n} ${n === '1' ? 'expansión' : 'expansiones'} a la mitad`, 'Expansiones de cualquier juego de las que tengas al menos la mitad.', 60);
  counter('et', [1, 3, 5, 10, 25, 50, 100], fullExps, (n) => `${n} ${n === '1' ? 'expansión completa' : 'expansiones completas'}`, 'Expansiones de cualquier juego con todas sus cartas.', 300);
  counter('g100', [1, 2, 3, 5, 8, 12, 16], big, (n) => `100 cartas en ${n} ${n === '1' ? 'juego' : 'juegos'}`, 'Juegos de los que tengas al menos 100 cartas distintas.', 150, 'cruzada');

  // ── Doradas ──
  const goldenN = input.golden.size;
  ladder('gold', GOLD_STEPS, Number.MAX_SAFE_INTEGER, (n, id) => {
    const candidates = [...entries.values()]
      .filter((e) => e.count >= 2 && !input.golden.has(e.cardId))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    return {
      id,
      games: ['*'],
      type: 'rareza',
      title: n === 1 ? 'Tu primera dorada' : `Funde ${n} doradas`,
      desc: `Funde ${GOLDEN_COPIES} copias de una carta para convertirla en dorada. Llevas ${goldenN}.`,
      have: Math.min(n, goldenN),
      total: n,
      reward: missionReward(n * 250),
      missing:
        goldenN >= n
          ? []
          : candidates.map((e) => ({
              key: e.cardId,
              name: `Tienes ${e.count} de ${GOLDEN_COPIES} copias`,
              info: e.count >= GOLDEN_COPIES ? 'Ya la puedes fundir' : `Te faltan ${GOLDEN_COPIES - e.count} copias`,
              go: { label: 'Ir a Doradas', route: ['/doradas'] },
            })),
      owned: [],
      shortcut: { label: 'Ver qué puedo fundir', route: ['/doradas'] },
    };
  });

  // ── Tasación ──
  const revealed = input.gradings.filter((x) => x.revealedAt && x.grade);
  const eight = revealed.filter((x) => (x.grade ?? 0) >= 8).length;
  const tens = revealed.filter((x) => x.grade === 10).length;
  const gradedSteps = (prefix: string, steps: readonly number[], have: number, title: (n: number) => string, desc: string, per: number) =>
    ladder(prefix, steps, Number.MAX_SAFE_INTEGER, (n, id) => ({
      id,
      games: ['*'],
      type: 'rareza',
      title: title(n),
      desc,
      have: Math.min(n, have),
      total: n,
      reward: missionReward(n * per),
      missing: have >= n ? [] : [{ key: 'tasar', name: 'Tasa una repetida', info: 'Desde la ficha de cualquier carta de la que tengas 2 o más', go: { label: 'Ir al inventario', route: ['/inventario'] } }],
      owned: [],
      shortcut: { label: 'Mis tasaciones', route: ['/inventario'], query: { ver: 'tasadas' } },
    }));
  gradedSteps('g8', GRADED_STEPS, eight, (n) => (n === 1 ? 'Una funda con nota 8 o más' : `Tasa ${n} cartas con nota 8 o más`), 'Las notas de Bóveda · Tasación del 8 al 10.', 200);
  gradedSteps('g10', TEN_STEPS, tens, (n) => (n === 1 ? 'Tu primer 10' : `${n} fundas de 10`), 'La nota perfecta de Bóveda · Tasación.', 900);

  for (const m of out) if (!m.bonus && m.reward > 0) m.bonus = missionBonus(m.id);

  // Sin ids repetidos (un personaje repetido en la lista, etc.).
  const seen = new Set<string>();
  return out.filter((m) => !seen.has(m.id) && !!seen.add(m.id));
}

// ───────────── Estado y orden ─────────────

export type MissionState = 'curso' | 'reclamar' | 'hecha';

export function missionState(m: Pick<Mission, 'id' | 'have' | 'total' | 'claimElsewhere'>, claimed: ReadonlySet<string>): MissionState {
  if (claimed.has(m.id)) return 'hecha';
  if (m.have < m.total) return 'curso';
  return m.claimElsewhere ? 'hecha' : 'reclamar';
}

/** En curso: lo más cerca primero (proporción) y, a igualdad, lo que menos falta. */
export function byCloseness(a: Pick<Mission, 'have' | 'total'>, b: Pick<Mission, 'have' | 'total'>): number {
  return b.have / b.total - a.have / a.total || a.total - a.have - (b.total - b.have);
}
