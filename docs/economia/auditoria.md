# Auditoría de rarezas y valor (economía del polvo)

Generado con `npx tsx scripts/audit-economy.ts`. 1555 expansiones de 57 juegos.

«Sobres por carta» = cada cuántos sobres sale **una carta concreta** de ese tier (sin eventos ni hit garantizado).

| Tier | Precio antes | Rarezas | p10 | Mediana | p90 | Máx | Fabricar ahora (p10 · mediana · p90) |
|---|---:|---:|---:|---:|---:|---:|---|
| common | 40 | 1560 | 4 | 9 | 35 | 167 | 350 · 720 · 2800 |
| uncommon | 80 | 1256 | 6 | 16 | 50 | 670 | 500 · 1400 · 4600 |
| rare | 250 | 1857 | 9 | 27 | 120 | 1906 | 830 · 2500 · 9900 |
| holo | 600 | 675 | 31 | 121 | 392 | 4224 | 2900 · 11.000 · 34.000 |
| ultra | 4000 | 1452 | 36 | 130 | 802 | 36.000 | 3500 · 17.000 · 73.000 |
| illustration | 8000 | 850 | 81 | 448 | 2075 | 32.700 | 6900 · 39.000 · 170.000 |
| special | 60.000 | 1130 | 109 | 1144 | 12.342 | 392.123 | 15.000 · 100.000 · 830.000 |
| hyper | 100.000 | 758 | 364 | 1760 | 49.971 | 1.078.460 | 40.000 · 170.000 · 830.000 |

## Expansiones con avisos (722 de 1555)

### pokemon (96)

- **Base Set** (`base1`): sin special/hyper
- **Jungle** (`base2`): sin special/hyper
- **Wizards Black Star Promos** (`basep`): sin special/hyper
- **Fossil** (`base3`): sin special/hyper
- **Base Set 2** (`base4`): sin special/hyper
- **Team Rocket** (`base5`): sin special/hyper
- **Gym Heroes** (`gym1`): sin special/hyper
- **Gym Challenge** (`gym2`): sin special/hyper
- **Neo Genesis** (`neo1`): sin special/hyper
- **Neo Discovery** (`neo2`): sin special/hyper
- **Southern Islands** (`si1`): sin special/hyper
- **Neo Revelation** (`neo3`): sin special/hyper
- **Neo Destiny** (`neo4`): sin special/hyper
- **Legendary Collection** (`lc`): sin special/hyper
- **Expedition Base Set** (`ecard1`): sin special/hyper
- **Aquapolis** (`ecard2`): sin special/hyper
- **Skyridge** (`ecard3`): sin special/hyper
- **Ruby & Sapphire** (`ex1`): sin special/hyper
- **Sandstorm** (`ex2`): sin special/hyper
- **Nintendo Black Star Promos** (`np`): sin special/hyper
- **Dragon** (`ex3`): sin special/hyper
- **Team Magma vs Team Aqua** (`ex4`): sin special/hyper
- **Hidden Legends** (`ex5`): sin special/hyper
- **FireRed & LeafGreen** (`ex6`): sin special/hyper
- **POP Series 1** (`pop1`): sin special/hyper
- **Team Rocket Returns** (`ex7`): sin special/hyper
- **Deoxys** (`ex8`): sin special/hyper
- **Emerald** (`ex9`): sin special/hyper
- **POP Series 2** (`pop2`): sin special/hyper
- **Unseen Forces** (`ex10`): sin special/hyper
- **Delta Species** (`ex11`): sin special/hyper
- **Legend Maker** (`ex12`): sin special/hyper
- **POP Series 3** (`pop3`): sin special/hyper
- **Holon Phantoms** (`ex13`): sin special/hyper
- **POP Series 4** (`pop4`): sin special/hyper
- **Crystal Guardians** (`ex14`): sin special/hyper
- **Dragon Frontiers** (`ex15`): sin special/hyper
- **Power Keepers** (`ex16`): sin special/hyper
- **POP Series 5** (`pop5`): sin special/hyper
- **Diamond & Pearl** (`dp1`): sin special/hyper
- **DP Black Star Promos** (`dpp`): sin special/hyper
- **Mysterious Treasures** (`dp2`): sin special/hyper
- **POP Series 6** (`pop6`): sin special/hyper
- **Secret Wonders** (`dp3`): sin special/hyper; Rare Holo LV.X (ultra) sale más que Rare Holo (holo)
- **Great Encounters** (`dp4`): sin special/hyper
- **POP Series 7** (`pop7`): sin special/hyper
- **Majestic Dawn** (`dp5`): sin special/hyper
- **Legends Awakened** (`dp6`): sin special/hyper
- **POP Series 8** (`pop8`): sin special/hyper
- **Stormfront** (`dp7`): sin special/hyper
- **Platinum** (`pl1`): sin special/hyper
- **POP Series 9** (`pop9`): sin special/hyper
- **Rising Rivals** (`pl2`): sin special/hyper
- **Supreme Victors** (`pl3`): sin special/hyper
- **Arceus** (`pl4`): sin special/hyper
- **Pokémon Rumble** (`ru1`): sin special/hyper
- **HeartGold SoulSilver** (`hgss1`): sin special/hyper
- **HGSS Black Star Promos** (`hgssp`): sin special/hyper
- **Unleashed** (`hgss2`): sin special/hyper
- **Undaunted** (`hgss3`): sin special/hyper
- **Triumphant** (`hgss4`): sin special/hyper
- **Call of Legends** (`col1`): sin special/hyper
- **BW Black Star Promos** (`bwp`): sin special/hyper
- **Emerging Powers** (`bw2`): sin special/hyper
- **Dragon Vault** (`dv1`): sin special/hyper
- **XY Black Star Promos** (`xyp`): sin special/hyper
- **Kalos Starter Set** (`xy0`): sin special/hyper
- **XY** (`xy1`): sin special/hyper
- **Furious Fists** (`xy3`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **Primal Clash** (`xy5`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **Double Crisis** (`dc1`): sin special/hyper
- **Roaring Skies** (`xy6`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **BREAKthrough** (`xy8`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **BREAKpoint** (`xy9`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **Generations** (`g1`): sin special/hyper
- **Fates Collide** (`xy10`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **Steam Siege** (`xy11`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **SM Black Star Promos** (`smp`): sin special/hyper
- **Detective Pikachu** (`det1`): sin special/hyper
- **Hidden Fates** (`sm115`): Rare Secret (special) sale más que Rare Ultra (illustration)
- **SWSH Black Star Promos** (`swshp`): sin special/hyper
- **Pokémon Futsal 2020** (`fut2020`): sin special/hyper
- **Vivid Voltage** (`swsh4`): 3 rarezas en ultra
- **Shining Fates** (`swsh4.5`): 3 rarezas en ultra
- **Celebrations** (`cel25`): sin special/hyper
- **Brilliant Stars** (`swsh9`): 3 rarezas en ultra
- **Astral Radiance** (`swsh10`): 4 rarezas en ultra; Rare Holo VMAX (ultra) sale más que Rare Holo (holo)
- **Pokémon GO** (`swsh10.5`): 4 rarezas en ultra; Rare Holo VMAX (ultra) sale más que Rare Holo (holo); Rare Holo VSTAR (ultra) sale más que Rare Holo (holo)
- **Lost Origin** (`swsh11`): 4 rarezas en ultra; Rare Holo VMAX (ultra) sale más que Rare Holo (holo); Radiant Rare (ultra) sale más que Rare Holo (holo)
- **Silver Tempest** (`swsh12`): 4 rarezas en ultra; Rare Holo VMAX (ultra) sale más que Rare Holo (holo)
- **Crown Zenith** (`swsh12.5`): 4 rarezas en ultra; Rare Secret (special) sale más que Rare Ultra (illustration)
- **SVP Black Star Promos** (`svp`): sin special/hyper
- **Paldean Fates** (`sv04.5`): 3 rarezas en illustration; Special Illustration Rare (special) sale más que Shiny Rare (illustration); Hyper Rare (hyper) sale más que Shiny Rare (illustration); Hyper Rare (hyper) sale más que Shiny Ultra Rare (special)
- **Prismatic Evolutions** (`sv08.5`): Hyper Rare (hyper) sale más que Special Illustration Rare (special)
- **White Flare** (`sv10.5w`): Special Illustration Rare (special) sale más que Illustration Rare (illustration); Hyper Rare (hyper) sale más que Illustration Rare (illustration)
- **Black Bolt** (`sv10.5b`): Special Illustration Rare (special) sale más que Illustration Rare (illustration); Hyper Rare (hyper) sale más que Illustration Rare (illustration)

### one-piece (23)

- **Romance Dawn** (`OP-01`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Paramount War** (`OP-02`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Pillars of Strength** (`OP-03`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Kingdoms of Intrigue** (`OP-04`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Awakening of the New Era** (`OP-05`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Wings of the Captain** (`OP-06`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **500 Years in the Future** (`OP-07`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Memorial Collection** (`EB-01`): Secret Rare (special) sale más que Leader Alternate Art (illustration); Secret Rare (special) sale más que Alternate Art (illustration)
- **Two Legends** (`OP-08`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Emperors in the New World** (`OP-09`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Royal Blood** (`OP-10`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **A Fist of Divine Speed** (`OP-11`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **Anime 25th Collection** (`EB-02`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration)
- **Legacy of the Master** (`OP-12`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **The Best** (`PRB-01`): Leader Alternate Art (illustration) sale más que Foil Variant (holo)
- **Carrying On His Will** (`OP-13`): Secret Rare (special) sale más que Leader Alternate Art (illustration); Secret Rare (special) sale más que Alternate Art (illustration)
- **The Azure Sea's Seven** (`OP14-EB04`): 3 rarezas en hyper; Secret Rare (special) sale más que Leader Alternate Art (illustration); Secret Rare (special) sale más que Alternate Art (illustration); Manga Rare (hyper) sale más que Special Card (special)
- **One Piece Heroines Edition** (`EB-03`): Secret Rare (special) sale más que Alternate Art (illustration); Manga Rare (hyper) sale más que Special Card (special)
- **Adventure on Kami's Island** (`OP15-EB04`): 3 rarezas en hyper; Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **The Time of Battle** (`OP-16`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **The World's Strongest Warriors** (`OP-17`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration)
- **One Piece Heroines Edition Vol. 2** (`EB-05`): Secret Rare (special) sale más que Alternate Art (illustration); Secret Rare (special) sale más que Leader Alternate Art (illustration); Manga Rare (hyper) sale más que Special Card (special)
- **The Dominance of God** (`OP-18`): Secret Rare (special) sale más que Alternate Art (illustration)

### magic (122)

- **Star Trek** (`trk`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Reality Fracture** (`fra`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **The Hobbit** (`hob`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Teenage Mutant Ninja Turtles** (`tmt`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Lorwyn Eclipsed** (`ecl`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Final Fantasy** (`fin`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Tarkir: Dragonstorm** (`tdm`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Aetherdrift** (`dft`): Mythic (ultra) sale más que Common Variant (holo); Mythic (ultra) sale más que Uncommon Variant (holo)
- **Murders at Karlov Manor** (`mkm`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **The Lost Caverns of Ixalan** (`lci`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Phyrexia: All Will Be One** (`one`): Mythic (ultra) sale más que Common Variant (holo); Mythic (ultra) sale más que Uncommon Variant (holo)
- **Dominaria United** (`dmu`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Streets of New Capenna** (`snc`): Mythic (ultra) sale más que Common Variant (holo); Mythic (ultra) sale más que Uncommon Variant (holo)
- **Kamigawa: Neon Dynasty** (`neo`): Mythic (ultra) sale más que Common Variant (holo); Mythic (ultra) sale más que Uncommon Variant (holo)
- **Innistrad: Crimson Vow** (`vow`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Innistrad: Midnight Hunt** (`mid`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Adventures in the Forgotten Realms** (`afr`): Mythic (ultra) sale más que Common Variant (holo); Mythic (ultra) sale más que Uncommon Variant (holo)
- **Kaldheim** (`khm`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Zendikar Rising** (`znr`): Mythic (ultra) sale más que Common Variant (holo)
- **Ikoria: Lair of Behemoths** (`iko`): Mythic (ultra) sale más que Uncommon Variant (holo)
- **Throne of Eldraine** (`eld`): Mythic (ultra) sale más que Common Variant (holo); Mythic (ultra) sale más que Uncommon Variant (holo)
- **Core Set 2020** (`m20`): sin special/hyper
- **War of the Spark** (`war`): sin special/hyper
- **Ravnica Allegiance** (`rna`): sin special/hyper
- **Guilds of Ravnica** (`grn`): sin special/hyper
- **Core Set 2019** (`m19`): sin special/hyper
- **Dominaria** (`dom`): sin special/hyper
- **Rivals of Ixalan** (`rix`): sin special/hyper
- **Ixalan** (`xln`): sin special/hyper
- **Hour of Devastation** (`hou`): sin special/hyper
- **Amonkhet** (`akh`): sin special/hyper
- **Aether Revolt** (`aer`): sin special/hyper
- **Kaladesh** (`kld`): sin special/hyper
- **Eldritch Moon** (`emn`): sin special/hyper
- **Shadows over Innistrad** (`soi`): sin special/hyper
- **Oath of the Gatewatch** (`ogw`): sin special/hyper
- **Battle for Zendikar** (`bfz`): sin special/hyper
- **Magic Origins** (`ori`): sin special/hyper
- **Dragons of Tarkir** (`dtk`): sin special/hyper
- **Fate Reforged** (`frf`): sin special/hyper
- **Khans of Tarkir** (`ktk`): sin special/hyper
- **Magic 2015** (`m15`): sin special/hyper
- **Journey into Nyx** (`jou`): sin special/hyper
- **Born of the Gods** (`bng`): sin special/hyper
- **Theros** (`ths`): sin special/hyper
- **Magic 2014** (`m14`): sin special/hyper
- **Dragon's Maze** (`dgm`): sin special/hyper
- **Gatecrash** (`gtc`): sin special/hyper
- **Return to Ravnica** (`rtr`): sin special/hyper
- **Magic 2013** (`m13`): sin special/hyper
- **Avacyn Restored** (`avr`): sin special/hyper
- **Dark Ascension** (`dka`): sin special/hyper
- **Innistrad** (`isd`): sin special/hyper
- **Magic 2012** (`m12`): sin special/hyper
- **New Phyrexia** (`nph`): sin special/hyper
- **Mirrodin Besieged** (`mbs`): sin special/hyper
- **Scars of Mirrodin** (`som`): sin special/hyper
- **Magic 2011** (`m11`): sin special/hyper
- **Rise of the Eldrazi** (`roe`): sin special/hyper
- **Worldwake** (`wwk`): sin special/hyper
- **Zendikar** (`zen`): sin special/hyper
- **Magic 2010** (`m10`): sin special/hyper
- **Alara Reborn** (`arb`): sin special/hyper
- **Conflux** (`con-set`): sin special/hyper
- **Eventide** (`eve`): sin special/hyper
- **Shadowmoor** (`shm`): sin special/hyper
- **Morningtide** (`mor`): sin special/hyper
- **Lorwyn** (`lrw`): sin special/hyper
- **Tenth Edition** (`10e`): sin special/hyper
- **Future Sight** (`fut`): sin special/hyper
- **Planar Chaos** (`plc`): sin special/hyper
- **Time Spiral** (`tsp`): sin special/hyper
- **Coldsnap** (`csp`): sin special/hyper
- **Dissension** (`dis`): sin special/hyper
- **Guildpact** (`gpt`): sin special/hyper
- **Ravnica: City of Guilds** (`rav`): sin special/hyper
- **Ninth Edition** (`9ed`): sin special/hyper
- **Saviors of Kamigawa** (`sok`): sin special/hyper
- **Betrayers of Kamigawa** (`bok`): sin special/hyper
- **Champions of Kamigawa** (`chk`): sin special/hyper
- **Fifth Dawn** (`5dn`): sin special/hyper
- **Darksteel** (`dst`): sin special/hyper
- **Mirrodin** (`mrd`): sin special/hyper
- **Eighth Edition** (`8ed`): sin special/hyper
- **Scourge** (`scg`): sin special/hyper
- **Legions** (`lgn`): sin special/hyper
- **Onslaught** (`ons`): sin special/hyper
- **Judgment** (`jud`): sin special/hyper
- **Torment** (`tor`): sin special/hyper
- **Odyssey** (`ody`): sin special/hyper
- **Apocalypse** (`apc`): sin special/hyper
- **Seventh Edition** (`7ed`): sin special/hyper
- **Planeshift** (`pls`): sin special/hyper
- **Invasion** (`inv`): sin special/hyper
- **Prophecy** (`pcy`): sin special/hyper
- **Nemesis** (`nem`): sin special/hyper
- **Mercadian Masques** (`mmq`): sin special/hyper
- **Urza's Destiny** (`uds`): sin special/hyper
- **Classic Sixth Edition** (`6ed`): sin special/hyper
- **Urza's Legacy** (`ulg`): sin special/hyper
- **Urza's Saga** (`usg`): sin special/hyper
- **Exodus** (`exo`): sin special/hyper
- **Stronghold** (`sth`): sin special/hyper
- **Tempest** (`tmp`): sin special/hyper
- **Weatherlight** (`wth`): sin special/hyper
- **Fifth Edition** (`5ed`): sin special/hyper
- **Visions** (`vis`): sin special/hyper
- **Mirage** (`mir`): sin special/hyper
- **Alliances** (`all`): sin special/hyper
- **Homelands** (`hml`): sin special/hyper
- **Ice Age** (`ice`): sin special/hyper
- **Fourth Edition** (`4ed`): sin special/hyper
- **Fallen Empires** (`fem`): sin special/hyper
- **The Dark** (`drk`): sin special/hyper
- **Summer Magic / Edgar** (`sum`): sin special/hyper
- **Legends** (`leg`): sin special/hyper
- **Revised Edition** (`3ed`): sin special/hyper
- **Antiquities** (`atq`): sin special/hyper
- **Arabian Nights** (`arn`): sin special/hyper
- **Unlimited Edition** (`2ed`): sin special/hyper
- **Limited Edition Beta** (`leb`): sin special/hyper
- **Limited Edition Alpha** (`lea`): sin special/hyper

### yugioh (53)

- **Maze of the Master** (`MZTM`): Quarter Century Secret Rare (special) sale más que Collector's Rare (illustration)
- **Battles of Legend: Chapter 1** (`BLC1`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Maze of Millennia** (`MZMI`): Quarter Century Secret Rare (special) sale más que Collector's Rare (illustration)
- **Valiant Smashers** (`VASM`): Quarter Century Secret Rare (special) sale más que Collector's Rare (illustration)
- **25th Anniversary Tin: Dueling Heroes Mega Pack** (`MP23`): sin special/hyper
- **Wild Survivors** (`WISU`): sin special/hyper
- **Maze of Memories** (`MAZE`): sin special/hyper
- **Amazing Defenders** (`AMDE`): sin special/hyper
- **2022 Tin of the Pharaoh's Gods** (`MP22`): sin special/hyper
- **Tactical Masters** (`TAMA`): sin special/hyper
- **Legendary Duelists: Season 3** (`LDS3`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **The Grand Creators** (`GRCR`): sin special/hyper
- **King's Court** (`KICO`): sin special/hyper
- **Legendary Duelists: Season 2** (`LDS2`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Maximum Gold** (`MAGO`): sin special/hyper
- **Battles of Legend: Armageddon** (`BLAR`): Starlight Rare (hyper) sale más que Secret Rare (illustration)
- **Legendary Duelists: Season 1** (`LDS1`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Legendary Duelists: Magical Hero** (`LED6`): sin special/hyper
- **Legendary Duelists: Immortal Destiny** (`LED5`): sin special/hyper
- **Fists of the Gadgets** (`FIGA`): sin special/hyper
- **Battles of Legend: Hero's Revenge** (`BLHR`): sin special/hyper
- **Dark Neostorm** (`DANE`): sin special/hyper
- **Duel Power** (`DUPO`): sin special/hyper
- **Savage Strike** (`SAST`): sin special/hyper
- **Legendary Duelists: Sisters of the Rose** (`LED4`): sin special/hyper
- **Soul Fusion** (`SOFU`): sin special/hyper
- **Legendary Duelists: White Dragon Abyss** (`LED3`): sin special/hyper
- **Cybernetic Horizon** (`CYHO`): sin special/hyper
- **Battles of Legend: Relentless Revenge** (`BLRR`): sin special/hyper
- **Flames of Destruction** (`FLOD`): sin special/hyper
- **Extreme Force** (`EXFO`): sin special/hyper
- **Legacy of Darkness** (`LOD`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Circuit Break** (`CIBR`): sin special/hyper
- **Code of the Duelist** (`COTD`): sin special/hyper
- **Battles of Legend: Light's Revenge** (`BLLR`): sin special/hyper
- **Maximum Crisis** (`MACR`): sin special/hyper
- **Raging Tempest** (`RATE`): sin special/hyper
- **Invasion: Vengeance** (`INOV`): sin special/hyper
- **Dragons of Legend: Unleashed** (`DRL3`): sin special/hyper
- **The Dark Illusion** (`TDIL`): sin special/hyper
- **Shining Victories** (`SHVI`): sin special/hyper
- **Breakers of Shadow** (`BOSH`): sin special/hyper
- **Dragons of Legend 2** (`DRL2`): sin special/hyper
- **Dark Crisis** (`DCR`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Invasion of Chaos** (`IOC`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Labyrinth of Nightmare** (`LON`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Metal Raiders** (`MRD`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Pharaoh's Servant** (`PSV`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Ancient Sanctuary** (`AST`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Magician's Force** (`MFC`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Pharaonic Guardian** (`PGD`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **Spell Ruler** (`SRL`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)
- **The Legend of Blue Eyes White Dragon** (`LOB`): sin special/hyper; Secret Rare (illustration) sale más que Ultra Rare (ultra)

### star-wars-unlimited (10)

- **Icons 2027 Edition** (`IC27`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Homeworlds** (`HMW`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Ashes of the Empire** (`ASH`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **A Lawless Time** (`LAW`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Secrets of Power** (`SEC`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Legends of the Force** (`LOF`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Jump to Lightspeed** (`JTL`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Twilight of the Republic** (`TWI`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Shadows of the Galaxy** (`SHD`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)
- **Spark of Rebellion** (`SOR`): Legendary (ultra) sale más que Uncommon Hyperspace (holo)

### gundam (4)

- **Stardust Trails** (`GD06`): Legend Rare (ultra) sale más que U+ (holo)
- **Freedom Ascension** (`GD05`): Legend Rare (ultra) sale más que C+ (holo)
- **Eternal Nexus** (`EB01`): Legend Rare (ultra) sale más que U+ (holo)
- **Phantom Aria** (`GD04`): Legend Rare (ultra) sale más que U+ (holo)

### lol (26)

- **Campeones clásicos** (`clasicos`): sin special/hyper
- **Maravilla invernal** (`linea-47`): sin special/hyper
- **Legado** (`linea-167`): sin special/hyper
- **Truco o trato** (`linea-88`): sin special/hyper
- **Rompecorazones** (`linea-64`): sin special/hyper
- **Monadas de cafetería** (`linea-153`): sin special/hyper
- **Mundo de dragones** (`linea-13`): sin special/hyper
- **Infernal** (`linea-86`): sin special/hyper
- **Fábulas** (`linea-72`): sin special/hyper
- **Aguas Estancadas: Mareas ardientes** (`linea-49`): sin special/hyper
- **Victoriosos** (`linea-7`): sin special/hyper
- **Maravillas del mundo** (`linea-99`): sin special/hyper
- **Cósmicos** (`linea-43`): sin special/hyper
- **Máquina de guerra** (`linea-25`): sin special/hyper
- **Duelo de las Nieves** (`linea-48`): sin special/hyper
- **Bosque ancestral** (`linea-58`): sin special/hyper
- **Campeonato Mundial** (`linea-8`): sin special/hyper
- **Caja de juguetes** (`linea-61`): sin special/hyper
- **Rol en la Grieta** (`linea-38`): sin special/hyper
- **Arcanos** (`linea-146`): sin special/hyper
- **Astronautas** (`linea-94`): sin special/hyper
- **Edad de plata** (`linea-111`): sin special/hyper
- **¡Abejas!** (`linea-143`): sin special/hyper
- **Deleite lunar** (`linea-55`): sin special/hyper
- **Fiesta en la piscina** (`linea-15`): sin special/hyper
- **K/DA** (`linea-91`): Definitiva (hyper) sale más que Mítica (special)

### digimon (28)

- **Ignition of X** (`BT27`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo)
- **Timeless Bonds** (`BT-26`): Super Rare (ultra) sale más que Common Alternate Art (holo); Rare Alternate Art (illustration) sale más que Common Alternate Art (holo)
- **Dual Revolution** (`BT-25`): Super Rare (ultra) sale más que Common Alternate Art (holo)
- **Advanced Booster Digimon Generation** (`AD-01`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Super Rare (ultra) sale más que Common Alternate Art (holo)
- **Time Stranger** (`BT-24`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Uncommon Alternate Art (holo)
- **Hackers' Slumber** (`BT-23`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Super Rare (ultra)
- **Cyber Eden** (`BT-22`): Super Rare (ultra) sale más que Common Alternate Art (holo); Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Common Alternate Art (holo); Rare Alternate Art (illustration) sale más que Uncommon Alternate Art (holo)
- **Release Special Booster 2.5** (`BT19-20`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Chain of Liberation** (`EX-08`): Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Release Special Booster 2.0** (`BT18-19`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Digimon LIBERATOR** (`EX-07`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Super Rare (ultra) sale más que Common Alternate Art (holo); Rare Alternate Art (illustration) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Common Alternate Art (holo); Super Rare Alternate Art (illustration) sale más que Common Alternate Art (holo); Secret Rare (special) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Common Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Secret Crisis** (`BT-17`): Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Beginning Observer** (`BT-16`): Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Animal Colosseum** (`EX-05`): Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Blast Ace** (`BT-14`): Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Versus Royal Knights** (`BT-13`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Alternative Being Booster** (`EX-04`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Across Time** (`BT-12`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Super Rare (ultra) sale más que Common Alternate Art (holo); Rare Alternate Art (illustration) sale más que Common Alternate Art (holo)
- **Dimensional Phase** (`BT-11`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Super Rare (ultra) sale más que Common Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Draconic Roar** (`EX-03`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Uncommon Alternate Art (holo)
- **X Record** (`BT-09`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Uncommon Alternate Art (holo)
- **Digital Hazard** (`EX-02`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Rare Alternate Art (illustration); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **New Awakening** (`BT-08`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo)
- **Next Adventure** (`BT-07`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Classic Collection** (`EX-01`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Super Rare (ultra) sale más que Common Alternate Art (holo); Rare Alternate Art (illustration) sale más que Common Alternate Art (holo); Super Rare Alternate Art (illustration) sale más que Common Alternate Art (holo); Secret Rare (special) sale más que Uncommon Alternate Art (holo); Secret Rare (special) sale más que Common Alternate Art (holo); Secret Rare (special) sale más que Rare Alternate Art (illustration); Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Double Diamond** (`BT-06`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo); Rare Alternate Art (illustration) sale más que Uncommon Alternate Art (holo)
- **Battle of Omni** (`BT-05`): Secret Rare (special) sale más que Super Rare Alternate Art (illustration)
- **Release Special Booster 1.5** (`BT01-03B`): Super Rare (ultra) sale más que Uncommon Alternate Art (holo)

### wwe (3)

- **Chrome Sapphire 2026** (`sapphire-2026`): sin special/hyper
- **Finest 2025** (`finest-2025`): sin special/hyper
- **Chrome Sapphire 2025** (`sapphire-2025`): sin special/hyper

### dragon-ball-fw (10)

- **Reach the God** (`FB12`): SR (ultra) sale más que UC Alternate Art (holo)
- **Brightness of Hope** (`FB11`): SR (ultra) sale más que UC Alternate Art (holo)
- **Cross Force** (`FB10`): SR (ultra) sale más que UC Alternate Art (holo)
- **Dual Evolution** (`FB09`): SR (ultra) sale más que UC Alternate Art (holo)
- **Saiyan's Pride** (`FB08`): SR (ultra) sale más que UC Alternate Art (holo); SCR Alternate Art (hyper) sale más que SR Alternate Art (special)
- **Manga Booster 02** (`SB02`): SR (ultra) sale más que UC Alternate Art (holo); SCR (special) sale más que UC Alternate Art (holo); SCR (special) sale más que R Alternate Art (illustration); SCR Alternate Art (hyper) sale más que SR Alternate Art (special)
- **Wish For Shenron** (`FB07`): SR (ultra) sale más que UC Alternate Art (holo); SCR Alternate Art (hyper) sale más que SR Alternate Art (special)
- **Manga Booster 01** (`SB01`): SR (ultra) sale más que C Alternate Art (holo); SR (ultra) sale más que UC Alternate Art (holo); SCR (special) sale más que UC Alternate Art (holo); SCR (special) sale más que R Alternate Art (illustration)
- **Rivals Clash** (`FB06`): SCR Alternate Art (hyper) sale más que SR Alternate Art (special)
- **Awakened Pulse** (`FB01`): SCR (special) sale más que L Alternate Art (illustration)

### comics (64)

- **Action Comics #301-600 (1963-1988)** (`action-comics-1938-301`): sin special/hyper
- **Detective Comics #301-600 (1962-1989)** (`detective-comics-1937-301`): sin special/hyper
- **Superman #301-423 (1976-1986)** (`superman-1939-301`): sin special/hyper
- **Batman #301-500 (1978-1993)** (`batman-1940-301`): sin special/hyper
- **Batman #501-713 (1993-2011)** (`batman-1940-501`): sin special/hyper
- **Batman moderno (2011-2024)** (`batman-moderno`): sin special/hyper
- **The Flash (1959-1985)** (`flash-1959`): sin special/hyper
- **Teen Titans (1966-1988)** (`titanes`): sin special/hyper
- **Clásicos y eventos DC (1985-2011)** (`clasicos-dc`): sin special/hyper
- **Fantastic Four #301-416 (1987-1996)** (`fantastic-four-1961-301`): sin special/hyper
- **The Amazing Spider-Man #301-441 (1988-1998)** (`amazing-spider-man-1963-301`): sin special/hyper
- **The Amazing Spider-Man #500-700 (2003-2013)** (`amazing-spider-man-1963-500`): sin special/hyper
- **The Avengers #301-402 (1989-1996)** (`avengers-1963-301`): sin special/hyper
- **The Uncanny X-Men #301-544 (1993-2011)** (`uncanny-x-men-1981-301`): sin special/hyper
- **The Incredible Hulk #301-474 (1984-1999)** (`incredible-hulk-1968-301`): sin special/hyper
- **Thor #126-300 (1966-1980)** (`thor-1966`): sin special/hyper
- **Thor #301-502 (1980-1996)** (`thor-1966-301`): sin special/hyper
- **Captain America #301-454 (1985-1996)** (`captain-america-1968-301`): sin special/hyper
- **Daredevil #192-380 (1983-1998)** (`daredevil-1964-192`): sin special/hyper
- **Silver Surfer (1968-1998)** (`silver-surfer`): sin special/hyper
- **Ghost Rider (1973-1998)** (`ghost-rider`): sin special/hyper
- **Deadpool (1997-2012)** (`deadpool`): sin special/hyper
- **Eventos Marvel (1984-2016)** (`eventos-marvel`): sin special/hyper
- **La guerra Kree-Skrull (1971-1972)** (`saga-kree-skrull`): sin special/hyper
- **La saga de Fénix Oscura (1980)** (`saga-fenix-oscura`): sin special/hyper
- **Secret Wars (1984)** (`saga-secret-wars`): sin special/hyper
- **Daredevil: Born Again (1986-1987)** (`saga-born-again`): sin special/hyper
- **La última cacería de Kraven (1987)** (`saga-ultima-caceria`): sin special/hyper
- **La masacre mutante (1986-1987)** (`saga-masacre-mutante`): sin special/hyper
- **Inferno (1988-1989)** (`saga-inferno`): sin special/hyper
- **El guantelete del infinito (1991-1992)** (`saga-guantelete`): sin special/hyper
- **Maximum Carnage (1993)** (`saga-maximum-carnage`): sin special/hyper
- **La era de Apocalipsis (1995)** (`saga-era-apocalipsis`): sin special/hyper
- **Onslaught (1996-1999)** (`saga-onslaught`): sin special/hyper
- **Vengadores desunidos (2004-2005)** (`saga-vengadores-desunidos`): sin special/hyper
- **House of M (2005-2008)** (`saga-house-of-m`): sin special/hyper
- **Planeta Hulk (2006-2007)** (`saga-planeta-hulk`): sin special/hyper
- **Civil War (2006-2007)** (`saga-civil-war`): sin special/hyper
- **Aniquilación (2005-2008)** (`saga-aniquilacion`): sin special/hyper
- **World War Hulk (2007-2008)** (`saga-world-war-hulk`): sin special/hyper
- **Complejo de Mesías (2007-2010)** (`saga-complejo-mesias`): sin special/hyper
- **Invasión secreta (2008-2010)** (`saga-invasion-secreta`): sin special/hyper
- **El viejo Logan (2008-2009)** (`saga-viejo-logan`): sin special/hyper
- **Asedio (2010-2011)** (`saga-asedio`): sin special/hyper
- **Crisis en Tierras Infinitas (1984-1987)** (`saga-crisis`): sin special/hyper
- **Batman: Año uno (1987-1989)** (`saga-batman-ano-uno`): sin special/hyper
- **El contrato de Judas (1984)** (`saga-contrato-judas`): sin special/hyper
- **Una muerte en la familia (1988-1989)** (`saga-muerte-familia-87`): sin special/hyper
- **La muerte de Superman (1992-1995)** (`saga-muerte-superman`): sin special/hyper
- **El reinado de los Superman (1993)** (`saga-reinado-supermen`): sin special/hyper
- **Knightfall (1993)** (`saga-knightfall`): sin special/hyper
- **Hora cero (1994)** (`saga-zero-hour`): sin special/hyper
- **El largo Halloween (1996-1999)** (`saga-largo-halloween`): sin special/hyper
- **Tierra de nadie (1999-2000)** (`saga-tierra-de-nadie`): sin special/hyper
- **Batman: Silencio (2002-2003)** (`saga-hush`): sin special/hyper
- **Crisis de identidad (2004-2005)** (`saga-crisis-identidad`): sin special/hyper
- **Crisis infinita (2005-2008)** (`saga-crisis-infinita`): sin special/hyper
- **La guerra de los Sinestro Corps (2007-2008)** (`saga-sinestro-corps`): sin special/hyper
- **Crisis final (2008-2011)** (`saga-crisis-final`): sin special/hyper
- **La noche más oscura (2009-2010)** (`saga-noche-mas-oscura`): sin special/hyper
- **Flashpoint (2011-2012)** (`saga-flashpoint`): sin special/hyper
- **La corte de los búhos (2011-2012)** (`saga-corte-buhos`): sin special/hyper
- **La muerte de la familia (2012-2013)** (`saga-muerte-familia-12`): sin special/hyper
- **La guerra de Darkseid (2015-2016)** (`saga-guerra-darkseid`): sin special/hyper

### lego (8)

- **Star Wars clásico** (`star-wars`): Mítica (hyper) sale más que Ultra rara (ultra)
- **Star Wars · Nuevas eras** (`star-wars-2`): Mítica (hyper) sale más que Ultra rara (ultra)
- **Ciudad** (`ciudad`): sin special/hyper
- **Espacio clásico** (`espacio`): sin special/hyper
- **Skylines** (`skylines`): sin special/hyper
- **Castillo** (`castillo`): sin special/hyper
- **Harry Potter** (`harry-potter`): sin special/hyper
- **El Señor de los Anillos** (`tierra-media`): sin special/hyper

### hearthstone (38)

- **El Auge del Imperio Negro** (`be`): sin special/hyper
- **Fuga del Bastión Violeta** (`escapefrom-violet-hold`): sin special/hyper
- **El cataclismo** (`cataclysm`): sin special/hyper
- **Los Portales del Tiempo** (`time-travel`): sin special/hyper
- **La Ciudad Perdida de Un'Goro** (`the-lost-city`): sin special/hyper
- **Camino al Sueño Esmeralda** (`emerald-dream`): sin special/hyper
- **La Gran Oscuridad** (`space`): sin special/hyper
- **Cavernas del Tiempo** (`wonders`): sin special/hyper
- **Peligro en el Paraíso** (`island-vacation`): sin special/hyper
- **El Taller de Mirífico** (`whizbangs-workshop`): sin special/hyper
- **Duelo en las Tierras Inhóspitas** (`wild-west`): sin special/hyper
- **Los titanes** (`titans`): sin special/hyper
- **El Festival Legendario** (`battle-of-the-bands`): sin special/hyper
- **Marcha del Rey Exánime** (`return-of-the-lich-king`): sin special/hyper
- **Asesinato en el Castillo de Nathria** (`revendreth`): sin special/hyper
- **Viaje a la Ciudad Sumergida** (`the-sunken-city`): sin special/hyper
- **Divididos en el Valle de Alterac** (`alterac-valley`): sin special/hyper
- **Unidos en Ventormenta** (`stormwind`): sin special/hyper
- **Forjados en los Baldíos** (`the-barrens`): sin special/hyper
- **Locura en la Feria de la Luna Negra** (`darkmoon-faire`): sin special/hyper
- **Academia Scholomance** (`scholomance`): sin special/hyper
- **Cenizas de Terrallende** (`black-temple`): sin special/hyper
- **Galakrond, Arthas y eventos** (`aventuras-y-eventos`): sin special/hyper
- **El Descenso de los Dragones** (`dragons`): sin special/hyper
- **Salvadores de Uldum** (`uldum`): sin special/hyper
- **El Auge de las Sombras** (`dalaran`): sin special/hyper
- **La Arena de Rastakhan** (`troll`): sin special/hyper
- **El Proyecto Armagebum** (`boomsday`): sin special/hyper
- **El Bosque Embrujado** (`gilneas`): sin special/hyper
- **Kóbolds & Catacumbas** (`lootapalooza`): sin special/hyper
- **Caballeros del Trono Helado** (`icecrown`): sin special/hyper
- **Viaje a Un'Goro** (`ungoro`): sin special/hyper
- **Mafias de Gadgetzan** (`gangs`): sin special/hyper
- **Dioses Antiguos** (`og`): sin special/hyper
- **El Gran Torneo** (`tgt`): sin special/hyper
- **Goblins vs. Gnomos** (`gvg`): sin special/hyper
- **Aventuras clásicas (Naxxramas, Roca Negra, Expedicionarios, Karazhan)** (`aventuras-clasicas`): sin special/hyper
- **Clásico** (`expert1`): sin special/hyper

### fortnite (10)

- **Capítulo 7 · Temporadas 3–5 y Capítulo 8** (`c7-b`): 3 rarezas en special; 3 rarezas en hyper
- **Capítulo 7 · Temporadas 1–2** (`c7-a`): 4 rarezas en special; 3 rarezas en hyper
- **Capítulo 6 · Temporadas 4–6** (`c6-b`): 4 rarezas en special
- **Capítulo 6 · Temporadas 1–3** (`c6-a`): 3 rarezas en hyper
- **Capítulo 5** (`c5`): 4 rarezas en special
- **Capítulo 4** (`c4`): 3 rarezas en special
- **Capítulo 3** (`c3`): 5 rarezas en special; 3 rarezas en hyper
- **Capítulo 2 · Temporadas 5–8** (`c2-b`): 5 rarezas en special; 3 rarezas en hyper
- **Capítulo 2 · Temporadas 1–4** (`c2-a`): 6 rarezas en special; 3 rarezas en hyper
- **Capítulo 1 · Temporadas 7–X** (`c1-b`): 6 rarezas en special

### union-arena (3)

- **GODDESS OF VICTORY: NIKKE Precious Booster** (`UP01BT`): 5 rarezas en hyper; AP* (hyper) sale más que PcR (illustration); AP* (hyper) sale más que PcC (illustration); AP* (hyper) sale más que PcSR (special); AP* (hyper) sale más que PcR* (special)
- **The 100 Girlfriends Who Really, Really, Really, Really, REALLY Love You** (`UE21BT`): sin special/hyper
- **BLEACH: Thousand-Year Blood War** (`UE01BT`): SR** (illustration) sale más que SR* (ultra)

### pokemon-japan (4)

- **Vending Machine cards Series 1 (Blue)** (`g24206`): sin special/hyper
- **Vending Machine cards Series 2 (Red)** (`g24207`): sin special/hyper
- **Vending Machine cards Series 3 (Green)** (`g24208`): sin special/hyper
- **Shiny Treasure ex** (`SV4a`): Art Rare (illustration) sale más que Double Rare (ultra); Ultra Rare (hyper) sale más que Shiny Secret Rare (special)

### flesh-and-blood (12)

- **Usurp the Shadow Throne** (`IAR`): Legendary (hyper) sale más que Fabled (special)
- **Silver Age: Usurp the Shadow Throne** (`SAT`): sin special/hyper
- **Silver Age Chapter 3** (`g24706`): sin special/hyper
- **Silver Age Chapter 1** (`g24524`): sin special/hyper
- **Super Slam** (`SUP`): Majestic (illustration) sale más que Super Rare (ultra)
- **Smash Palace** (`g24415`): sin special/hyper
- **1st Strike** (`g23548`): sin special/hyper
- **Round the Table: TCCxLSS** (`TCC`): sin special/hyper
- **Classic Battles: Rhinar vs Dorinthea** (`RVD-DVR`): sin special/hyper
- **Crucible of War** (`CRU`): Legendary (hyper) sale más que Fabled (special)
- **Arcane Rising** (`ARC`): Majestic (illustration) sale más que Super Rare (ultra)
- **Welcome to Rathe** (`WTR`): Majestic (illustration) sale más que Super Rare (ultra)

### dragon-ball-masters (3)

- **Draft Box 06 - Giant Force** (`DB3`): sin special/hyper
- **Draft Box 05 - Divine Multiverse** (`DB2`): sin special/hyper
- **Draft Box 04 - Dragon Brawl** (`DB1`): sin special/hyper

### weiss-schwarz (18)

- **Pretty Derby - Beginning of a New Era** (`UMA2`): sin special/hyper
- **Blue Archive The Animation** (`BAV-`): 3 rarezas en special
- **Pretty Derby** (`UMA`): sin special/hyper
- **Tomb of the Undead Vol.3 Extra Booster** (`OVL-`): Double Rare (ultra) sale más que Holo Uncommon (holo); Double Rare (ultra) sale más que Holo Common (holo)
- **[OSHI NO KO] Vol.2** (`OSK`): 4 rarezas en special
- **FAIRY TAIL 100 YEARS QUEST** (`FT-`): 4 rarezas en special
- **DANDADAN** (`DDD`): 3 rarezas en special; SSP (hyper) sale más que DAN (special)
- **KONOSUBA -God’s blessing on this wonderful world! Re:Edit** (`KS-`): sin special/hyper
- **Azur Lane Vol. 2** (`AZL-S119`): 3 rarezas en special
- **SAO Alternative–Gun Gale Online–2 Extra Booster** (`GGO`): Double Rare (ultra) sale más que Holo Common (holo); Double Rare (ultra) sale más que Holo Uncommon (holo); Double Rare (ultra) sale más que Holo Rare (holo)
- **Fairy Tail Chronicle Set** (`FT--24369`): SR (illustration) sale más que RR (ultra)
- **HATSUNE MIKU: COLORFUL STAGE!** (`PJS`): sin special/hyper
- **Rascal Does Not Dream Series** (`SBY`): sin special/hyper
- **Persona 3 Reload Premium Booster** (`P3`): sin special/hyper
- **MACROSS Delta Premium Booster** (`MDE-SE45`): sin special/hyper
- **JoJo's Bizarre Adventure: Stardust Crusaders Premium Booster** (`JJ`): sin special/hyper
- **JoJo's Bizarre Adventure: Stone Ocean Premium Booster** (`JJ-23510`): sin special/hyper
- **[OSHI NO KO]** (`OSK-23507`): 3 rarezas en illustration; SP (special) sale más que OFR (illustration)

### hololive (8)

- **Diva Fever** (`hBP07e`): 3 rarezas en illustration
- **Extra Booster: Summer hologram** (`HEB01`): 3 rarezas en illustration; Oshi Super Rare (illustration) sale más que Double Rare (ultra); Oshi Super Rare (illustration) sale más que Super Rare (ultra); Oshi Ultra Rare (illustration) sale más que Double Rare (ultra); Oshi Ultra Rare (illustration) sale más que Super Rare (ultra)
- **Ayakashi Vermilion** (`HBP06E`): 3 rarezas en illustration
- **Enchant Regalia** (`HBP05E`): 3 rarezas en illustration
- **Curious Universe** (`HBP04E`): 3 rarezas en illustration
- **Elite Spark** (`HBP03E`): 3 rarezas en illustration
- **Quintet Spectrum** (`BP02E`): 3 rarezas en illustration
- **Blooming Radiance** (`BP01E`): 3 rarezas en illustration

### cyberpunk (1)

- **Night City Brawl Season 1** (`NCB01`): sin special/hyper

### transformers (5)

- **Titan Masters Attack** (`TMA`): sin special/hyper
- **War for Cybertron: Siege II** (`WCS2`): sin special/hyper
- **War for Cybertron: Siege I** (`WFCS1`): sin special/hyper
- **Rise of the Combiners** (`TRW2`): sin special/hyper
- **Wave 1** (`TRW1`): sin special/hyper

### shadowverse-evolve (13)

- **Dusk of Calamity** (`BP22`): Special (special) sale más que Super Legendary (illustration)
- **Omens and Heirs** (`BP20`): Special (special) sale más que Super Legendary (illustration)
- **Neometropolis** (`BP18`): Special (special) sale más que Super Legendary (illustration)
- **Convergent Destinies** (`BP17`): Special (special) sale más que Super Legendary (illustration)
- **New World Genesis** (`BP16`): Special (special) sale más que Super Legendary (illustration)
- **Cardfight!! Vanguard** (`CSD03`): sin special/hyper
- **Luxheart Legends** (`GFD01`): sin special/hyper
- **Treacherous Ambitions** (`GFD02`): sin special/hyper
- **THE IDOLM@STER CINDERELLA GIRLS** (`CSD02`): sin special/hyper
- **Guide to Glory** (`GFB01`): sin special/hyper
- **Cosmic Mythos** (`BP04`): Special (special) sale más que Super Legendary (illustration)
- **Flame of Laevateinn** (`BP03`): Special (special) sale más que Super Legendary (illustration)
- **Ready, Set, Umamusume!** (`CSD01`): sin special/hyper

### grand-archive (10)

- **.asphodel/paradise Draft Pack** (`PRDDP`): sin special/hyper
- **Mordred Re: Collection, Aurelian Regent** (`AURR`): Ultra Rare (illustration) sale más que Super Rare (ultra)
- **Radiant Origins** (`RDO`): Collector Ultra Rare (hyper) sale más que Collector Super Rare (special)
- **Radiant Origins: Pantheon** (`RDOPD`): sin special/hyper
- **Silvie, Slime Sovereign Re: Collection Lite** (`SLMLTE`): sin special/hyper
- **Tristan, Shadowdancer Re:Collection Lite** (`SHDLTE`): sin special/hyper; Ultra Rare (illustration) sale más que Super Rare (ultra)
- **Diao Chan Re: Collection, Idyll Corsage** (`IDLCRS`): Ultra Rare (illustration) sale más que Super Rare (ultra); Collector Super Rare (special) sale más que Super Rare (ultra)
- **Mortal Ambition Draft Pack** (`AMBDP`): sin special/hyper
- **Tristan Re:Collection, Shadowdancer** (`SHD`): Ultra Rare (illustration) sale más que Super Rare (ultra)
- **Dawn of Ashes Prelude** (`DOAp`): sin special/hyper

### force-of-will (19)

- **Memoria Collection 10** (`MC10`): sin special/hyper
- **Antechamber of the Ten Dimensions** (`ATD`): sin special/hyper
- **Thoth of the Trinity** (`TTT`): sin special/hyper
- **Masterpiece "Pilgrim-Memories"** (`MP01`): 3 rarezas en special
- **Heroes' Contract Pack 02** (`HCP2`): sin special/hyper
- **Arcana Battle Colosseum** (`ABC`): sin special/hyper
- **10th Anniversary: Ruler Collection Set** (`RCS`): sin special/hyper
- **Game of Gods: Revolution** (`GRV`): sin special/hyper
- **Game of Gods: Reloaded** (`GGR`): sin special/hyper
- **Game of Gods** (`GOG`): sin special/hyper
- **Rebirth of Legend** (`ROL`): sin special/hyper
- **The Magic Stone War - Zero** (`MSW`): sin special/hyper
- **The Epic of the Dragon Lord** (`EDL`): sin special/hyper
- **Alice Origin IV: Prologue of Attoractia** (`AO4`): sin special/hyper
- **Alice Origin III** (`AO3`): sin special/hyper
- **Alice Origin II** (`AO2`): sin special/hyper
- **Alice Origin** (`AO1`): sin special/hyper
- **Alice Origin Memoria Cards** (`AO1M`): sin special/hyper
- **The Decisive Battle of Valhalla** (`DBV`): sin special/hyper

### vanguard (13)

- **Future Card Buddyfight - Disaster Force** (`DZ-TB03`): 3 rarezas en special; RR (ultra) sale más que KR (holo)
- **BanG Dream! Girls Band Party!** (`DZ-TBP01`): RR (ultra) sale más que GBPR (holo)
- **The Legendary Vanguards** (`DZ-SS15`): 4 rarezas en special; 3 rarezas en hyper; LGRRR (hyper) sale más que LGTR (special); LGRR (hyper) sale más que LGTR (special)
- **Parallactic Clash** (`DZ-BT13`): RR (ultra) sale más que ORR (holo)
- **Lyrical Monasterio Season of Wonders** (`DZ-LBT02`): 3 rarezas en hyper
- **Future Card Buddyfight** (`DZ-TB01`): 3 rarezas en special; RR (ultra) sale más que KR (holo)
- **Super Brave Detonation** (`DZ-BT09`): SEC (special) sale más que SER (illustration)
- **Moon Fangs & Cerulean Blaze** (`DZ-BT07`): RR (ultra) sale más que ORR (holo)
- **Generation Dragenesis** (`DZ-BT06`): SEC (special) sale más que SER (illustration)
- **Dimensional Transcendence** (`DZ-BT03`): 3 rarezas en special
- **Fated Clash** (`DZ-BT01`): RR (ultra) sale más que ORR (holo)
- **Triple Drive Booster** (`D-SS12`): RR (ultra) sale más que SIR (holo)
- **Festival Booster 2023** (`D-SS05`): sin special/hyper

### battle-spirits (6)

- **Generational Link** (`BSS06`): sin special/hyper
- **Strangers in the Sky** (`BSS05`): sin special/hyper
- **Savior of Chaos** (`BSS04`): sin special/hyper
- **Aquatic Invaders** (`BSS03`): sin special/hyper
- **False Gods** (`BSS02`): sin special/hyper
- **Dawn of History** (`BSS01`): sin special/hyper

### wixoss (14)

- **Legendary DIVA** (`WXDi-P16`): sin special/hyper
- **Collab Booster: Nijisanji Diva** (`WXDi-CP01`): 3 rarezas en ultra; 3 rarezas en special; ??? (illustration) sale más que Re (ultra)
- **Reunion Diva** (`WXDi-P11`): 3 rarezas en ultra; sin special/hyper
- **Prismatic Diva** (`WXDi-P10`): 3 rarezas en ultra
- **Conflated Diva** (`WXDi-P09`): 3 rarezas en ultra
- **Spread Diva** (`WXDi-P08`): 3 rarezas en ultra; sin special/hyper
- **Welcome Back Diva -Lostorage-** (`WXDi-P07`): 3 rarezas en ultra; sin special/hyper
- **Welcome Back Diva -selector-** (`WXDi-P06`): sin special/hyper
- **Curiosity Diva** (`WXDi-P05`): sin special/hyper
- **Vertex Diva** (`WXDi-P04`): sin special/hyper
- **Standup Diva** (`WXDi-P03`): sin special/hyper
- **Changing Diva** (`WXDi-P02`): sin special/hyper
- **Glowing Diva** (`WXDi-P01`): sin special/hyper
- **Interlude Diva** (`WXDi-P00`): 3 rarezas en illustration; sin special/hyper

### elestrals (12)

- **Shattered Stars - Alchemy** (`ALC`): sin special/hyper
- **Divine Champions: Snowshade** (`SSHSD`): sin special/hyper
- **Shattered Stars - Ethereal** (`g24828`): sin special/hyper
- **Divine Champions: Sunstrike** (`SST`): sin special/hyper
- **Divine Champions: Lifestream** (`DC02`): sin special/hyper
- **Divine Champions: Firestorm** (`FST`): sin special/hyper
- **Moonrise** (`MR1`): sin special/hyper
- **Shattered Stars Chapter 2 [SS2]** (`SS2`): sin special/hyper
- **Shattered Stars Chapter 1 [SS1]** (`SS1`): sin special/hyper
- **Base Set [First Edition]** (`BS1`): sin special/hyper
- **Daybreak [First Edition]** (`DB1`): sin special/hyper
- **Frostfall [First Edition]** (`FF1`): sin special/hyper

### alpha-clash (9)

- **Nexus of Power** (`AC8`): sin special/hyper
- **Ancient Alphas** (`AC7`): sin special/hyper
- **Echoes of Eternity** (`AC06`): 3 rarezas en illustration; sin special/hyper
- **Equilibrium** (`AC5`): 3 rarezas en illustration; sin special/hyper
- **Genesis Returns** (`AC4`): 3 rarezas en illustration; sin special/hyper
- **Unrivaled** (`AC3`): 3 rarezas en illustration
- **Year of the Dragon** (`DB1`): sin special/hyper
- **Clashgrounds** (`AC2`): 3 rarezas en illustration
- **The Awakening** (`AC1`): 3 rarezas en illustration

### rush-of-ikorr (1)

- **Shattered Chaos Act 1 Part 1** (`ROI`): sin special/hyper

### universus (31)

- **Fairy Tail: All Fired Up!** (`g24911`): 4 rarezas en ultra; sin special/hyper
- **TEKKEN 8** (`TK8`): 4 rarezas en ultra
- **Reign of Kaiju** (`GDZ01`): 4 rarezas en ultra
- **GUILTY GEAR -STRIVE-** (`g24482`): 4 rarezas en ultra; sin special/hyper
- **Teenage Mutant Ninja Turtles** (`TMNT`): 5 rarezas en ultra; sin special/hyper
- **Attack on Titan: Apocalypse** (`AOT03`): 5 rarezas en ultra; sin special/hyper
- **Critical Role: Heroes of Exandria** (`CR02`): 5 rarezas en ultra; sin special/hyper; UR (ultra) sale más que CH-ALT (holo)
- **Attack On Titan: Origins of Power** (`AOT02`): 4 rarezas en ultra; sin special/hyper
- **Attack on Titan: Battle for Humanity** (`AOT1`): 8 rarezas en ultra; sin special/hyper
- **My Hero Academia: Girl Power** (`MHA7`): 4 rarezas en ultra; sin special/hyper; UR (ultra) sale más que CH-ALT (holo)
- **Challenger Series: Cowboy Bebop and Trigun Stampede** (`CBTS`): sin special/hyper; UR (ultra) sale más que CH-ALT (holo)
- **My Hero Academia: Jet Burn** (`MHA6`): 3 rarezas en ultra; UR (ultra) sale más que CH-ALT (holo)
- **My Hero Academia: Undaunted Raid** (`MHA5`): 3 rarezas en ultra
- **My Hero Academia: League of Villains** (`MHA4`): 3 rarezas en ultra
- **My Hero Academia: Heroes Clash** (`MHA3`): 3 rarezas en ultra
- **My Hero Academia** (`MHA`): sin special/hyper
- **SoulCalibur VI: Libra of Souls** (`SCVI2`): sin special/hyper
- **Yu Yu Hakusho** (`YYH`): sin special/hyper
- **SoulCalibur VI** (`SCVI`): sin special/hyper
- **Street Fighter vs. Darkstalkers** (`SFVD`): sin special/hyper
- **Mortal Kombat X** (`MKX`): sin special/hyper
- **Cowboy Bebop** (`CBB`): sin special/hyper
- **Capcom Platinum Series** (`CPS`): sin special/hyper
- **Warriors of the Night** (`DS02`): sin special/hyper
- **Mega Man: Battle for Power** (`MM02`): sin special/hyper
- **Mega Man: Rise of Masters** (`MM03`): sin special/hyper
- **Red Horizon** (`RH01`): sin special/hyper
- **Red Horizon: Blood Omen** (`RH03`): sin special/hyper
- **Red Horizon: Tides of Vengeance** (`RH02`): sin special/hyper
- **Street Fighter CCG** (`SF01`): sin special/hyper
- **World of Indines** (`IN01`): sin special/hyper

### star-wars-destiny (9)

- **Covert Missions** (`SWD19a`): sin special/hyper
- **Spark of Hope** (`SPH`): sin special/hyper
- **Convergence** (`SWDC`): sin special/hyper
- **Across the Galaxy** (`ATG`): sin special/hyper
- **Way of the Force** (`WOTF`): sin special/hyper
- **Legacies** (`LEG`): sin special/hyper
- **Empire at War** (`EaW`): sin special/hyper
- **Spirit of Rebellion** (`SR`): sin special/hyper
- **Awakenings** (`AW`): sin special/hyper

### buddyfight (9)

- **The iDOLM@STER Cinderella Girls Theater** (`S-UB-C03`): sin special/hyper
- **Golden Garga** (`S-CBT01`): 3 rarezas en special
- **Violence Vanity** (`S-CBT02`): 3 rarezas en special
- **True Awakening of Deities** (`S-BT03`): SP (special) sale más que AR (illustration)
- **Buddy Lineage** (`S-BT01A`): 3 rarezas en special
- **Dimension Destroyer** (`S-BT02`): SP (special) sale más que AR (illustration)
- **Gargantua Awakened** (`S-BT01`): SP (special) sale más que AR (illustration); Secret (special) sale más que AR (illustration)
- **Driven to Disorder** (`X-CBT`): 3 rarezas en special
- **LVL Up! Heroes & Adventurers!** (`X-BT03A`): Secret (special) sale más que ER (illustration)

### wow-tcg (16)

- **Throne of the Tides** (`g1100`): sin special/hyper
- **Twilight of the Dragons** (`g1102`): sin special/hyper
- **War of the Elements** (`g1104`): sin special/hyper
- **Worldbreaker** (`g1105`): sin special/hyper
- **Icecrown** (`g1084`): sin special/hyper
- **Wrathgate** (`g1107`): sin special/hyper
- **Scourgewar** (`g1094`): sin special/hyper
- **Fields of Honor** (`g1079`): sin special/hyper
- **Blood of Gladiators** (`g1066`): sin special/hyper
- **Drums of War** (`g1076`): sin special/hyper
- **The Hunt for Illidan** (`g1099`): sin special/hyper
- **Servants of the Betrayer** (`g1095`): sin special/hyper
- **March of the Legion** (`g1087`): sin special/hyper
- **Fires of Outland** (`g1080`): sin special/hyper
- **Dark Portal** (`g1071`): sin special/hyper
- **Heroes of Azeroth** (`g1082`): sin special/hyper

### metazoo (10)

- **Kuromi’s Cryptid Carnival** (`KCC`): sin special/hyper
- **First Edition** (`NATFE`): sin special/hyper
- **Hiroquest 2.0** (`H2`): sin special/hyper
- **First Edition** (`SCE1E`): sin special/hyper
- **First Edition** (`UFOFE`): sin special/hyper
- **First Edition Spoiler Pack** (`UFOFE-SP`): sin special/hyper
- **First Edition** (`WILFE`): sin special/hyper
- **Cryptid Nation: Second Edition** (`CN2E`): sin special/hyper
- **First Edition** (`NFFE`): sin special/hyper
- **Cryptid Nation: First Edition** (`CNFE`): sin special/hyper

### lightseekers (1)

- **Awakening** (`AWA`): sin special/hyper

