import { GameId } from '../models';
import { cardsightBase } from './adapters/wwe/wwe.adapter';
import { environment } from '../../../environments/environment';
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
  // WWE: fotos de CardSight AI (servidas por la Edge Function `cardsight-image`).
  wwe: [
    [
      wwe('wwe-chrome-2026-207', 'The Ringmaster', 'Alternate Persona', '5548624a-1049-45e0-8003-58a443bf6391'),
      wwe('wwe-chrome-2026-1', 'The Rock', 'Legend', '0008f427-927c-43ee-9479-74aff0595d58'),
      wwe('wwe-chrome-2026-264', 'Alexa Bliss', 'Iconic Imprints', 'c748bafd-8ad2-4280-b520-a10c92346697'),
    ],
    [
      wwe('wwe-chrome-2026-204', 'Terra Ryzing', 'Alternate Persona', 'c912aad9-dd67-48ef-9590-779368b73fc2'),
      wwe('wwe-chrome-2026-7', '"Stone Cold" Steve Austin', 'Legend', 'e6121925-f8c1-4ec0-ba85-864a49b26b8a'),
      wwe('wwe-chrome-2026-235', 'Iyo Sky', 'Iconic Imprints', 'b52f16e8-941b-4c63-883d-fe6902e3a982'),
    ],
  ],
  // Cómics: portadas míticas (Comic Vine).
  comics: [
    [
      comic('comics-x-men-1963-1', 'X-Men #1', 'Número 1', '0/5344/1355017-uxm_v1_001_01.jpg'),
      comic('comics-detective-comics-1937-27', 'Detective Comics #27', 'Debut legendario', '0/978/85428-18058-105764-1-detective-comics.JPG'),
      comic('comics-amazing-spider-man-1963-300', 'The Amazing Spider-Man #300', 'Centenario', '8/84205/4146325-asm300nm9m093.jpg'),
    ],
    [
      comic('comics-fantastic-four-1961-48', 'Fantastic Four #48', 'Debut estelar', '0/4/7641-2045-8428-1-fantastic-four.jpg'),
      comic('comics-action-comics-1938-1', 'Action Comics #1', 'Número 1', '0/2/80536-18005-105403-1-action-comics.jpg'),
      comic('comics-batman-1940-1', 'Batman #1', 'Número 1', '0/978/85946-796-105811-1-batman.jpg'),
    ],
  ],
  // Anime: portadas y personajes de AniList.
  // Counter-Strike 2: la caja en el centro (es la portada de la casilla en «Juegos») entre un AWP y un cuchillo.
  cs2: [
    [
      cs2('cs2-fever-case-5a39103af835', 'AWP | Printstream', 'Encubierto', 'i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_DVL0OK8Yap5M-SBC2ad_uJ_t-l9AX_qlk4k5GyAzo6ocC-QZgZxX8AjEbZY5xnrxtPjM7vnsgGIj9oTmXngznQeg3pfcPs'),
      cs2('cs2-fever-case', 'Fever Case', 'Caja', 'i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XsnXwtmkJjSU91dh8bj35VTqVBP4io_frncVtqv7MPE8JaHHCj_Dl-wk4-NtFirikURy4jiGwo2udHqVaAEjDZp3EflK7EeSMnMs4w'),
      cs2('cs2-fever-case-b7627ae71f87', '★ Nomad Knife | Damascus Steel', 'Excepcional', 'i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1U-uaqZ6t_H_GCMWORzO9ls_R6cCW6khUz_W6Hyt-vJXifaQFzCJNzR7RZsxLsx4K0N-_m5AbZg9kXn3r93S1NvHx1o7FV4ooHb_M'),
    ],
  ],
  anime: [
    [
      anime('anime-anime-2010-2014-16498', 'Attack on Titan', 'Leyenda', 'media/anime/cover/medium/bx16498-buvcRTBx4NSm.jpg'),
      anime('anime-studio-ghibli-199', 'Spirited Away', 'Leyenda', 'media/anime/cover/medium/bx199-sWefXJvXkDOb.jpg'),
      anime('anime-personajes-127691', 'Satoru Gojou', 'Icono', 'character/large/b127691-9zqh1xpIubn7.png'),
    ],
    [
      anime('anime-anime-90-21', 'ONE PIECE', 'Leyenda', 'media/anime/cover/medium/bx21-ELSYx3yMPcKM.jpg'),
      anime('anime-anime-2015-2019-101922', 'Demon Slayer: Kimetsu no Yaiba', 'Leyenda', 'media/anime/cover/medium/bx101922-WBsBl0ClmgYL.jpg'),
      anime('anime-personajes-40', 'Luffy Monkey', 'Icono', 'character/large/b40-MNypXsxSRb1R.png'),
    ],
  ],
  // Vinilos (prototipo): portadas de Deezer.
  vinilos: [
    [
      vinyl('vin-96126-picture', 'Thriller', 'Con dibujo', 'f01e09ceb8ad1e96707c1b4aadb5911b'),
      vinyl('vin-73227952-signed', 'El Mal Querer', 'Firmado', '10440b4fc8b5b8f3392702a2ef213ab1'),
      vinyl('vin-12114240-gold', 'The Dark Side of the Moon', 'Disco de oro', 'e635a8510c1a74bc089b3566ebbb9cb8'),
    ],
  ],
  // Videojuegos (prototipo): carátulas de Steam.
  videojuegos: [
    [
      steam('vg-1245620-fullart', 'ELDEN RING', 'Arte completo', 1245620),
      steam('vg-271590-collector', 'Grand Theft Auto V Legacy', 'Edición coleccionista', 271590),
      steam('vg-367520-deluxe', 'Hollow Knight', 'Edición Deluxe', 367520),
    ],
  ],
  // Cine (prototipo): pósters de Wikipedia.
  cine: [
    [
      poster('cine-q47703-deluxe', 'El padrino', '4K Ultra HD', '1/1c/Godfather_ver1.jpg'),
      poster('cine-q163872-collector', 'El caballero oscuro', 'Edición coleccionista', '1/1c/The_Dark_Knight_%282008_film%29.jpg'),
      poster('cine-q17738-deluxe', 'Star Wars: Episodio IV - Una nueva esperanza', '4K Ultra HD', '8/87/StarWarsMoviePoster1977.jpg'),
    ],
  ],
  // LEGO: cajas de los sets con el modelo montado (`scripts/generate-lego-showcase.py`); las bolsas sueltas quedaban feas.
  lego: [[setBox('s10176', 'Castillo del rey', 'Ultra rara'), setBox('s10179', 'Halcón Milenario', 'Mítica'), setBox('s6285', 'Barracuda de los Mares Negros', 'Ultra rara')]],
  // Juegos automáticos: sus mejores cartas (generado).
  // Colecciones del 16-12-2026 (scripts/ingest-*.ts): cartas altas al azar de sus datos.
  'hearthstone': [
    [{"id": "hs-JAIL_875", "name": "Bastón de artimañas", "rarity": "Legendaria", "imageSmall": "https://art.hearthstonejson.com/v1/render/latest/esES/256x/JAIL_875.png", "imageLarge": "https://art.hearthstonejson.com/v1/render/latest/esES/512x/JAIL_875.png"}, {"id": "hs-BE_337", "name": "Therazane la Madre Tierra", "rarity": "Legendaria", "imageSmall": "https://art.hearthstonejson.com/v1/render/latest/esES/256x/BE_337.png", "imageLarge": "https://art.hearthstonejson.com/v1/render/latest/esES/512x/BE_337.png"}, {"id": "hs-JAIL_851", "name": "Inspector Múrloc Holmes", "rarity": "Legendaria", "imageSmall": "https://art.hearthstonejson.com/v1/render/latest/esES/256x/JAIL_851.png", "imageLarge": "https://art.hearthstonejson.com/v1/render/latest/esES/512x/JAIL_851.png"}],
    [{"id": "hs-CATA_151", "name": "Azshara Señora Oceánica", "rarity": "Legendaria", "imageSmall": "https://art.hearthstonejson.com/v1/render/latest/esES/256x/CATA_151.png", "imageLarge": "https://art.hearthstonejson.com/v1/render/latest/esES/512x/CATA_151.png"}, {"id": "hs-BE_259", "name": "Isiset", "rarity": "Legendaria", "imageSmall": "https://art.hearthstonejson.com/v1/render/latest/esES/256x/BE_259.png", "imageLarge": "https://art.hearthstonejson.com/v1/render/latest/esES/512x/BE_259.png"}, {"id": "hs-BE_703", "name": "Drest'agath", "rarity": "Legendaria", "imageSmall": "https://art.hearthstonejson.com/v1/render/latest/esES/256x/BE_703.png", "imageLarge": "https://art.hearthstonejson.com/v1/render/latest/esES/512x/BE_703.png"}],
  ],
  'fortnite': [
    [{"id": "fn-character_bikemold", "name": "Iron Man Mark-45", "rarity": "Serie Marvel", "imageSmall": "https://fortnite-api.com/images/cosmetics/br/character_bikemold/icon.png", "imageLarge": "https://fortnite-api.com/images/cosmetics/br/character_bikemold/featured.png"}, {"id": "fn-cid_705_athena_commando_m_donut", "name": "Deadpool", "rarity": "Serie Marvel", "imageSmall": "https://fortnite-api.com/images/cosmetics/br/cid_705_athena_commando_m_donut/icon.png", "imageLarge": "https://fortnite-api.com/images/cosmetics/br/cid_705_athena_commando_m_donut/featured.png"}, {"id": "fn-cid_a_316_athena_commando_m_lateral_k8xd9", "name": "Spider-Man (No Way Home)", "rarity": "Serie Marvel", "imageSmall": "https://fortnite-api.com/images/cosmetics/br/cid_a_316_athena_commando_m_lateral_k8xd9/icon.png", "imageLarge": "https://fortnite-api.com/images/cosmetics/br/cid_a_316_athena_commando_m_lateral_k8xd9/featured.png"}],
    [{"id": "fn-character_chessboard", "name": "Sylvie Laufeydottir", "rarity": "Serie Marvel", "imageSmall": "https://fortnite-api.com/images/cosmetics/br/character_chessboard/icon.png", "imageLarge": "https://fortnite-api.com/images/cosmetics/br/character_chessboard/featured.png"}, {"id": "fn-cid_704_athena_commando_f_lollipoptrickster", "name": "Harley Quinn", "rarity": "Serie DC", "imageSmall": "https://fortnite-api.com/images/cosmetics/br/cid_704_athena_commando_f_lollipoptrickster/icon.png", "imageLarge": "https://fortnite-api.com/images/cosmetics/br/cid_704_athena_commando_f_lollipoptrickster/featured.png"}, {"id": "fn-character_speakerbox", "name": "Drax", "rarity": "Serie Marvel", "imageSmall": "https://fortnite-api.com/images/cosmetics/br/character_speakerbox/icon.png", "imageLarge": "https://fortnite-api.com/images/cosmetics/br/character_speakerbox/featured.png"}],
  ],
  'valorant': [
    [{"id": "val-4fb9ea7d-45a6-9154-7a46-648781b081c4", "name": "Frenzy Elderflame", "rarity": "Ultra", "imageSmall": "https://media.valorant-api.com/weaponskins/4fb9ea7d-45a6-9154-7a46-648781b081c4/displayicon.png", "imageLarge": "https://media.valorant-api.com/weaponskins/4fb9ea7d-45a6-9154-7a46-648781b081c4/displayicon.png"}, {"id": "val-6db556e4-4255-6c2c-6a80-8a9dfac96aa9", "name": "Operator Araxys", "rarity": "Exclusiva", "imageSmall": "https://media.valorant-api.com/weaponskins/6db556e4-4255-6c2c-6a80-8a9dfac96aa9/displayicon.png", "imageLarge": "https://media.valorant-api.com/weaponskins/6db556e4-4255-6c2c-6a80-8a9dfac96aa9/displayicon.png"}, {"id": "val-2ef9ee97-4735-e7d9-069f-fb80541468b5", "name": "Vandal ORA by OneTap", "rarity": "Ultra", "imageSmall": "https://media.valorant-api.com/weaponskins/2ef9ee97-4735-e7d9-069f-fb80541468b5/displayicon.png", "imageLarge": "https://media.valorant-api.com/weaponskins/2ef9ee97-4735-e7d9-069f-fb80541468b5/displayicon.png"}],
    [{"id": "val-34f12708-420c-fc77-7376-c1b7a4ba7bdd", "name": "Classic VCT26 x DRG", "rarity": "Exclusiva", "imageSmall": "https://media.valorant-api.com/weaponskins/34f12708-420c-fc77-7376-c1b7a4ba7bdd/displayicon.png", "imageLarge": "https://media.valorant-api.com/weaponskins/34f12708-420c-fc77-7376-c1b7a4ba7bdd/displayicon.png"}, {"id": "val-6c426b7b-4366-12ae-623e-5fb6d0762d71", "name": "Classic VCT25 x XLG", "rarity": "Exclusiva", "imageSmall": "https://media.valorant-api.com/weaponskins/6c426b7b-4366-12ae-623e-5fb6d0762d71/displayicon.png", "imageLarge": "https://media.valorant-api.com/weaponskins/6c426b7b-4366-12ae-623e-5fb6d0762d71/displayicon.png"}, {"id": "val-fdeb2877-4030-e396-f0cb-998868362c12", "name": "Outlaw RGX 11z Pro", "rarity": "Exclusiva", "imageSmall": "https://media.valorant-api.com/weaponskins/fdeb2877-4030-e396-f0cb-998868362c12/displayicon.png", "imageLarge": "https://media.valorant-api.com/weaponskins/fdeb2877-4030-e396-f0cb-998868362c12/displayicon.png"}],
  ],
  'marvel-snap': [
    [{"id": "snap-v6132", "name": "Silk", "rarity": "Variante de foco", "imageSmall": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/229_06.webp?v=1268", "imageLarge": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/229_06.webp?v=1268"}, {"id": "snap-v9753", "name": "Kingpin", "rarity": "Variante definitiva", "imageSmall": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/119_10.webp?v=1268", "imageLarge": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/119_10.webp?v=1268"}, {"id": "snap-v6725", "name": "Caiera", "rarity": "Variante de foco", "imageSmall": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/499_03.webp?v=1268", "imageLarge": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/499_03.webp?v=1268"}],
    [{"id": "snap-v6506", "name": "Ravonna Renslayer", "rarity": "Variante de foco", "imageSmall": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/471_02.webp?v=1268", "imageLarge": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/471_02.webp?v=1268"}, {"id": "snap-v8487", "name": "Black Cat", "rarity": "Variante definitiva", "imageSmall": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/23_19.webp?v=1268", "imageLarge": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/23_19.webp?v=1268"}, {"id": "snap-v7485", "name": "Diamondback", "rarity": "Variante de foco", "imageSmall": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/604_05.webp?v=1268", "imageLarge": "https://marvelsnapzone.com/wp-content/themes/blocksy-child/assets/media/cards/604_05.webp?v=1268"}],
  ],
  'runeterra': [
    [{"id": "lor-01NX042T2", "name": "Katarina", "rarity": "Campeón de nivel 2", "imageSmall": "https://dd.b.pvp.net/7_12_0/set1/es_es/img/cards/01NX042T2.png", "imageLarge": "https://dd.b.pvp.net/7_12_0/set1/es_es/img/cards/01NX042T2.png"}, {"id": "lor-02DE006T1", "name": "Quinn", "rarity": "Campeón de nivel 2", "imageSmall": "https://dd.b.pvp.net/7_12_0/set2/es_es/img/cards/02DE006T1.png", "imageLarge": "https://dd.b.pvp.net/7_12_0/set2/es_es/img/cards/02DE006T1.png"}, {"id": "lor-06BC015T2", "name": "Norra", "rarity": "Campeón de nivel 2", "imageSmall": "https://dd.b.pvp.net/7_12_0/set6cde/es_es/img/cards/06BC015T2.png", "imageLarge": "https://dd.b.pvp.net/7_12_0/set6cde/es_es/img/cards/06BC015T2.png"}],
    [{"id": "lor-05MT003T2", "name": "Pantheon", "rarity": "Campeón de nivel 2", "imageSmall": "https://dd.b.pvp.net/7_12_0/set5/es_es/img/cards/05MT003T2.png", "imageLarge": "https://dd.b.pvp.net/7_12_0/set5/es_es/img/cards/05MT003T2.png"}, {"id": "lor-01FR039T2", "name": "Tryndamere", "rarity": "Campeón de nivel 2", "imageSmall": "https://dd.b.pvp.net/7_12_0/set1/es_es/img/cards/01FR039T2.png", "imageLarge": "https://dd.b.pvp.net/7_12_0/set1/es_es/img/cards/01FR039T2.png"}, {"id": "lor-05IO004T2", "name": "Ahri", "rarity": "Campeón de nivel 2", "imageSmall": "https://dd.b.pvp.net/7_12_0/set5/es_es/img/cards/05IO004T2.png", "imageLarge": "https://dd.b.pvp.net/7_12_0/set5/es_es/img/cards/05IO004T2.png"}],
  ],
  ...Object.fromEntries(AUTO_GAMES.filter((g) => g.showcase.length).map((g) => [g.id, g.showcase])),
};

function poster(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const url = `https://upload.wikimedia.org/wikipedia/en/${path}`;
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function setBox(id: string, name: string, rarity: string): ShowcaseCard {
  const url = `bloques/escaparate/${id}.webp`;
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function wwe(id: string, name: string, rarity: string, cardsightId: string): ShowcaseCard {
  const url = cardsightBase(environment.supabase.url) + cardsightId;
  return { id, name, rarity, imageSmall: url, imageLarge: url };
}

function comic(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const cv = 'https://comicvine.gamespot.com/a/uploads/';
  return { id, name, rarity, imageSmall: `${cv}scale_medium/${path}`, imageLarge: `${cv}scale_large/${path}` };
}

function steam(id: string, name: string, rarity: string, appid: number): ShowcaseCard {
  const url = (f: string) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/${f}`;
  return { id, name, rarity, imageSmall: url('library_600x900.jpg'), imageLarge: url('library_600x900_2x.jpg') };
}

function vinyl(id: string, name: string, rarity: string, hash: string): ShowcaseCard {
  const url = (size: number) => `https://cdn-images.dzcdn.net/images/cover/${hash}/${size}x${size}-000000-80-0-0.jpg`;
  return { id, name, rarity, imageSmall: url(500), imageLarge: url(1000) };
}

function anime(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const url = `https://s4.anilist.co/file/anilistcdn/${path}`;
  return { id, name, rarity, imageSmall: url, imageLarge: url.replace('/cover/medium/', '/cover/large/') };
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

/** Imagen de Steam por nuestro proxy (`/cs2-img/`, ver `shared/components/cs2/cs2-img.ts`). */
function cs2(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  return { id, name, rarity, imageSmall: `/cs2-img/${path}/256fx256f`, imageLarge: `/cs2-img/${path}/512fx512f` };
}

function tcgdex(id: string, name: string, rarity: string, path: string): ShowcaseCard {
  const base = `https://assets.tcgdex.net/en/${path}`;
  return { id, name, rarity, imageSmall: `${base}/low.webp`, imageLarge: `${base}/high.webp` };
}
