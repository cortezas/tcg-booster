import { GameId } from '../models';
import { wweCardArt } from './adapters/wwe/wwe-card-art';
import { AUTO_GAMES } from './adapters/auto/auto-games.generated';

/** Carta de escaparate (portada de un juego). Datos mínimos para no cargar expansiones enteras. */
export interface ShowcaseCard {
  id: string;
  name: string;
  rarity: string;
  imageSmall: string;
  imageLarge: string;
}

/**
 * Cartas espectaculares por juego para la portada cuando el usuario aún no tiene cartas.
 * Tríos en orden [izquierda, centro, derecha]: la del centro es la protagonista.
 * Un juego sin entrada aquí (p. ej. aún sin datos) muestra el candado de "Próximamente".
 */
export const SHOWCASE: Partial<Record<GameId, readonly (readonly ShowcaseCard[])[]>> = {
  pokemon: [
    [
      tcgdex('base1-4', 'Charizard', 'Rare Holo', 'base/base1/4'),
      tcgdex('sv03.5-199', 'Charizard ex', 'Special Illustration Rare', 'sv/sv03.5/199'),
      tcgdex('sv03.5-205', 'Mew ex', 'Hyper Rare', 'sv/sv03.5/205'),
    ],
    [
      tcgdex('neo1-9', 'Lugia', 'Rare Holo', 'neo/neo1/9'),
      tcgdex('sv08.5-161', 'Umbreon ex', 'Special Illustration Rare', 'sv/sv08.5/161'),
      tcgdex('me01-187', 'Mega Gardevoir ex', 'Mega Hyper Rare', 'me/me01/187'),
    ],
    [
      tcgdex('base1-15', 'Venusaur', 'Rare Holo', 'base/base1/15'),
      tcgdex('swsh7-215', 'Umbreon VMAX', 'Rare Secret', 'swsh/swsh7/215'),
      tcgdex('me01-188', 'Mega Lucario ex', 'Mega Hyper Rare', 'me/me01/188'),
    ],
  ],
  'one-piece': [
    [
      optcg('OP01-120_p1', 'Shanks (Parallel)', 'Secret Alternate Art'),
      optcg('OP01-120_p2', 'Shanks (Manga)', 'Manga Rare'),
      optcg('OP05-060_p4', 'Monkey.D.Luffy (SPR)', 'Super Parallel'),
    ],
    [
      optcg('OP05-069_p2', 'Trafalgar Law (Manga)', 'Manga Rare'),
      optcg('OP11-058_p1', 'Monkey.D.Luffy (TR)', 'Treasure Rare'),
      optcg('OP06-022_p2', 'Yamato (SPR)', 'Super Parallel'),
    ],
    [
      optcg('OP03-001_p1', 'Portgas.D.Ace (Alternate Art)', 'Leader Alternate Art'),
      optcg('OP08-052_p2', 'Portgas.D.Ace (TR)', 'Treasure Rare'),
      optcg('OP07-051_p2', 'Boa Hancock (Manga)', 'Manga Rare'),
    ],
  ],
  // Magic: variantes míticas (Scryfall).
  magic: [
    [
      magic("mtg-fin-321", "Vivi Ornitier", "Mythic Variant", "https://cards.scryfall.io/normal/front/a/d/ada6aeb6-8c9f-4498-9326-b4da0fcb19a3.jpg?1783906533"),
      magic("mtg-fin-317", "Sephiroth, Fabled SOLDIER // Sephiroth, One-Winged Angel", "Mythic Variant", "https://cards.scryfall.io/normal/front/8/3/83c82209-47d5-4c4c-b8ec-96ab907e15d3.jpg?1783906538"),
      magic("mtg-fin-323", "Terra, Magical Adept // Esper Terra", "Mythic Variant", "https://cards.scryfall.io/normal/front/0/c/0cf789e7-045c-4ad1-abc3-23eabda54f02.jpg?1783906538"),
    ],
    [
      magic("mtg-blb-284", "Season of Loss", "Mythic Variant", "https://cards.scryfall.io/normal/front/2/a/2a428d58-b376-489e-8224-17a41ef6e81b.jpg?1783910775"),
      magic("mtg-blb-287", "Beza, the Bounding Spring", "Mythic Variant", "https://cards.scryfall.io/normal/front/0/f/0fc98b72-d268-4ce5-93b4-57c812a24eff.jpg?1783910772"),
      magic("mtg-blb-288", "Eluge, the Shoreless Sea", "Mythic Variant", "https://cards.scryfall.io/normal/front/d/f/df9da428-3af7-4027-b3f0-9138d953c37b.jpg?1783910772"),
    ],
    [
      magic("mtg-dsk-317", "The Rollercrusher Ride", "Mythic Variant", "https://cards.scryfall.io/normal/front/4/d/4d14e9ee-f82f-4062-b972-9486377dacdb.jpg?1783909411"),
      magic("mtg-dsk-328", "Kaito, Bane of Nightmares", "Mythic Variant", "https://cards.scryfall.io/normal/front/7/9/79d24cf8-107e-4b5b-a4f5-a7498647abef.jpg?1787975292"),
      magic("mtg-dsk-311", "Meathook Massacre II", "Mythic Variant", "https://cards.scryfall.io/normal/front/b/3/b3686075-cef4-48b7-ac50-3e27282a3f70.jpg?1783909413"),
    ],
  ],
  // Dragon Ball Fusion World: artes alternativos (TCGCSV / TCGplayer).
  "dragon-ball-fw": [
    [
      dbfw("dbfw-539434", "Son Goku", "SCR Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/539434_400w.jpg"),
      dbfw("dbfw-539435", "Son Goku", "Super Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/539435_400w.jpg"),
      dbfw("dbfw-547790", "Vegito", "SCR Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/547790_400w.jpg"),
    ],
    [
      dbfw("dbfw-677550", "Son Goku", "Super Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/677550_400w.jpg"),
      dbfw("dbfw-713348", "Son Goku", "Super Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/713348_400w.jpg"),
      dbfw("dbfw-695869", "Vegito", "Super Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/695869_400w.jpg"),
    ],
  ],
  // Yu-Gi-Oh!: Starlight y secretas del 25.º aniversario (TCGCSV / TCGplayer).
  yugioh: [
    [
      ygo("ygo-722657", "Gorgonic Umbral Horror", "Starlight Rare", "https://tcgplayer-cdn.tcgplayer.com/product/722657_400w.jpg"),
      ygo("ygo-719835", "Swiftwind Panther Warrior", "Starlight Rare", "https://tcgplayer-cdn.tcgplayer.com/product/719835_400w.jpg"),
      ygo("ygo-703787", "Black Chaos", "Starlight Rare", "https://tcgplayer-cdn.tcgplayer.com/product/703787_400w.jpg"),
    ],
    [
      ygo("ygo-559173", "Sengenjin Wakes from a Millennium", "Quarter Century Secret Rare", "https://tcgplayer-cdn.tcgplayer.com/product/559173_400w.jpg"),
      ygo("ygo-610804", "Paladins of Bonds and Unity", "Quarter Century Secret Rare", "https://tcgplayer-cdn.tcgplayer.com/product/610804_400w.jpg"),
      ygo("ygo-584239", "Ultimate Dragon of Pride and Soul", "Quarter Century Secret Rare", "https://tcgplayer-cdn.tcgplayer.com/product/584239_400w.jpg"),
    ],
  ],
  // Riftbound: sobrenumeradas y firmadas (TCGCSV / TCGplayer).
  riftbound: [
    [
      rift("rb-653095", "Volibear, Relentless Storm", "Overnumbered", "https://tcgplayer-cdn.tcgplayer.com/product/653095_400w.jpg"),
      rift("rb-653094", "Kai'Sa, Daughter of the Void", "Signature", "https://tcgplayer-cdn.tcgplayer.com/product/653094_400w.jpg"),
      rift("rb-653097", "Jinx, Loose Cannon", "Overnumbered", "https://tcgplayer-cdn.tcgplayer.com/product/653097_400w.jpg"),
    ],
    [
      rift("rb-666789", "Seal of Rage", "Overnumbered", "https://tcgplayer-cdn.tcgplayer.com/product/666789_400w.jpg"),
      rift("rb-685524", "Jhin, Virtuoso", "Signature", "https://tcgplayer-cdn.tcgplayer.com/product/685524_400w.jpg"),
      rift("rb-722856", "Ekko, Boy Who Shattered Time", "Overnumbered", "https://tcgplayer-cdn.tcgplayer.com/product/722856_400w.jpg"),
    ],
  ],
  'star-wars-unlimited': [
    [
      tcgp("swu-540431", "Superlaser Blast", "Legendary Hyperspace", "https://tcgplayer-cdn.tcgplayer.com/product/540431_400w.jpg"),
      tcgp("swu-540428", "Avenger - Hunting Star Destroyer", "Legendary Hyperspace", "https://tcgplayer-cdn.tcgplayer.com/product/540428_400w.jpg"),
      tcgp("swu-556547", "Supreme Leader Snoke - Shadow Ruler", "Legendary Hyperspace", "https://tcgplayer-cdn.tcgplayer.com/product/556547_400w.jpg"),
    ],
    [
      tcgp("swu-622158", "Banshee - Crippling Command", "Prestige", "https://tcgplayer-cdn.tcgplayer.com/product/622158_400w.jpg"),
      tcgp("swu-640748", "Second Sister - Seeking the Holocron", "Prestige", "https://tcgplayer-cdn.tcgplayer.com/product/640748_400w.jpg"),
      tcgp("swu-661709", "Mina Bonteri - Stop This War", "Prestige", "https://tcgplayer-cdn.tcgplayer.com/product/661709_400w.jpg"),
    ],
  ],
  'lorcana': [
    [
      tcgp("lor-510148", "Hades - King of Olympus", "Enchanted", "https://tcgplayer-cdn.tcgplayer.com/product/510148_400w.jpg"),
      tcgp("lor-651106", "Minnie Mouse - Sweetheart Princess", "Iconic", "https://tcgplayer-cdn.tcgplayer.com/product/651106_400w.jpg"),
      tcgp("lor-550544", "Cinderella - Melody Weaver", "Enchanted", "https://tcgplayer-cdn.tcgplayer.com/product/550544_400w.jpg"),
    ],
    [
      tcgp("lor-660359", "Goofy - Ghost Hunter", "Epic", "https://tcgplayer-cdn.tcgplayer.com/product/660359_400w.jpg"),
      tcgp("lor-673298", "Pocahontas - Peacekeeper", "Iconic", "https://tcgplayer-cdn.tcgplayer.com/product/673298_400w.jpg"),
      tcgp("lor-692217", "Jessie - Lively Cowgirl", "Enchanted", "https://tcgplayer-cdn.tcgplayer.com/product/692217_400w.jpg"),
    ],
  ],
  'gundam': [
    [
      tcgp("gcg-645356", "Gundam (LR+)", "LR+", "https://tcgplayer-cdn.tcgplayer.com/product/645356_400w.jpg"),
      tcgp("gcg-645375", "Gundam (LR++)", "LR++", "https://tcgplayer-cdn.tcgplayer.com/product/645375_400w.jpg"),
      tcgp("gcg-659247", "Psycho Gundam (LR+)", "LR+", "https://tcgplayer-cdn.tcgplayer.com/product/659247_400w.jpg"),
    ],
    [
      tcgp("gcg-675699", "Gundam NT-1 (LR+)", "LR+", "https://tcgplayer-cdn.tcgplayer.com/product/675699_400w.jpg"),
      tcgp("gcg-707600", "Strike Freedom Gundam (LR++)", "LR++", "https://tcgplayer-cdn.tcgplayer.com/product/707600_400w.jpg"),
      tcgp("gcg-691977", "Unicorn Gundam (Destroy Mode) (SP) (LR+)", "LR+", "https://tcgplayer-cdn.tcgplayer.com/product/691977_400w.jpg"),
    ],
  ],
  // Fútbol: los jugadores más conocidos (fotos libres de Commons).
  football: [
    [
      tcgp("fb-Q21621995", "Kylian Mbappé", "Icono", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Kylian_Mbappe_France_v_Senegal_16_June_2026-391_%28cropped%29.jpg/500px-Kylian_Mbappe_France_v_Senegal_16_June_2026-391_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("fb-Q113704154", "Lamine Yamal", "Icono", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Lamine_Yamal_Argentina_v_Spain_19_July_2026-214_%28new_cropped%29.jpg/500px-Lamine_Yamal_Argentina_v_Spain_19_July_2026-214_%28new_cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("fb-Q28973866", "Vinícius Júnior", "Icono", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Vin%C3%ADcius_J%C3%BAnior_Brazil_V_Morocco_13_June_2026-207_%28cropped%29.jpg/500px-Vin%C3%ADcius_J%C3%BAnior_Brazil_V_Morocco_13_June_2026-207_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
    ],
    [
      tcgp("fb-Q59381180", "Julián Alvarez", "Estrella", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Julian_Alvarez_Argentina_v_Spain_19_July_2026-052_%28cropped%29.jpg/500px-Julian_Alvarez_Argentina_v_Spain_19_July_2026-052_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("fb-Q73360", "Thibaut Courtois", "Icono", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Thibaut_Courtois_Belgium_v_USA_6_July_2026-076_%28cropped%29.jpg/500px-Thibaut_Courtois_Belgium_v_USA_6_July_2026-076_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("fb-Q66606355", "Pedri González", "Estrella", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Pedri_France_v_Spain_7.24.26-245.jpg/500px-Pedri_France_v_Spain_7.24.26-245.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
    ],
  ],
  // NBA: las estrellas de la temporada actual (fotos libres de Commons).
  nba: [
    [
      tcgp("nba-Q17281073", "Nikola Jokić", "Icono", "https://upload.wikimedia.org/wikipedia/commons/7/7e/Nikola_Jokic_free_throw_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled"),
      tcgp("nba-Q19844712", "Luka Dončić", "Icono", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Luka_Doncic_%2851914951721%29_%28cropped1%29.jpg/500px-Luka_Doncic_%2851914951721%29_%28cropped1%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("nba-Q72941595", "Victor Wembanyama", "Estrella", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Victor_Wembanyama_San_Antonio_Spurs_2024.jpg/500px-Victor_Wembanyama_San_Antonio_Spurs_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
    ],
    [
      tcgp("nba-Q15920046", "Joel Embiid", "Crack", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Joel_Embiid_2019.jpg/500px-Joel_Embiid_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("nba-Q20031362", "Devin Booker", "Estrella", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Devin_Booker_%2830362063153%29_%28cropped%29.jpg/500px-Devin_Booker_%2830362063153%29_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
      tcgp("nba-Q348618", "Kyrie Irving", "Icono", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Kyrie_Irving_-_51831823383.jpg/500px-Kyrie_Irving_-_51831823383.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail"),
    ],
  ],
  // LoL: skins definitivas y míticas (Data Dragon de Riot).
  lol: [
    [
      tcgp("lol-81005", "Ezreal pulso de fuego", "Definitiva", "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Ezreal_5.jpg"),
      tcgp("lol-360030", "Samira luchadora de almas", "Definitiva", "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Samira_30.jpg"),
      tcgp("lol-147001", "Seraphine K/DA - ALL OUT (indie)", "Definitiva", "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Seraphine_1.jpg"),
    ],
    [
      tcgp("lol-21016", "Miss Fortune diosa de las pistolas", "Definitiva", "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/MissFortune_16.jpg"),
      tcgp("lol-99007", "Lux elementalista", "Definitiva", "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Lux_7.jpg"),
      tcgp("lol-37006", "DJ Sona", "Definitiva", "https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Sona_6.jpg"),
    ],
  ],
  // Digimon: secretas de arte alternativo (TCGCSV / TCGplayer).
  digimon: [
    [
      digi("digi-670190", "Homeros", "Secret Rare Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/670190_400w.jpg"),
      digi("digi-668676", "Jupitermon", "Secret Rare Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/668676_400w.jpg"),
      digi("digi-672576", "ExMaquinamon", "Secret Rare Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/672576_400w.jpg"),
    ],
    [
      digi("digi-710864", "Jupitermon: Wrath Mode", "Secret Rare Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/710864_400w.jpg"),
      digi("digi-716735", "Imperialdramon: Paladin Mode", "Secret Rare Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/716735_400w.jpg"),
      digi("digi-692095", "GraceNovamon", "Secret Rare Alternate Art", "https://tcgplayer-cdn.tcgplayer.com/product/692095_400w.jpg"),
    ],
  ],
  // WWE sin imágenes con permiso: diseño propio (las fotos subidas por el admin no se usan aquí).
  wwe: [
    [
      wwe('wwe-chrome-2026-218', 'Roman Leakee', 'Alternate Persona', '218', 'SmackDown'),
      wwe('wwe-chrome-2026-1', 'The Rock', 'Legend', '1', 'Legend'),
      wwe('wwe-chrome-2026-249', 'CM Punk', 'Iconic Imprints', '249', 'Raw'),
    ],
    [
      wwe('wwe-chrome-2026-203', '"Mean" Mark Callous', 'Alternate Persona', '203', 'Legend'),
      wwe('wwe-chrome-2026-7', '"Stone Cold" Steve Austin', 'Legend', '7', 'Legend'),
      wwe('wwe-chrome-2026-289', 'Charlotte Flair', 'Iconic Imprints', '289', 'SmackDown'),
    ],
  ],
  // Juegos automáticos: sus mejores cartas (generado).
  ...Object.fromEntries(AUTO_GAMES.filter((g) => g.showcase.length).map((g) => [g.id, g.showcase])),
};

function wwe(id: string, name: string, rarity: string, number: string, supertype: string): ShowcaseCard {
  const url = wweCardArt({ name, rarity, number, supertype });
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function dbfw(id: string, name: string, rarity: string, url: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: url, imageLarge: url.replace("_400w", "_in_1000x1000") };
}

function ygo(id: string, name: string, rarity: string, url: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: url, imageLarge: url.replace("_400w", "_in_1000x1000") };
}

function rift(id: string, name: string, rarity: string, url: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: url, imageLarge: url.replace("_400w", "_in_1000x1000") };
}

/** Cartas de TCGplayer (TCGCSV): la grande es la de 1000 px. */
function tcgp(id: string, name: string, rarity: string, url: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: url, imageLarge: url.replace('_400w', '_in_1000x1000') };
}

function digi(id: string, name: string, rarity: string, url: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: url, imageLarge: url.replace("_400w", "_in_1000x1000") };
}

function magic(id: string, name: string, rarity: string, url: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function optcg(id: string, name: string, rarity: string): ShowcaseCard {
  const url = `https://optcgapi.com/media/static/Card_Images/${id}.jpg`;
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function tcgdex(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const base = `https://assets.tcgdex.net/en/${path}`;
  return { id, name, rarity, imageSmall: `${base}/low.webp`, imageLarge: `${base}/high.webp` };
}
