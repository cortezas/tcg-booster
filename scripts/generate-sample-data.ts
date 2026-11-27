/**
 * Genera datos de ejemplo para Pokémon cuando no hay acceso a la API.
 * Crea src/assets/data/pokemon/sets.json y cards/<setId>.json para:
 *   - base1   Base Set (WOTC, 102 cartas)
 *   - base2   Jungle (WOTC, 64 cartas)
 *   - sv3pt5  151 (Escarlata y Púrpura, 207 cartas)
 *
 * Los nombres/números siguen las listas reales; algunas rarezas de 151 son
 * aproximadas. Ejecuta `npm run ingest:pokemon` para tener los datos reales.
 * Las imágenes apuntan a la CDN de pokemontcg.io.
 * Uso: npm run data:sample
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Card, Expansion } from '../src/app/core/models';

const OUT = join('src', 'assets', 'data', 'pokemon');
const IMG = 'https://images.pokemontcg.io';

type Row = [name: string, rarity: string, supertype?: string];

function buildCards(setId: string, rows: Row[], startAt = 1): Card[] {
  return rows.map(([name, rarity, supertype], i) => {
    const number = String(i + startAt);
    return {
      id: `${setId}-${number}`,
      expansionId: setId,
      number,
      name,
      rarity,
      imageSmall: `${IMG}/${setId}/${number}.png`,
      imageLarge: `${IMG}/${setId}/${number}_hires.png`,
      supertype: supertype ?? 'Pokémon',
    };
  });
}

const list = (names: string, rarity: string, supertype?: string): Row[] =>
  names.split(',').map((n) => [n.trim(), rarity, supertype] as Row);

// ───────────── Base Set ─────────────
const base1 = buildCards('base1', [
  ...list('Alakazam,Blastoise,Chansey,Charizard,Clefairy,Gyarados,Hitmonchan,Machamp,Magneton,Mewtwo,Nidoking,Ninetales,Poliwrath,Raichu,Venusaur,Zapdos', 'Rare Holo'),
  ...list('Beedrill,Dragonair,Dugtrio,Electabuzz,Electrode,Pidgeotto', 'Rare'),
  ...list("Arcanine,Charmeleon,Dewgong,Dratini,Farfetch'd,Growlithe,Haunter,Ivysaur,Jynx,Kadabra,Kakuna,Machoke,Magikarp,Magmar,Nidorino,Poliwhirl,Porygon,Raticate,Seel,Wartortle", 'Uncommon'),
  ...list('Abra,Bulbasaur,Caterpie,Charmander,Diglett,Doduo,Drowzee,Gastly,Koffing,Machop,Magnemite,Metapod,Nidoran ♂,Onix,Pidgey,Pikachu,Poliwag,Ponyta,Rattata,Sandshrew,Squirtle,Starmie,Staryu,Tangela,Voltorb,Vulpix,Weedle', 'Common'),
  ...list('Clefairy Doll,Computer Search,Devolution Spray,Impostor Professor Oak,Item Finder,Lass,Pokémon Breeder,Pokémon Trader,Scoop Up,Super Energy Removal', 'Rare', 'Trainer'),
  ...list('Defender,Energy Retrieval,Full Heal,Maintenance,PlusPower,Pokémon Center,Pokémon Flute,Pokédex,Professor Oak,Revive,Super Potion', 'Uncommon', 'Trainer'),
  ...list('Bill,Energy Removal,Gust of Wind,Potion,Switch', 'Common', 'Trainer'),
  ...list('Double Colorless Energy', 'Uncommon', 'Energy'),
  ...list('Fighting Energy,Fire Energy,Grass Energy,Lightning Energy,Psychic Energy,Water Energy', 'Common', 'Energy'),
]);

// ───────────── Jungle ─────────────
const jungleHolos = 'Clefable,Electrode,Flareon,Jolteon,Kangaskhan,Mr. Mime,Nidoqueen,Pidgeot,Pinsir,Scyther,Snorlax,Vaporeon,Venomoth,Victreebel,Vileplume,Wigglytuff';
const base2 = buildCards('base2', [
  ...list(jungleHolos, 'Rare Holo'),
  ...list(jungleHolos, 'Rare'),
  ...list('Butterfree,Dodrio,Exeggutor,Fearow,Gloom,Lickitung,Marowak,Nidorina,Parasect,Persian,Primeape,Rapidash,Rhydon,Seaking,Tauros,Weepinbell', 'Uncommon'),
  ...list('Bellsprout,Cubone,Eevee,Exeggcute,Goldeen,Jigglypuff,Mankey,Meowth,Nidoran ♀,Oddish,Paras,Pikachu,Rhyhorn,Spearow,Venonat', 'Common'),
  ...list('Poké Ball', 'Common', 'Trainer'),
]);

// ───────────── 151 (sv3pt5) ─────────────
// Pokédex 1-151. Código: B = básico (Common), 1 = fase 1 (Uncommon), 2/L = fase 2 o legendario (Rare), X = ex (Double Rare)
const DEX = `Bulbasaur:B Ivysaur:1 Venusaur ex:X Charmander:B Charmeleon:1 Charizard ex:X Squirtle:B Wartortle:1 Blastoise ex:X
Caterpie:B Metapod:1 Butterfree:2 Weedle:B Kakuna:1 Beedrill:2 Pidgey:B Pidgeotto:1 Pidgeot:2 Rattata:B Raticate:1
Spearow:B Fearow:1 Ekans:B Arbok ex:X Pikachu:B Raichu:2 Sandshrew:B Sandslash:1 Nidoran ♀:B Nidorina:1 Nidoqueen:2
Nidoran ♂:B Nidorino:1 Nidoking:2 Clefairy:B Clefable:1 Vulpix:B Ninetales ex:X Jigglypuff:B Wigglytuff ex:X Zubat:B
Golbat:1 Oddish:B Gloom:1 Vileplume:2 Paras:B Parasect:1 Venonat:B Venomoth:1 Diglett:B Dugtrio:1 Meowth:B Persian:1
Psyduck:B Golduck:1 Mankey:B Primeape:1 Growlithe:B Arcanine:2 Poliwag:B Poliwhirl:1 Poliwrath:2 Abra:B Kadabra:1
Alakazam ex:X Machop:B Machoke:1 Machamp:2 Bellsprout:B Weepinbell:1 Victreebel:2 Tentacool:B Tentacruel:1 Geodude:B
Graveler:1 Golem ex:X Ponyta:B Rapidash:1 Slowpoke:B Slowbro:1 Magnemite:B Magneton:1 Farfetch'd:B Doduo:B Dodrio:1
Seel:B Dewgong:1 Grimer:B Muk:1 Shellder:B Cloyster:1 Gastly:B Haunter:1 Gengar:2 Onix:B Drowzee:B Hypno:1 Krabby:B
Kingler:1 Voltorb:B Electrode:1 Exeggcute:B Exeggutor:1 Cubone:B Marowak:1 Hitmonlee:B Hitmonchan:B Lickitung:B
Koffing:B Weezing:1 Rhyhorn:B Rhydon:1 Chansey:B Tangela:B Kangaskhan ex:X Horsea:B Seadra:1 Goldeen:B Seaking:1
Staryu:B Starmie:1 Mr. Mime:B Scyther:B Jynx ex:X Electabuzz:B Magmar:B Pinsir:B Tauros:B Magikarp:B Gyarados:2 Lapras:2
Ditto:B Eevee:B Vaporeon:1 Jolteon:1 Flareon:1 Porygon:B Omanyte:1 Omastar:2 Kabuto:1 Kabutops:2 Aerodactyl:2
Snorlax:2 Articuno:L Zapdos ex:X Moltres:L Dratini:B Dragonair:1 Dragonite:2 Mewtwo:L Mew ex:X`;
const CODE_RARITY: Record<string, string> = { B: 'Common', '1': 'Uncommon', '2': 'Rare', L: 'Rare', X: 'Double Rare' };
const dexRows: Row[] = [...DEX.matchAll(/\s*([^:]+?):([B12LX])(?=\s|$)/g)].map(
  ([, name, code]) => [name, CODE_RARITY[code]] as Row,
);
if (dexRows.length !== 151) throw new Error(`151: esperaba 151 Pokémon y hay ${dexRows.length}`);

const sv3pt5 = buildCards('sv3pt5', [
  ...dexRows,
  ...list('Antique Dome Fossil,Antique Helix Fossil,Antique Old Amber,Big Air Balloon', 'Uncommon', 'Trainer'),
  ...list("Bill's Transfer,Cycling Road,Daisy's Help,Energy Sticker,Erika's Invitation,Giovanni's Charisma,Grabber,Leftovers,Protective Goggles,Rigid Band", 'Uncommon', 'Trainer'),
  ...list('Bulbasaur,Ivysaur,Charmander,Charmeleon,Squirtle,Wartortle,Caterpie,Pikachu,Nidoking,Psyduck,Poliwhirl,Machoke,Tangela,Mr. Mime,Omanyte,Dragonair', 'Illustration Rare'),
  ...list('Venusaur ex,Charizard ex,Blastoise ex,Arbok ex,Ninetales ex,Wigglytuff ex,Alakazam ex,Golem ex,Kangaskhan ex,Jynx ex,Zapdos ex,Mew ex', 'Ultra Rare'),
  ...list("Bill's Transfer,Daisy's Help,Erika's Invitation,Giovanni's Charisma", 'Ultra Rare', 'Trainer'),
  ...list('Venusaur ex,Charizard ex,Blastoise ex,Alakazam ex,Zapdos ex', 'Special Illustration Rare'),
  ...list("Erika's Invitation,Giovanni's Charisma", 'Special Illustration Rare', 'Trainer'),
  ...list('Mew ex', 'Hyper Rare'),
  ...list('Switch', 'Hyper Rare', 'Trainer'),
  ...list('Basic Psychic Energy', 'Hyper Rare', 'Energy'),
]);

const sets: Expansion[] = [
  {
    id: 'sv3pt5', gameId: 'pokemon', name: '151', series: 'Scarlet & Violet', era: 'SV',
    releaseDate: '2023-09-22', logoUrl: `${IMG}/sv3pt5/logo.png`, symbolUrl: `${IMG}/sv3pt5/symbol.png`,
    totalCards: sv3pt5.length, printedTotal: 165,
  },
  {
    id: 'base2', gameId: 'pokemon', name: 'Jungle', series: 'Base', era: 'WOTC',
    releaseDate: '1999-06-16', logoUrl: `${IMG}/base2/logo.png`, symbolUrl: `${IMG}/base2/symbol.png`,
    totalCards: base2.length, printedTotal: 64,
  },
  {
    id: 'base1', gameId: 'pokemon', name: 'Base', series: 'Base', era: 'WOTC',
    releaseDate: '1999-01-09', logoUrl: `${IMG}/base1/logo.png`, symbolUrl: `${IMG}/base1/symbol.png`,
    totalCards: base1.length, printedTotal: 102,
  },
];

const expected: Record<string, number> = { base1: 102, base2: 64, sv3pt5: 207 };
mkdirSync(join(OUT, 'cards'), { recursive: true });
writeFileSync(join(OUT, 'sets.json'), JSON.stringify(sets, null, 2) + '\n');
for (const [id, cards] of [['base1', base1], ['base2', base2], ['sv3pt5', sv3pt5]] as const) {
  if (cards.length !== expected[id]) throw new Error(`${id}: ${cards.length} cartas, esperaba ${expected[id]}`);
  writeFileSync(join(OUT, 'cards', `${id}.json`), JSON.stringify(cards) + '\n');
  console.log(`✔ ${id}: ${cards.length} cartas`);
}
