# Juegos y datos

Detalle sacado de CLAUDE.md (se lee solo cuando hace falta).

### Dorsos (`shared/components/card-back`)

```
  shared/
    components/holo-card     Efecto holográfico CSS por tier (vars CSS escritas fuera de Angular)
    components/card-back     Dorso por juego: public/backs/<gameId>.jpg, y por tipo <gameId>-<variante>.jpg
                             (`backVariant`: líderes de One Piece → one-piece-leader.jpg, dorso rojo);
                             si no existe, dorso propio generado con el color y nombre del juego. Dorsos
                             oficiales: pokemon, one-piece(-leader), magic, yugioh, dragon-ball-fw, star-wars-unlimited, gundam;
                             diseño propio: football y nba (campo y pista, sin logos) y riftbound (azul marino y oro, al estilo del
                             oficial, sin el logo de LoL).
                             WWE: logotipo oficial (Wikimedia Commons, dominio público) sobre negro, `wwe.jpg` y
                             horizontal `wwe-h.jpg` (`python scripts/wwe-backs.py`). Las cartas apaisadas piden la
                             variante `h` (`<juego>-h.jpg`; si no existe, el dorso normal).
                             Cómics: `comics.jpg`, `comics-marvel.jpg`, `comics-dc.jpg` (`scripts/comics-backs.py`).
                             Resto (lorcana, digimon, topps-nba y los 18 automáticos): dorsos propios generados (colores del
                             juego, marco metálico y un motivo por juego), sin logos. Pasa `gameId` a <app-card-back>. Tras añadir un PNG
```

## Comandos de datos

| Comando | Qué hace |
| --- | --- |
| `npm run ingest:pokemon` | Ingesta reanudable desde TCGdex (`--only=a,b`, `--force`, `--source=pokemontcg` para la fuente antigua) |
| `npm run sim:completion` | Simula cuántos sobres hacen falta para completar cada expansión (`--trials`, `--only`, `--out`) → `docs/completion-*.md` |
| `npm run ingest:one-piece` | Ingesta de One Piece desde optcgapi.com (23 expansiones, ~3.700 cartas; `--only`, `--force`) |
| `npm run prices:pokemon` | Precios de Cardmarket (EUR) desde TCGdex → `assets/data/pokemon/prices/<set>.json` (reanudable, `--only`, `--max-age=7`; ~40 min completo) |
| `npx tsx scripts/fix-pokemon-categories.ts` | Corrige `supertype` (Entrenador/Energía) en las cartas ya descargadas (2 peticiones) |
| `npx tsx scripts/ingest-sports.ts --sport=football\|nba` | Fútbol (6 ligas) y NBA por temporada desde Wikidata + fotos libres de Commons |
| `npx tsx scripts/prices-tcgcsv.ts` | Precios de mercado (TCGplayer, en € aprox. ×0,9) de todos los juegos de TCGCSV → `assets/data/<juego>/prices/` (`--game=`) |
| `npx tsx scripts/build-top-prices.ts` | Las 20 más caras de cada juego (sin promos ni trofeos) → `assets/data/<juego>/prices/top.json` (buscador). Sin red: relánzalo tras cualquier script de precios |
| `npx tsx scripts/ingest-comics.ts` | Cómics Marvel y DC desde Comic Vine (clave `COMICVINE_API_KEY` en `.env.local`) → `assets/data/comics/` |
| `npx tsx scripts/ingest-anime.ts` | Anime desde AniList (sin clave) → `assets/data/anime/` y sobres en `anime.pack-configs.json` |
| `npx tsx scripts/ingest-lol.ts` | League of Legends · Skins desde Data Dragon (Riot) + CommunityDragon (rareza y línea) → `assets/data/lol/` |
| `npx tsx scripts/ingest-auto.ts` | Los 18 juegos automáticos de "Más juegos" (TCGCSV) + `auto-games.generated.ts` |
| `npx tsx scripts/ingest-tcgcsv.ts --game=all` | Star Wars: Unlimited, Lorcana y Gundam desde TCGCSV |
| `npx tsx scripts/ingest-riftbound.ts` | Riftbound (LoL) desde TCGCSV → `assets/data/riftbound/` |
| `npx tsx scripts/ingest-yugioh.ts` | Yu-Gi-Oh! (expansiones principales desde 2023) desde TCGCSV → `assets/data/yugioh/` |
| `npx tsx scripts/ingest-digimon.ts` | Digimon desde TCGCSV → `assets/data/digimon/` |
| `npx tsx scripts/ingest-dragon-ball.ts` | Dragon Ball Fusion World desde TCGCSV → `assets/data/dragon-ball-fw/` |
| `npx tsx scripts/ingest-magic.ts` | Magic desde Scryfall → `assets/data/magic/` (`--only`, `--since`) |
| `npm run i18n:pokemon` | Nombres, imágenes y logos en español desde TCGdex → `assets/data/pokemon/es/` (1 petición por expansión) |
| `npm run data:sample` | Regenera los datos de ejemplo (Base, Jungle, 151) |

### Datos

- `src/assets/data/<gameId>/sets.json` → `Expansion[]`; `cards/<setId>.json` → `Card[]`.
- `Card.rarity` guarda la rareza **original** de la fuente; los `PackConfig` usan esos nombres.
  Cada adaptador traduce rareza → `RarityTier` (`common…hyper`) para la UI y el dramatismo.
- `Expansion.era` lo calcula el ingest (`pokemon-eras.ts`) y selecciona el PackConfig.
- Fuente de datos de Pokémon: **TCGdex** (`scripts/ingest/sources/tcgdex.source.ts`, gratis y sin key). pokemontcg.io
  está deprecada (sin altas; keys válidas hasta el 1-3-2027). Las rarezas de TCGdex se traducen a los nombres de
  pokemontcg.io (`canonicalRarity`) para que PackConfig, tiers y etiquetas no cambien. Se excluye TCG Pocket (`tcgp`).
- **Español**: `assets/data/pokemon/es/` (sets.json + cards/<set>.json) se aplica encima del inglés en el adaptador
  (`core/data/card-language.ts`) si el idioma de las cartas es ES (por defecto; Estadísticas → Ajustes, por
  dispositivo). TCGdex lo tiene casi todo desde BW (81/151 expansiones, 13,7k cartas); WOTC/EX/DP siguen en inglés.
  La ficha de carta se pide en español y, si no existe, en inglés. Los ids de carta son los mismos en ambos idiomas.
- Checkpoint por fuente: `scripts/.cache/<checkpointName>-ingest.json`.
- Imágenes por URL a la CDN de la fuente (TODO: alojarlas nosotros).

### One Piece

- Fuente: optcgapi.com (`scripts/ingest/sources/one-piece.source.ts`). `Card.id` = `card_image_id` (único: los
  artes alternativos comparten número `card_set_id` y van con sufijo `_p1`, `_p2`…). La rareza canónica sale de la
  rareza base + etiquetas del nombre ("(Manga)", "(SPR)", "(SP)", "(TR)", "(Parallel)"…): ver `onePieceRarity`.
  Rarezas → tiers y etiquetas en `adapters/one-piece/one-piece-rarities.ts`.
- Eras: `OP` (booster 12 cartas), `EB` (extra), `PRB` (premium, casi todo foil/alt). Config en
  `one-piece.pack-configs.json`; números de completado en `docs/completion-one-piece.md`
  (`npm run sim:completion -- --game=one-piece`).
- Sin fechas en la API: `RELEASE` en la fuente (las de 2026 son aproximadas). Sin precios ni ficha ni español.
- Varios juegos activos: cada tarjeta de la portada es un `GameHeroComponent` con sus datos. Ranking y perfil de
  amigo tienen selector de juego (`features/social/social-game.ts`, recordado en localStorage `tb-social-game`);
  `social_best_pulls` da la mejor carta por usuario **y juego**. Los logros cuentan expansiones de todos los juegos.

### Fútbol y NBA (`adapters/football`, `adapters/nba`)

- Sin cromos con copyright (Panini/Topps no tienen fuente abierta y TCDB prohíbe reutilizar):
  `npx tsx scripts/ingest-sports.ts --sport=football|nba [--only=premier] [--from=2010] [--to=2026]`. Cada
  temporada de cada liga es una expansión (`laliga-2015-16`, `nba-2023-24`), desde 2010-11. Fútbol: LaLiga, Premier,
  Serie A, Bundesliga, Ligue 1 y Primeira (agrupadas por liga en `series`); NBA agrupada por década.
- Equipos: participantes de la temporada en Wikidata (P1923); si faltan, en la actual los clubes P118, en la NBA las
  30 franquicias (`NBA_TEAMS`, con sus colores) y si no la temporada se salta (Premier 2025-26, Serie A 2023-26 y casi
  toda la Primeira no tienen equipos en Wikidata; Serie A 2011-12 falla por un dato roto). Jugadores: club (P54) con alta ≤ año y baja ≥ año+1 (temporada
  actual: sin baja), masculinos, 16-40 años, con foto; máx. 26 por club (NBA 15), los más conocidos.
- Ids de carta: temporada actual `fb-<Qid>` / `nba-<Qid>`; pasadas `fb-<año>-<Qid>` (cada temporada colecciona aparte).
  La foto es la de Wikidata (la más reciente), no la de esa temporada. Caché de Commons en `node_modules/.cache/`.
- La carta es la foto LIBRE de Wikimedia Commons con una placa propia (`Card.plate` → `.holo__plate` en holo-card:
  nombre, club · posición y franja con sus colores); autor y licencia en `Card.artist` (se muestran en el detalle:
  atribución obligatoria). Rareza por fama (nº de Wikipedias) dentro de cada temporada: Icono, Estrella, Crack,
  Destacado, Titular, Base. Sobre de 8 (fútbol) y 6 (NBA). Imágenes de thumb/upload.wikimedia.org (CORS sí; en `sw.js`).

### Counter-Strike 2 · cajas de armas (`adapters/cs2`, en pruebas: `adminOnly`)

- `npx tsx scripts/ingest-cs2.ts`: **CSGO-API** (ByMykel, GitHub; datos del juego ordenados, imágenes del CDN de Steam,
  PNG transparente ~512×384). Cada caja (42, tipo `Case`) es una expansión con sus skins y su bote ★ (cuchillos y
  guantes; se repiten entre cajas y van una vez por caja: 657 skins y 1.851 ★). Solo hay inglés: nombre de arma y skin
  tal cual, rarezas en español. Ids `cs2-<caja>-<skin>[-fase]`. `Card.cs2`: arma, skin, rango de float, StatTrak y si es
  cuchillo o guante. `totalCards` cuenta también los ★ (la página de la caja enseña aparte «skins» y «★»).
- Rarezas → tier (`cs2-rarities.ts`, como el diseño): Grado militar = rara, Restringido = holo, Clasificado = ultra,
  Encubierto = especial, ★ Excepcional = hiper. Caja de 1 objeto (`cs2.pack-configs.json`) con las probabilidades del
  juego (79,92 / 15,98 / 3,2 / 0,64 / 0,26 %): Encubierto y Excepcional van con peso 1,0667 y 0,52 para compensar
  `TIER_RATE_SCALE` (especial ×0,6, hiper ×0,5) y que salgan las reales.
- **StatTrak™** = holo inverso: `PackSlot.reverseChance` 0,1 (los guantes nunca, `cs2.stattrak === false`).
- **Desgaste**: `core/pack/cs2-wear.ts`. `cs2Float(semilla, posición, rango)` → float reproducible (tramos RF 3 %, CN
  24 %, AD 33 %, BD 24 %, DP 16 %, reescalado al rango de la skin); se guarda en `PulledCardRecord.float`. `wearOf`.
- **×2** (`boostRule` en `pack-boost.ts`): en las cajas se vuelve a tirar si sale Grado militar (no si falta una ultra
  como en los sobres): 63,87 / 28,75 / 5,76 / 1,15 / 0,47 %. `boostOdds(odds, regla)` con `exclusive` (un objeto).
- Sin pity (la probabilidad de hit es baja: `pityApplies` lo descarta solo). Gratis como un sobre más (cuenta para el
  límite diario); el polvo sale de la regla de siempre (`npm run economy:values`: 16 / 57 / 171 / 950 / 5.000).
- Probar en demo: `/?demo=pruebas` (demo con los juegos `adminOnly` a la vista, `isDemoTestGames`; solo local).
- **Piezas** (`shared/components/cs2`, prueba en `/armas`): `app-caja-art` (foto real de la caja con halo; sin foto, la
  caja dibujada del diseño con la abreviatura), `app-skin-card` (contenido de la caja: tienes/te falta, ST™, y la
  tarjeta «★ Objeto excepcional» con `special`) y `app-arma-tile` (arma en rejilla, 63:88 como una carta: desgaste, ★,
  ST). Colores: tokens `--tier-cs-*` y `--stattrak` en `styles.scss`; `data-cs` (`cs2RarityKey`) da `--cs`.
- **Imágenes por `/cs2-img/`** (`cs2Img(url, tamaño)`): proxy de `vercel.json` y `proxy.conf.json` hacia el CDN de Steam,
  que no manda CORS (la inspección usa la imagen como `mask-image`, que exige el mismo origen) y así el service worker
  las guarda. `256` pide la versión de 256 px (≈30 KB en vez de 72).
- **Página de la caja** = la colección de siempre (`features/collection`, ruta `/cs2/:caja`; la página propia del diseño
  se quitó el 06-12-2026: «no tenía la sintonía» del resto). Con `isCs2()`: la caja dibujada (`<app-caja-art>`) en vez
  del sobre, «¿Cuántas cajas?» 1 o 10, «Abrir caja», probabilidades por rareza de CS2 y la rejilla con TODO el contenido
  (también los ★: cuchillos y guantes de verdad, no una tarjeta dorada) de la más rara a la menos y los ★ al final, con
  `<app-arma-tile>` (las que faltan apagadas, con nombre: en el juego el contenido es público). Al pasar el ratón sale
  «Inspeccionar» y al tocar se abre la inspección 2.5D (no la ficha). Sin vista carpeta ni descarga sin conexión.
  El holo inverso de CS2 se llama StatTrak™ (`reverseName`). En «Juegos» es «Counter-Strike 2» (CS2, Videojuegos) con
  la Fever Case de portada (`SHOWCASE.cs2`).
- **Ruleta** (`pack-opening/components/caja-ruleta.component.ts`): en `/cs2/:caja/open` la pantalla de apertura de
  siempre (límite, eventos, guardado, tandas) cambia el sobre y el revelado por la ruleta. Fases idle → opening (0,85 s)
  → spin (60 objetos, ganador en el 52, UNA transición de 3,6 s; el 45 % se queda en el borde y avanza 0,45 s) → land
  (0,6 s) → pause (solo ★, 1,2 s) → reveal. Más rápida que el diseño (6,3 s) a petición del usuario (06-12). Tics con `FeedbackService.tick()` programados invirtiendo la curva.
  Se guarda al pulsar «Abrir caja» (`started`). Revelado por rareza: destello (Restringido/Clasificado), onda roja con
  temblor (Encubierto), rayos y chispas doradas (★); ¡NUEVO!/Repetida, desgaste con float y StatTrak™; «Otra caja»
  (la siguiente empieza sola), «Convertir en polvo» si es repetida, «Ver la caja» (antes «Ver en el inventario»). En tandas, «Siguiente
  caja · 2 de 10». «Saltar», tocar y reducir movimiento van al revelado. Probador con rareza forzada en `/armas`.
- **Abrir 10** (`?sobres=10`): cada caja con su ruleta («Siguiente caja · 2 de 10»), o «Abrir todas» (en la ruleta y
  en el revelado) para guardar de golpe las que quedan sin ruleta (`caseSkipAll` en la página). Al final,
  **`app-caja-resumen`** (diseño `ResumenDiez`): lo mejor, barra por rareza, nuevos / StatTrak™ / repetidos, colección
  antes → después (skins de la caja), rejilla de `app-arma-tile` (punto = nuevo; en ordenador con nombre y polvo) o
  lista, «Abrir 10 más», «Convertir los N repetidos» (polvo sin el extra de StatTrak™, como el servidor) e inventario.
  En ordenador se escala con la pantalla (CSS `zoom`, base 1.400 × 720, ×1-×1,7), casillas apaisadas (`wide`) y la
  lista con altura máxima. Ruleta y resumen sin fondo propio (sobre el de la página). Armas siempre rectas en
  `app-arma-tile` (giradas, como en el diseño, se veían «tumbadas»; usuario, 06-12).
- **Inventario con armas**: la pestaña «Cartas» pasa a «Objetos» si tienes armas; las armas salen con
  `<app-arma-tile>` (forma de carta, desgaste, ST, punto de nuevo en la esquina) y su valor en polvo (✦) en vez de €;
  el resumen dice «✦ N en armas». Filtros extra «Armas» y «StatTrak™» (solo si tienes alguna). El float que se enseña
  es el **mejor** que has sacado de esa skin (`bestFloats()` sobre `allOpenings()`, solo se pide si tienes armas):
  la colección guarda copias, no objetos sueltos. «Por expansión» las agrupa en «Cajas de armas» con la caja dibujada
  (`<app-caja-art>`) y enlaza a la página de la caja.
- **Inspección 2.5D** (`shared/components/cs2/inspeccion.component.ts`): se abre al tocar un arma en el inventario,
  en el revelado de la ruleta («Inspeccionar») y en el resumen ×10. Pivote detrás del arma
  (`translate scale translateZ(-R) rotateY rotateX translateZ(R)`, R = 35 % del ancho), grosor con 3 copias oscuras,
  reflejo en el suelo, brillo que se mueve con el giro y otro que barre (máscaras con la misma imagen: necesitan el
  proxy `/cs2-img/`). Ratón/1 dedo gira (±70°/±28°), rueda o pellizco hace zoom (1-3,5) y con zoom arrastrar mueve;
  doble clic o 0 centra; flechas, + y −; Esc cierra; foco atrapado. Los ★ entran girando («Repetir entrada»).
  Caja de 4:3 (las imágenes de Steam lo son). En el móvil el escenario ocupa lo que deja la hoja de datos (se mide).
  El resumen ×10 escala ahora su `.rz` interior (no el host): un `zoom` en un ancestro agrandaba también la inspección.
- Economía de las cajas (06-12-2026): polvo de los ★ por grupo, 300 cajas al día, comprar/vender en la inspección y
  contratos: `docs/arquitectura/economia.md`.
- **Resto de la app**: el adaptador de CS2 marca las armas `fit: 'contain'` (fichas, buscador, mercadillo y perfil de
  amigo las enseñan enteras) y `styles.scss` pone `object-fit: contain` a cualquier `<img>` de Steam o `/cs2-img/`
  (miniaturas de cambios, duelos y mercadillo). Social con armas no se ha probado de verdad: sin cuenta no hay Social y
  CS2 es solo de admin; revisarlo al publicarlo.
- **Inspección también para cartas** (prueba, 06-12-2026): en la ficha, «Ampliar» pasa a «Inspeccionar» y abre el
  mismo visor con `kind="carta"` (imagen vertical 63:88, color de su rareza, brillo recortado con bordes redondos en
  vez de máscara —las imágenes de cartas no son del mismo origen—, hoja con copias, holo inverso y polvo). Con el
  visor abierto la ficha no atiende al teclado. El zoom antiguo (`zoomed`) sigue en el código sin botón.
- La ruleta funde también a los lados la banda de fondo (antes se veía el corte a izquierda y derecha).
- Diseño: `docs/diseno-cajas/` (Claude Design, 06-12-2026), implementado; la página de la caja sigue la de colección.

### League of Legends · Skins (`adapters/lol`)

- `npx tsx scripts/ingest-lol.ts`: una carta por skin (~2.100) con el arte de pantalla de carga de **Data Dragon** (Riot;
  CORS sí, en `sw.js`). Rareza y línea de **CommunityDragon** (datos del cliente de Riot en español): Clásica (skin
  base), Normal, Épica, Legendaria, Mítica (incluye prestigio) y Definitiva / Trascendente / Exaltada (hiper).
- Expansiones: líneas con ≥12 skins (PROYECTO, K/DA, Guardianas…), "Campeones clásicos" y "Colección variada" en
  grupos iguales por orden alfabético. Cofre de 6 (`lol.pack-configs.json`). Dorso: el de Riftbound (`lol.jpg`).
- **Permitido por Riot** para proyectos de fans gratuitos ("Legal Jibber Jabber"): el aviso legal sale en la ficha.
- El arte de carga es más alargado que una carta: `Card.fit = 'contain'` lo enseña entero sobre la misma imagen
  difuminada (holo-card `.holo__backdrop`, celda `.cell.contain`) con `Card.plate` (nombre de la skin y línea).

### Hearthstone (`adapters/hearthstone`, 16-12-2026)

- `npx tsx scripts/ingest-hearthstone.ts`: una carta por carta coleccionable (~6.000) con su imagen completa en español
  (`art.hearthstonejson.com/v1/render`, 256x la rejilla y 512x la ficha). Datos y nombres de expansión de
  **HearthstoneJSON** (textos `GLOBAL_CARD_SET_*`). Fuera: Básico/Antiguo, Esencial (reimpresiones), el Clásico
  duplicado (`VANILLA`) y los retratos de héroe.
- **Sin expansiones enanas** (petición del 16-12): las de menos de 100 cartas se juntan en «Aventuras clásicas» y
  «Galakrond, Arthas y eventos»; el script falla si sale alguna nueva pequeña sin grupo.
- Rarezas: Común, Rara, Épica, Legendaria (ultra). No tiene especiales ni doradas. Sobre de 5 con una Rara o mejor.
- La imagen no es rectangular: `fit: 'shape'` (16-12): se ve tal cual, sin fondo ni rectángulo; el halo de rareza
  sigue el contorno (drop-shadow) y no lleva brillos encima. La imagen trae ~15 % de margen transparente: se amplía
  (118 %) para que la carta llene el hueco. En el revelado, `app-rarity-fx [shaped]` no pinta filo ni contorno. Dorso propio (`public/backs/hearthstone.jpg`). Aviso de Blizzard en
  la ficha.

### Fortnite · Trajes (`adapters/fortnite`, 16-12-2026)

- `npx tsx scripts/ingest-fortnite.ts`: una carta por traje (~2.900) de **Fortnite-API.com** (en español), en 11
  expansiones de 200–400 por capítulo y temporada. Imagen: `icon` (busto) en la rejilla y `featured` (cuerpo entero)
  en la ficha, sobre el color de su rareza: `Card.bg` (degradado radial) en holo-card y en la rejilla.
- Rarezas: Común/Poco común, Raro, Épico, Legendario (ultra); series Ídolos, Leyendas de videojuegos, Congelada,
  Lava, Oscura, Sombras, Sorbete y Radiante (special); Marvel, DC y Star Wars (hyper). El Club son trajes normales.
- Llama de 6. El script escribe `fortnite.pack-configs.json` por expansión: en el hit las series pesan por carta,
  con tope (especiales ≤ 12 % por llama, doradas ≤ 3 % y por carta siempre por debajo de una especial). Los
  capítulos 6 y 7 no tienen legendarios ni apenas raros (casi todo es épico).
- Dorso propio (`public/backs/fortnite.jpg`). Aviso de Epic en la ficha.

### Valorant · Skins (cajas como CS2)

- `npx tsx scripts/ingest-valorant.ts`: Valorant-API (es-ES). 4 cajas por tipo de arma (pistolas, fusiles,
  francotiradores y escopetas, subfusiles y ametralladoras; 250–481 skins). Sin las de serie (Standard/Random). Nombre
  de skin en inglés; `typeLine` = solo la skin (la ruleta enseña «Arma | Skin»).
- Ediciones → tier: Selecta/Pase común, De lujo poco común, Prémium rara, Exclusiva ultra, Ultra especial y las armas
  **cuerpo a cuerpo = «★ Cuerpo a cuerpo»** (hiper, como los cuchillos de CS2), repartidas por turnos entre las 4 cajas.
- Se abre como CS2 (`ROULETTE_GAMES` en `cs2-rarities.ts`: ruleta, rejilla de armas, resumen, inspección; contratos,
  desgaste y StatTrak solo CS2; sin el límite de 300 cajas, que el servidor solo aplica a `cs2`). Caja de 1 objeto con
  las probabilidades de CS2 por rareza, pero cada rareza alta sale como mucho el 60 % por skin que la de debajo
  (pesos por expansión en `valorant.pack-configs.json`). ×2: si sale Selecta, otra vez. Imágenes por `/val-img/`
  (proxy de `vercel.json`/`proxy.conf.json`: sin CORS, y la inspección usa `mask-image`).

### Marvel Snap

- `npx tsx scripts/ingest-marvel-snap.ts`: Marvel Snap Zone (inglés). 580 personajes + 4.457 variantes de arte en 4
  expansiones por serie (Series 1 y 2 · Colección, Serie 3, Serie 4, Serie 5 y novedades; 599–1.699).
- Rarezas: Básica, Variante rara, Súper rara, de pase y de lote (ultra), de foco y definitiva (especial), de evento
  (hiper). Caché de 6 cartas; en el hit, pesos por carta con tope (ultra ≤ 25 %, especiales ≤ 8 %, doradas ≤ 3 %).
- `fit: 'shape'` + **`Card.crop`** (dónde está la carta dentro de la imagen, que trae margen transparente): el CSS
  amplía con `--crop-h/--crop-t/--crop-cx`. Sin `crop`, el de Hearthstone. Ojo: la imagen necesita `max-width: none`
  (la regla global `img { max-width: 100% }` la aplastaba).

### Legends of Runeterra

- `npx tsx scripts/ingest-runeterra.ts`: Data Dragon de Riot (`dd.b.pvp.net`, es_es). 7 expansiones (las pequeñas
  juntas: Caminantes de mundos + La saga de los Oscuros; Navori + Cazadora + Viaje + Senderos oníricos; 133–341).
- Común, Rara, Épica, Campeón (ultra) y **Campeón de nivel 2** (especial: la carta del campeón subido de nivel).
  Cofre de 5. `fit: 'shape'` con `crop`.

### TCG añadidos el 16-12-2026 («Más juegos»)

Battle Spirits Saga, WIXOSS, Elestrals, Alpha Clash, Rush of Ikorr, UniVersus, Star Wars: Destiny, Gate Ruler,
Buddyfight, World of Warcraft TCG, MetaZoo y Lightseekers por `ingest-auto.ts` (`--only=…`, sin tocar los juegos que ya
había: `auto-games.generated.ts` igual para ellos). `minCards: 80` (sin expansiones enanas). Rarezas corregidas a mano
(`levels`/`skip`) en Star Wars Destiny (fuera las «Fixed» de mazo), Gate Ruler (estrellas), WoW (E = ultra), MetaZoo
(Bronze/Silver/Gold) y Lightseekers (fuera las de mazo de inicio). Dorsos generados (mismo estilo que los de Valorant).
`requireImage`: fuera los productos con `imageCount: 0` (TCGplayer sin foto: en Rush of Ikorr era casi la mitad, en
MetaZoo una de cada cuatro). Las 5 colecciones de videojuegos del mismo día tienen sus cartas de portada en `showcase.ts`.

### Juegos automáticos (`scripts/ingest-auto.ts`, sección "Más juegos")

- 18 juegos de TCGCSV sin reglas a mano: Union Arena, Pokémon (Japón), Flesh and Blood, Final Fantasy, Dragon Ball
  Super: Masters, Weiss Schwarz, hololive, Godzilla, Palworld, Cyberpunk, Transformers, Bakugan, Shadowverse: Evolve,
  CookieRun, Grand Archive, Sorcery, Force of Will y Vanguard. `npx tsx scripts/ingest-auto.ts [--only=palworld]`.
- El script elige solo las expansiones (descarta promos, mazos, bundles…; máx. 20 más nuevas), ordena las rarezas
  (palabras clave → `keywordLevel`, si no por frecuencia; `levels`/`skip` por juego para corregir) y genera
  `adapters/auto/auto-games.generated.ts` (niveles, sobre de 12 y escaparate; NO editar a mano) + los datos.
- `AutoGameAdapter` (sin DI) se registra en `CatalogService`; `GameId` incluye `AutoGameId`; en `games.ts` llevan
  `auto: true` → portada en "Más juegos" (tarjetas compactas), sin selector en Social ni "Maestro de…", pero sí
  cuentan para los puntos (`POINT_GAMES`). Naruto (categoría 93) aún sin cartas en el catálogo.
- Rarezas en inglés salvo las que ya traduce el pipe. Dorso propio por juego.
- **Weiss Schwarz: NO relanzar entero.** TCGCSV renombró sus rarezas a códigos (RR, SR…) y un reingreso completo
  cambiaría la rareza de todas las cartas ya guardadas. Las expansiones nuevas se añaden solas a mano (así entró
  Forbidden Door `FD-` el 06-12-2026, sin AGR/TDP/TDSP) sin regenerar `auto-games.generated.ts`.

### TCG al día (16-12-2026)

Tanda «Ampliamos» de la presentación v3: se relanzaron todas las ingestas de TCG y se añadieron solo las expansiones
nuevas (+7: Digimon BT27 Ignition of X, Dragon Ball FW FB12 Reach the God, Final Fantasy Journey of Discovery —reediciones,
de ahí 155 cartas compartidas más—, Grand Archive .asphodel/cantabile y dos Re:Collection, Union Arena My Hero Academia
Special Booster). Pokémon, One Piece, Magic, SWU, Lorcana, Gundam, Riftbound, Yu-Gi-Oh! y el resto no tenían nada nuevo
publicado en sus fuentes. **Cómo hacerlo sin tocar lo que ya hay**: lanzar las ingestas; dejar las cartas y entradas de
`sets.json` de expansiones existentes como en HEAD y añadir solo las nuevas; **descartar** el cambio de
`auto-games.generated.ts` (la ingesta automática recalcula los pesos de todo el juego y movía el polvo de ~1.000
rarezas de expansiones viejas); revisar `economy:audit` de las nuevas. Persona 30th Anniversary (Vanguard) se quedó
fuera: con los pesos congelados no salían 8 de sus rarezas.

### Notas de ingesta (06-12-2026)

- TCGCSV exige cabecera `User-Agent` (sin ella responde una página "Ahoy!" en vez de JSON).
- `runner.ts` con `--only` conserva los campos anteriores de las demás expansiones en `sets.json` (portada,
  `printedTotal`); `ingest-yugioh.ts --only` también mezcla con el `sets.json` existente.
- One Piece: las cartas SP se detectan por etiqueta (`sp`/`special`) → rareza `Special Card`. OP-18 = 20-11-2026.
- One Piece: desde OP-10 cada sobre principal lleva reimpresiones de otras expansiones (SP) y una «Tesoro» que es una
  carta alternativa de una OP anterior. `treasureFix` la marca `Treasure Rare` aunque optcgapi aún no la etiquete
  (OP-18: Loki OP17-119 venía como SEC alternativa). Las imágenes «SAMPLE» son las de preventa de la fuente.
- Yu-Gi-Oh!: `SIDE_SETS` incluye MAMS y GLVI (las Grand Master Rare no entran).
- Star Wars: Unlimited: Icons 2027 Edition (`IC27`, 20-11-2026, 385 cartas) añadida; `ingest-tcgcsv.ts --only` ya
  conserva las demás expansiones del `sets.json`.

### Star Wars: Unlimited, Disney Lorcana y Gundam (ingesta genérica de TCGCSV)

- **Líderes y Bases en horizontal (11-12-2026)**: son cartas apaisadas y se recortaban. `StarWarsUnlimitedAdapter`
  les pone `landscape` (`swuLandscape`; comprobadas las 1.061 imágenes: 1.055 apaisadas, las 5 que TCGplayer trae en
  vertical van en `PORTRAIT`). Como las fotos horizontales de WWE: en la ficha y al abrir sobres se ven apaisadas, con
  el dorso horizontal `public/backs/star-wars-unlimited-h.jpg` (el oficial girado); en la rejilla de la colección la
  imagen se gira 90° para llenar la casilla (`.cell.turned`).

- `npx tsx scripts/ingest-tcgcsv.ts --game=star-wars-unlimited|lorcana|gundam|all` (`--only=SOR`). Cada juego es una
  entrada de `GAMES` en el script (categoría, expansiones, rareza canónica, limpieza del nombre, portada).
  Adaptadores: `adapters/tcgcsv-game.adapter.ts` (base común) + uno mínimo por juego; rarezas y etiquetas en
  `adapters/<juego>/<juego>-rarities.ts`; sobres en `configs/<juego>.pack-configs.json`.
- Star Wars: Hyperspace como versión de cada rareza, Showcase y Prestige arriba; los foil de TCGplayer se descartan
  (el foil es la versión inversa) y las Serialized (numeradas) también. Sobre de 15 con 2 huecos de hiperespacio.
- Lorcana: Common…Legendary, Epic, Enchanted, Iconic. Gundam: Common…Legend Rare y paralelas (C+, U+, R+, LR+, LR++).
- Dorsos oficiales: star-wars-unlimited.jpg y gundam.jpg; Lorcana usa el dorso propio (no hay uno oficial fiable).
- Para añadir otro juego de TCGCSV: entrada en `GAMES`, adaptador, rarezas, sobre, `games.ts`, `GameId`, pipe de
  rarezas y escaparate.

### Riftbound: League of Legends (`adapters/riftbound`)

- Fuente: TCGCSV (categoría 89): `npx tsx scripts/ingest-riftbound.ts` (`--only=OGN`). Expansiones principales
  (`MAIN_SETS`: OGN, SFD, UNL, VEN, RAD; sin mazos de inicio, bundles ni promos). Rarezas Common/Uncommon/Rare/Epic,
  "Rune" (runas básicas, con su hueco) y Showcase por etiqueta: "Alternate Art", "Overnumbered", "Signature".
- Sobre de 14 cartas (`riftbound.pack-configs.json`): 7 comunes, 3 poco comunes, 2 raras/épicas, 1 foil (se llama
  "foil" en la UI) y 1 runa. Dorso: `public/backs/riftbound.jpg` (diseño propio al estilo del oficial).

### Yu-Gi-Oh! (`adapters/yugioh`)

- Fuente: TCGCSV (categoría 2): `npx tsx scripts/ingest-yugioh.ts` (`--only=INFO`). Principales desde 2002 (`CORE_SETS`,
  de LOB a LVAL las clásicas; se descartan "Special Edition" y reimpresiones con la misma abreviatura)
  y secundarias (`SIDE_SETS`: Maze, sets de 60…); añade ahí las nuevas. YGOPRODeck pide no enlazar sus imágenes.
- Cada rareza es un producto aparte (Common, Super, Ultra, Secret, Quarter Century Secret, Starlight…) → tiers en
  `yugioh-rarities.ts`. Sobre de 9 cartas (`yugioh.pack-configs.json`: 7 comunes, 1 súper y 1 foil; aproximado).
  Imágenes por `/tcgp-img/`. Dorso oficial: `public/backs/yugioh.jpg`.

### Digimon Card Game (`adapters/digimon`)

- Fuente: TCGCSV (categoría 63): `npx tsx scripts/ingest-digimon.ts` (`--only=BT-24`). BT, EX, Release Special y
  Advanced Boosters publicados (sin starters, promos, eventos ni Limited Packs). Rarezas Common…Secret Rare y
  "<base> Alternate Art" (etiquetas del nombre: Alternate Art, Textured…; "(X Antibody)" es parte del nombre).
  Sobre de 12 cartas (`digimon.pack-configs.json`, tasas aproximadas). Imágenes por el proxy `/tcgp-img/`.
- Sin dorso oficial descargable: usa el dorso propio por juego (`card-back.component.ts`, color `accentColor`).

### Imágenes que no existen

`shared/card-placeholder.ts`: si una imagen falla (p. ej. TCGplayer aún no tiene la foto de las Signature de
Riftbound Radiant), holo-card y la colección ponen una carta de reserva (nombre, rareza, "Imagen aún no disponible").

### Cartas de doble cara

`Card.imageBack`: Magic que se transforman (`card_faces[1]` de Scryfall, también en español `ub`) y líderes de
Dragon Ball (segunda imagen de TCGplayer `<id>_1_…jpg`). En el detalle, al girar la carta se ve esa cara en vez
del dorso.

### Dragon Ball Super Fusion World (`adapters/dragon-ball-fw`)

- Fuente: TCGCSV (espejo público del catálogo de TCGplayer, categoría 80): `npx tsx scripts/ingest-dragon-ball.ts`
  (`--only=FB01`). Boosters FBxx y Manga Boosters SBxx publicados (sin starters, promos ni reimpresiones _AR).
- Rarezas: C, UC, R, L (líder), SR, SCR y "<base> Alternate Art" / "Super Alternate Art" (por el nombre del
  producto) → tiers en `dragon-ball-rarities.ts`. Sobre de 12 cartas (`dragon-ball-fw.pack-configs.json`,
  tasas aproximadas). Textos en inglés, sin precios.
- Imágenes de `tcgplayer-cdn.tcgplayer.com` sin CORS: proxy `/tcgp-img/*` (vercel.json, proxy.conf.json) y `sw.js`
  las reescribe para cachearlas; `proxiedImage()` en pack-art para el color del sobre.

### Magic: The Gathering (`adapters/magic`)

- Fuente: Scryfall (`npx tsx scripts/ingest-magic.ts`, `--only=blb`, `--since=2020-01-01`): expansiones y básicos
  (`expansion`/`core`) desde 1993 (el valor por defecto de `--since` es 2023: pasa `--since=1993-01-01`), sin colecciones digitales ni complementos (`SKIP`). Imágenes enlazadas a
  `cards.scryfall.io` (CORS sí; las cachea `sw.js`). Condiciones: citar Scryfall (lo hace el detalle de carta),
  no recortar artista/copyright, uso gratuito.
- Rarezas: Common/Uncommon/Rare/Mythic, "Basic Land", "Special" y "<Rareza> Variant" (sin borde, showcase, arte
  extendido…) → tiers en `magic-rarities.ts`. `supertype` = tipo (Creature, Instant, Land…).
- Sobre: Play Booster de 14 cartas (`magic.pack-configs.json`): mítica ~1/7 en el hueco de rara, comodín, foil
  (se guarda como holo inverso; en la UI se llama "foil": `reverseName()` en `core/data/reverse-name.ts`) y tierra.
- La ingesta también escribe `prices/<set>.json` (Cardmarket EUR de Scryfall: `t` normal, `r` foil) y
  `es/cards/<set>.json` (nombre, tipo e imagen de la impresión en español: campos `n`, `t`, `u`, `ul`; ~80 %).
  `Card.typeLine` y `Card.artist` se muestran en el detalle con la cita a Scryfall. Dorso: `public/backs/magic.jpg`.

### WWE (`adapters/wwe`)

- **Pública desde la v2 (03-12-2026), pero recortada**: la gente solo ve Stadium Club 2026 y Prizm 2024 (esta desde el 04-12-2026, con las 270 fotos subidas) (`WWE_PUBLIC_EXPANSIONS` en
  `wwe.adapter.ts`) y, dentro, solo las cartas con foto subida (si no se lee ninguna foto, p. ej. en demo, salen todas
  con el diseño propio). El admin lo ve todo; en la pantalla de la expansión tiene «Ver como usuario» (localStorage
  `tb-wwe-as-user`, recarga) para verla como los demás. Stadium Club 2026 tiene sobre propio (`expansions` en
  `wwe.pack-configs.json`) y los insertos repartidos: Main Stage y The Aftermath = Insert, Concentration = `Rare Insert`
  («Inserto raro», especial), Beam Team = `Case Hit` («Case hit», híper, ~1 de cada 100 sobres).

- **En pruebas: solo el admin** (`adminOnly` en `games.ts` + `gameGuard` en las rutas `:gameId`). Sin API ni imágenes con permiso (TCDB lo prohíbe). Datos copiados a mano de la lista de 2026 Topps Chrome WWE
  (`scripts/data/wwe-2026-chrome.ts` → `npx tsx scripts/build-wwe.ts` → `assets/data/wwe/`): base 1-200 + 301
  (`Base` común, `Legend` rara), Iconic Imprints 226-300 (ultra), Alternate Persona 201-225 (especial).
  `supertype` = marca (Raw, SmackDown, NXT, Legend). Refractor = holo inverso (reverseFor Base/Legend).
- **Más expansiones (03-12-2026)**: 8 más definidas en `scripts/data/wwe-sets.ts` (Stadium Club 2026, Universe 2026,
  Cosmic Chrome 2026, Chrome Sapphire 2026 y 2025, Finest 2025, Chrome 2025, Prizm 2024). Decades los 90 y Royalty
  2025 se probaron y se quitaron: CardSight casi no tenía imágenes (39/193 y 4/110). Nombres y números de las listas públicas de checklistcenter.com, pasados una vez a
  `scripts/data/wwe-checklists.json` (sección → `[número, nombre, marca]`); cada sección lleva su colección de
  CardSight y su rareza: `base` (Base, o Legend si la lista dice leyenda), `Uncommon`/`Rare` (Finest), `Insert`
  (ultra) y `Variation` (especial). `prefix` numera los insertos que la lista empieza en 1 (Prizm: «E-1»…).
  `build-wwe.ts` genera todas; `sets.json` va de la más nueva a la más vieja.
- Sobre de 6 cartas (`wwe.pack-configs.json`, uno para todas: cada expansión solo usa las rarezas que tiene);
  probabilidades de hits **ajustadas** (la caja real es 1:230 / 1:689).
- Imagen, por orden: la foto subida por el admin, la de **CardSight AI** o el diseño propio en SVG (`wweCardArt`, data
  URL por marca y rareza). CardSight (03-12-2026): solo se guarda el id de cada carta (`imageSmall = "cs:<id>"`); la
  imagen la sirve en el momento la Edge Function `cardsight-image` (`?id=`, sin JWT, solo los ids de su `ids.ts`, caché
  de un día), porque sus condiciones no dejan guardar imágenes ni montar un catálogo. Flujo para una expansión:
  1. Chrome 2026: `{ expansionId, setIds }` en `scripts/data/wwe-cardsight-sets.ts`; el resto: `cs` de cada sección en `wwe-sets.ts`;
  2. `npx tsx scripts/cardsight-wwe.ts [expansión]` (clave en `.env.local`; 1 llamada por cada 100 cartas; comprobar
     imágenes no gasta) → `scripts/data/wwe-cardsight.json` + `supabase/functions/cardsight-image/ids.ts`;
  3. `npx tsx scripts/build-wwe.ts` (mete los `cs:` en `assets/data/wwe/cards`);
  4. `npx supabase functions deploy cardsight-image --no-verify-jwt --use-api` (y una vez:
     `npx supabase secrets set CARDSIGHT_API_KEY=…`). Ambos piden permiso.
  Con imagen (03-12-2026): Chrome 2026 206/301, Prizm 2024 269/270, Chrome 2025 255/325, Sapphire 2025 191/200,
  Sapphire 2026 164/201, Cosmic 299/431, Universe 213/465, Stadium Club 200/295, Finest 116/300. La portada de cada expansión es la imagen de una carta (`cover` en `wwe-sets.ts` o la primera con
  imagen). `cardsight-wwe.ts` sin argumento solo mapea las expansiones nuevas y guarda tras cada una. En desarrollo, sin la función
  desplegada: `localStorage['tb-cardsight-base'] = 'http://localhost:8787/?id='` con un servidor local que haga lo mismo.
  Las que faltan o se quieran cambiar: Admin → Imágenes, filtros «Sin foto» / «De CardSight» / «Tuyas» (la foto
  subida manda sobre la de CardSight; al quitarla vuelve la de CardSight) (con desplegable de expansión: la subida en lote por número
  solo busca en la expansión elegida, porque los números se repiten entre expansiones).
- Fotos: Admin → Imágenes (`/admin/imagenes`, subida en lote por número "12.jpg") o "Subir imagen" en el detalle.
  `CardImagesService`: bucket PRIVADO `card-images` + tabla `card_images` (migración `*_card_images.sql`; leer con
  cuenta, escribir admin), URL firmadas de 30 días reutilizadas desde localStorage para que el SW las cachee.
  Nunca subir esas imágenes al repo (es público).
- **Pegar y dorsos (03-12-2026)**: en Admin → Imágenes, Ctrl+V (o el botón «Pegar», que lee el portapapeles) sube la
  imagen copiada a la carta marcada (la del ratón o la primera de la lista) y salta a la siguiente. «Detrás (dorso)»
  sube el dorso de cada carta: se guarda como otra imagen con id `<carta>__back` (`BACK_SUFFIX` en
  `card-images.service.ts`, misma tabla y bucket, sin migración); los adaptadores de WWE y Topps NBA lo ponen en
  `Card.imageBack` y la ficha lo enseña al girar la carta (con la carta girada, «Subir dorso»). Si te falta la carta,
  el dorso (propio o genérico) sale en gris como la cara.
- **Fotos horizontales (03-12-2026)**: al subir o pegar, si la foto es más ancha que alta (×1,1) se guarda como
  `<id>.h.webp` (1028 px de ancho) y su URL firmada lleva `#h` (`isLandscapeUrl`); WWE y Topps NBA ponen esa carta en
  `fit: 'contain'` (entera, sobre la misma imagen difuminada) y la ficha/Admin la enseñan sin recortar (también el
  dorso). Al cambiar de orientación se borra el archivo de la otra. Esas cartas llevan `landscape: true` y se ven
  **en horizontal** (`<app-holo-card landscape>`, proporción 88/63) en la ficha, también al girarlas.
- **Delante y detrás (03-12-2026)**: tercer modo de Admin → Imágenes para ir como en TCDB (cara y dorso juntos):
  tras pegar la de delante, lo siguiente es el dorso de la misma carta y después salta a la siguiente. La barra de pegar
  tiene «Delante» / «Detrás» para corregir a mano; «Pendientes» = sin foto propia delante o sin dorso.

### Topps NBA (`adapters/topps-nba`)

- **En pruebas: solo el admin** (`adminOnly` + `gameGuard`), igual que la WWE. Listado público de Topps Chrome
  Basketball 2025-26 (`scripts/data/topps-chrome-nba-2025-26.json`: número, jugador, rookie, equipo, serie) →
  `npx tsx scripts/build-topps-nba.ts` → `assets/data/topps-nba/` (924 cartas: base, rookies, inserts, variaciones,
  case hits y autógrafos de rookies; sin reliquias ni el resto de autógrafos). Sin imágenes: foto subida por el
  admin (Admin → Imágenes tiene selector WWE / NBA · Topps, `PHOTO_GAMES`) o diseño propio `toppsNbaCardArt`
  (colores del equipo). Refractor = holo inverso. Sobre de 8 con hits ajustados (`topps-nba.pack-configs.json`).

### Cómics · Marvel y DC (`adapters/comics`, 03-12-2026; públicos desde la v2, 04-12-2026)

- `npx tsx scripts/ingest-comics.ts`: una carta por número de las series de `scripts/data/comics-sets.ts`
  (59 expansiones, 11.384 cartas, todas con portada): series largas partidas por tramos, continuaciones con varios
  volúmenes (p. ej. Thor 1966 + The Mighty Thor 1989), recopilatorios (Orígenes Marvel, Eventos, Clásicos DC, Edad de
  Oro…) e ids explícitos de Comic Vine cuando el nombre no basta (Batman 2011 = 42721, 2016 = 91273).
- Extras (`scripts/data/comics-extras.ts`, 03-12-2026): **Personajes Marvel** y **Personajes DC** (los 500 con más
  apariciones de cada editorial, con su retrato; rarezas por puesto: Icono top 10, Leyenda top 40, Estrella top 100,
  Protagonista top 180, Secundario top 260, Reparto) y **41 sagas** (arcos `story_arc` de Comic Vine en orden de
  publicación: Primer capítulo, Capítulo, Desenlace y los debuts como en las series). Comic Vine llama a los arcos
  «"Serie" Nombre» y les mete reediciones posteriores: se elige el arco por `search` o `cvId`, y solo entran los
  números de los 3 años siguientes al primero. Sin arco útil en Comic Vine: la trilogía de Galactus, la muerte de
  Gwen Stacy y Días del futuro pasado (2 números). En total, 102 expansiones y 13.828 cartas.
- Fuente: **Comic Vine** (API gratis con cuenta; clave en `.env.local`, nunca en el repo). Condiciones: uso no
  comercial, enlace a Comic Vine donde se enseñen sus datos (la ficha lo lleva), sin usar su marca y como mucho 200
  peticiones por recurso y hora. Las respuestas se guardan en `scripts/.cache/comicvine` (ignorada por git): volver a
  generar no gasta peticiones. Las portadas se enlazan a su CDN (`scale_medium`, 400 px de ancho; la grande,
  `scale_large`); no tienen CORS, así que el sobre usa el color por defecto.
- Rarezas (en español, sin tabla de traducción): Número · Primeros números (#2-#20) · Aniversario (#25, #50…) ·
  Centenario (#100, #200…) · Primer número (#1 en recopilatorios de varias series) · Primera aparición · Debut · Debut estelar · Número 1 · Debut legendario. Las apariciones
  salen de los 2.000 personajes con más apariciones de Comic Vine (`first_appeared_in_issue`, ordenados en local: el
  orden entre páginas de la API no es fiable): top 15 = Debut legendario (Detective #27 y #38), top 100 = Debut
  estelar, top 400 = Debut, el resto = Primera aparición.
- Portadas enteras (`fit: 'contain'`, no tienen forma de carta). La ficha enseña «En este número» (debuts o título de
  la historia) y la fecha de portada, sin el recuadro de precio de mercado. Holo inverso = «foil». Categoría propia
  «Cómics» en la portada.
- Sobres de 6 (4 números, 1 foil y 1 hit) calculados **por expansión**: el script escribe `expansions` en
  `comics.pack-configs.json` con pesos del hit según cuántas cartas hay de cada rareza y cada cuántos sobres debería
  salir una concreta (`PACKS_PER_CARD`). Así el valor en polvo crece siempre con la rareza (`economy:values`).
- Portada de juegos: tríos de `showcase.ts` con portadas de Comic Vine; los de WWE usan imágenes de CardSight.
- Dorsos propios (sin logos): `comics.jpg` y, por editorial, `comics-marvel.jpg` (rojo) y `comics-dc.jpg` (azul) vía
  `backVariant()` (`supertype` = Marvel / DC). Se generan con `python scripts/comics-backs.py`. En la ficha, la cifra
  de «Mercado» pasa a «Portada» (fecha) y la hoja «Te falta» no enseña precio de TCGplayer.

### Anime (`adapters/anime`, 03-12-2026; público desde la v2, 04-12-2026)

- **10-12-2026**: 13 expansiones NUEVAS (2.073 → 3.611 cartas): por género (Acción y shōnen, Fantasía e isekai, Romance
  y shōjo, Comedia y vida cotidiana, Misterio y terror, Ciencia ficción, Mecha, Deportes; serie «Géneros», sin repetir
  series de ninguna otra expansión), por estudio (MAPPA, Kyoto Animation, ufotable, Madhouse) y «Más personajes de
  anime» (puestos 301-600). Las que ya existen NO se regeneran (la rareza va por puesto dentro de la expansión: cambiaría
  la de cartas que alguien tiene); `--rehacer` lo fuerza. AniList deja de paginar con varios géneros en `genre_in` o con
  `format_in` + `genre_not_in`: se pide un género por consulta y se filtra en el script. Hits: como el resto del anime
  (1 cada 300-1.200 sobres, sin hit garantizado ni caja).

- `npx tsx scripts/ingest-anime.ts`: **AniList** (API GraphQL pública, gratis para uso no comercial, sin clave; 30
  peticiones/min, se espera 2,2 s). Caché en `scripts/.cache/anilist` (ignorada por git). Solo obras no adultas.
- 9 expansiones (2.073 cartas): Clásicos de los 70 y 80, Anime de los 90, de los 2000, 2010-2014, 2015-2019, de los
  2020 (series de TV, cortas, ONA y OVA, por popularidad), Películas de anime, Studio Ghibli y Personajes de anime
  (por favoritos). `series`: Series / Películas / Estudios / Personajes.
- Rarezas por puesto de popularidad (cortes del 2 %, 8 %, 20 %, 40 % y 60 % del tamaño): Leyenda (híper) · Fenómeno
  (especial) · Éxito (holo) · Popular (rara) · Destacado (poco común) · Común; **Joya oculta** (ultra) = fuera del top
  40 % con nota media ≥ 84. Personajes: Icono · Ídolo · Estrella · Protagonista · Secundario · Reparto.
- Sobre de 6 por expansión calculado como en los cómics (`PACKS_PER_CARD`): el polvo crece siempre con la rareza.
- Portada = `coverImage` (extraLarge 460×650, casi forma de carta; CORS abierto). Ficha: estudio, estreno, título
  original, episodios, géneros y nota media (personajes: «Aparece en», nombre original, favoritos), con `Card.facts`;
  sin precio de mercado (`noMarket`) y con crédito a AniList. Dorso propio `anime.jpg` (`python scripts/anime-backs.py`).
  Categoría «Anime» en la portada; foil = holo inverso.

### Holo inverso

Versión aparte de una carta: `CollectionEntry.reverseCount` / `collections.reverse_count` (0..count). Los sobres la
suman (`add_cards` con `reverse`), el polvo y los cambios gastan primero copias normales y conservan una inversa
(`dustPlan` en `dust.ts` = mismas reglas que `dust_duplicates` / `trade_move` en SQL); una inversa convertida da ×1,5.
Precios: `prices/<set>.json` (`v: 3`) guarda `r` (precio del holo inverso) y `noReverse` (cartas sin esa versión según
TCGdex `variants.reverse`). En XY/SM TCGdex trae variantes `"generated"` que siempre dicen "sin inverso": ahí no se
guarda `noReverse` y se usan los `reverseFor` del PackConfig. `reverseCheck(file)` lo resume (null = no se sabe). Con él: el sobre no saca inversos de cartas que no
lo tienen (p. ej. 30th), el valor usa `r` para las copias inversas y la colección muestra el **set maestro**
(cartas + inversos existentes). En la colección: marca "INV ×N" con brillo; en el detalle, Normal / Holo inverso.

### Juegos ocultos en la v2 (03-12-2026)

Fútbol (`football`) y NBA (`nba`) eran de pruebas: desde la v2 van con `adminOnly`, como Topps NBA (WWE se abre recortada, ver arriba). Las cartas
que ya tenga cada jugador siguen en su colección (no se borra nada), pero `isHiddenGame()` (`core/data/games.ts`) las
saca de «Seguir» en la portada, de «Tus expansiones recientes» en la tienda, del inventario y del mercadillo; tampoco
cuentan para el ranking (`POINT_GAMES`) ni salen en los selectores de juego. Para volver a abrirlos, quita `adminOnly`.

**CardSight AI** (`api.cardsight.ai`, clave en `.env.local` como `CARDSIGHT_API_KEY`, nunca en el repo): probado el
03-12-2026 para WWE. Tiene 243 ediciones de lucha (Topps Chrome WWE 2025: 33 colecciones, base de 300 cartas con 31
paralelos numerados /1…/249), pero sus condiciones prohíben copiar el catálogo a una base de datos propia, las imágenes
son miniaturas de 160×225 con marca y no hay rarezas ni probabilidades (solo `numberedTo` de los paralelos). Plan gratis:
750 llamadas al mes, 4 por segundo.

### Videojuegos (prototipo, solo admin, 06-12-2026)

- **10-12-2026**: 7 expansiones NUEVAS solo con relleno de SteamSpy (2.289 → 2.832 cartas): Strategy Masters, Sim &
  Build, Action & Adventure, Survival & Crafting, Roguelikes & Platformers, Puzzles & Stories y Online, Sci-Fi & Sports.
  Las que ya existen NO se regeneran (`--rehacer` lo fuerza) y sus juegos (también los de consolas) no se repiten. En
  las nuevas solo entran juegos con ≥2.500 reseñas positivas (`MIN_POSITIVE`; sin eso la mitad eran desconocidos) y
  `SKIP_FILL` saca los que no son del tema, los de contenido adulto y los que no son juegos.

- `npx tsx scripts/ingest-videojuegos.ts`: API pública de la tienda de Steam (`appdetails`, en español, sin clave; ~200
  peticiones/5 min; caché en `scripts/.cache/steam`). 6 expansiones temáticas de hasta 100 juegos (`GAMES_PER_EXPANSION`, 07-12-2026; antes 60; nombres en inglés): Open Worlds,
  Indie Legends, Horror Nights, Legendary Shooters, Epic RPGs, Party & Racing. 15 fijos a mano por expansión
  (`EXPANSIONS`, con su id de Steam) y el resto de relleno con SteamSpy (`request=tag`, los más valorados con la etiqueta;
  vale si la etiqueta está en su top 5 o por género de Steam; caché `scripts/.cache/steam/spy`). El relleno descarta lo
  que no es juego, contenido adulto (descriptores 3/4), programas (géneros de software), bandas sonoras/demos/POSTAL,
  sin carátula vertical y otra versión del mismo juego (`baseName`: «GTA V Legacy» = «Enhanced»).
- De Steam: carátula vertical `library_600x900(_2x).jpg` (imagen de la carta), primera captura, `logo.png`
  transparente, año, estudio (`typeLine`), géneros, Metacritic, recomendaciones y descripción («De qué va»).
- Ediciones (rarezas) según el puesto de fama del juego en su expansión (`scripts/videojuegos-editions.ts`, igual en
  Steam y consolas; 07-12-2026, antes las 4 primeras iban en todos y repetían carátula: 160 cartas con 40 imágenes):
  puestos 1-12 Edición estándar (común) + Edición Deluxe (rara), 1-8 también Arte completo (ultra), 1-3 Steelbook
  (especial), 1 Edición coleccionista (hiper); 13-40 solo Edición reserva (poco común); 41-100 solo Edición estándar.
  100 juegos → 124 cartas por expansión. Número `01-E/R/D/A/S/C`. Sobre «Sobre de videojuegos (5)».
- `Card.videogame` ({finish, logo, art, score}) → `<app-game-card>` (`shared/components/game-card`): estándar = carátula
  con nota de Metacritic y franja año·estudio; reserva = marco tornasolado y cinta; Deluxe = marco negro con filo dorado
  y placa con el logo; arte completo = la captura a toda la carta con el logo grande; Steelbook = metal cepillado, arte
  grabado y logo en relieve; coleccionista = marco de oro, sello y Nº. Se usa dentro de `app-holo-card` (que pone el
  brillo de la rareza encima), en la rejilla de Colección y en Inspeccionar; las miniaturas usan la carátula.
- Revelado (08-12-2026): las que salen boca abajo son su caja **precintada** (`sealed`: misma consola, con el dorso del
  juego de carátula, film de plástico, «Videojuegos» en el lomo y sin título, nota ni edición: `finish` pasa a
  `standard`), no un dorso de carta. Con una caja delante, las de debajo no se ven (`.stack.has-box`; asomaban por los
  lados). Los efectos de rareza van con `app-rarity-fx [box]`: se encogen a la caja (~76 %) y sin las capas con forma
  de carta (filo, contorno, barridos recortados), que dejaban un rectángulo de carta detrás.
- Ficha (08-12-2026): la caja es un cubo 3D de verdad al girarla (`.flip.is-solid`: una sola caja, sin cara de atrás;
  `preserve-3d` en toda la cadena y sin `filter`/`isolation` en `.holo__face`, que la aplanaban). El gris de «Te falta»
  lo pinta cada cara de la caja (`--case-filter`). Sin perspectivas anidadas (`--box-persp: none` y la carta sin
  `perspective`): con dos, la caja se aplanaba y de espaldas se veía la portada en espejo. Igual en Inspeccionar.
- En la ficha la caja no lleva el brillo de carta (`.stage__glare`). Se probó abrir los videojuegos directamente en
  Inspeccionar y se quitó (el usuario, 08-12: con el 3D arreglado la ficha ya se ve bien).
- Caja con la forma de su foto (08-12): si la carátula es la caja real (`boxArt`), `app-game-card` mide la imagen y pone
  `--w`/`--h` en el host (cabe en 88×104 cqw; caché `RATIOS` por URL). Las de SNES y N64 eran apaisadas y en la caja
  vertical de la consola se recortaban («UPER IO KART»). Apaisadas (`.is-wide`, y N64): trasera con 2 líneas de texto.
- Inspeccionar gira las cajas entera (`ryMax` infinito, pivote en el centro, sin desplazar la sombra); las cartas siguen
  con ±70°.
- Inspeccionar en gris si no la tienes (`count` 0, cualquier juego): el filtro va en `.scene`, que es plana.
- Caja 3D (`boxed`, en `app-holo-card` con `highRes` —revelado, ficha— y en Inspeccionar con `still`): la carátula como
  un juego físico, un cubo CSS (`preserve-3d`) con portada (banda de la edición + funda de plástico), lomo con el título,
  canto, tapas y contraportada (captura, sinopsis, nota y código de barras). Se balancea sola (`case-sway`) salvo en
  Inspeccionar, que la gira el dedo. La caja es la de su consola (`videogame.platform`, `core/data/platforms.ts`: 28
  consolas, de NES a PS5/Series y Switch, Game Boy, DS, PSP, Vita, SEGA y PC). Los de Steam no traen consola: una de la
  época del juego (`boxPlatform`: año + id, la misma en todas sus ediciones). Cada una con su forma (DVD, Blu-ray, cartón
  de cartucho NES/SNES/N64/Game Boy, CD apaisado de PS1/Dreamcast, estuche de DS, UMD de PSP, bisagra de SEGA), colores
  y el logo oficial en la franja y el lomo (`public/platforms/<id>.svg`, de Wikimedia Commons con
  `npx tsx scripts/fetch-platform-logos.ts`; tono con `--logo-filter`). Si la carátula ya es la caja de verdad
  (`boxArt`, las de Wikipedia) no lleva franja encima. Steelbook: metálica; coleccionista: más gruesa con cantos dorados.
- **Consolas** (`npx tsx scripts/ingest-videojuegos-consolas.ts`, después del de Steam; caché `scripts/.cache/wiki`): 13
  expansiones (serie «Consolas», nombres en inglés: Nintendo Classics, N64 & GameCube, Game Boy, Nintendo DS & 3DS, Wii &
  Wii U, Nintendo Switch, SEGA, PlayStation 1-5 & PSP, Xbox…) de hasta 100 juegos (las de PS4/5 y Xbox One/Series
  se quedan en 65-77: no hay más con carátula y datos). Wikidata (SPARQL): los juegos de cada consola por nº de Wikipedias (fama),
  ×1,6 si es exclusivo, solo los que salieron en su vida (año ≥ lanzamiento: fuera la Consola Virtual), máx. 2 por saga,
  sin repetir los de Steam; estudio, género, Metacritic y logo (Commons). Wikipedia: carátula de la ficha inglesa
  (`pageimages`, `pilicense=any`, ~250 px) y resumen de la española. Wikimedia corta las ráfagas (429): esperas de 2,5 s y
  reintentos de 30 s. El de Steam conserva las expansiones «Consolas» de `sets.json`.
  Dorso `public/backs/videojuegos.jpg` (generado con PIL); en la ficha NO se usa: al girarla (botón, F o arrastrando)
  se ve la misma caja por detrás (`app-holo-card backSide` → `app-game-card [back]`, `case-sway-back`), porque la caja
  3D se aplana dentro de `holo__face` y la cara de atrás de la ficha es otro elemento (07-12-2026). La contraportada
  lleva el logo de la consola en una placa con el color de la franja (las carátulas de Wikipedia no tienen franja).

### Cine (prototipo, solo admin, 09-12-2026)

- **10-12-2026, ampliación ESTABLE**: de 60 a 150 películas por expansión (480 → 1.055 películas, 608 → 1.311 cartas).
  `ingest-cine.ts` ya no regenera lo que hay: lee `cards/<exp>.json`, deja esas cartas tal cual (ediciones, número y
  expansión: la gente ya las tiene) y añade detrás las nuevas, numeradas a continuación, con sus propias ediciones por
  fama entre ellas (`cineEditions`). Ninguna expansión le quita películas a otra. Las nuevas necesitan un mínimo de
  Wikipedias (`MIN_SITELINKS`); `SKIP_IN` saca por id de Wikidata las que no son del género en UNA expansión (secuelas
  directas a vídeo, coproducciones argentinas o mexicanas en Cine español…) y `NAME_BY_QID` arregla títulos mal leídos.
  Tras ingerir: `npm run data:shared` y `npm run economy:values` (+ aplicar `supabase/card-values.sql`, con permiso).

- `npx tsx scripts/ingest-cine.ts` (caché `scripts/.cache/wiki`): Wikidata (SPARQL, sin clave) y Wikipedia, como las
  consolas de Videojuegos. 8 expansiones de hasta 60 películas, en este orden de reparto (cada película en la primera
  que la pide): **Ganadoras del Óscar** (mejor película), **Animación** (P31 película animada / animada por ordenador /
  anime), **Ciencia ficción** (Matrix va aquí aunque Wikidata la llame de superhéroes), **Superhéroes**, **Noches de
  terror**, **Acción y aventura**, **Cine español** (de España, en español o catalán y sin inglés) y **Clásicos de
  Hollywood** (nominadas a mejor película antes de 1975; con el filtro por año y país la consulta caía por tiempo).
  Fama = nº de Wikipedias (+5 % por Óscar, máx. +50 %); máx. 3 por saga; fuera la animación en las que no son de
  animación (se colaba por género). `SKIP` (título de la Wikipedia inglesa sin el paréntesis): recopilatorios,
  secuelas directas a vídeo y las que Wikidata mete en un género que no es el suyo.
- Póster: imagen de la ficha inglesa (`pageimages`, vertical 1,2–1,75; no fotogramas ni logos). Nombre: el de España
  si la primera frase de la ficha española lo dice («titulada X en España», `spainTitle`), si no el título de la ficha
  española (algunas se quedan en inglés: así las titula esa Wikipedia). Director (`typeLine`), reparto (los 3 actores
  con más Wikipedias), géneros, duración, Rotten Tomatoes (o Metacritic), nº de Óscar y «De qué va».
- Ediciones según la fama en la expansión (`cineEditions`): puestos 1-8 Blu-ray + 4K Ultra HD (1-5 también Arte
  completo; 1-2 Steelbook; 1 coleccionista), 9-25 Edición especial, 26-60 Blu-ray. 60 películas → 76 cartas.
  Número `NN-B/E/K/A/S/C` (orden por año, como una estantería). Sobre «Sobre de cine (5)» (`cine.pack-configs.json`).
- Se dibuja con `<app-game-card>` (`videogame.kind = 'movie'`, `platform` `bluray` o `uhd`): misma caja 3D que los
  videojuegos (ficha, revelado precintado, Inspeccionar, efectos de rareza) pero con estuche de Blu-ray azul
  translúcido o negro de 4K: franja con el disco y «Blu-ray Disc» / «4K Ultra HD» plateado, lomo con «BD»/«4K», canto
  con pestañas, brillo de plástico, medalla dorada de Óscar en la portada y en la trasera especificaciones (1080p /
  2160p, HDR, Dolby Atmos, minutos), nota en % y Óscar. Sin franja de consola ni logos de marcas.
- Dorso `public/backs/cine.jpg` (`python scripts/cine-back.py <raíz del repo>`, PIL). Fuera de tasación (`grading-config`)
  y sin mercado en la ficha. Categoría «Cine» en Juegos.

### LEGO (colección, solo admin, 08-12-2026; montaje en `features/bloques`, ruta `/montar/:set`)

- **Pasos (10-12-2026)**: ningún paso pasa de ~20 piezas. Muchos `.mpd` de OMR traen pocos `0 STEP` (TIE Interceptor:
  647 de 694 piezas en el último de 9) o ninguno (36 de 182 modelos tenían algún paso de más de 40). Los pasos de más de
  40 piezas se parten de abajo arriba (`splitBigSteps`) y los inventados ya no tienen tope de 30 (la Estrella de la
  Muerte II, 3.457 piezas, iba a ~115 por paso; ahora 173 pasos). El progreso se guarda por pieza: no se pierde.

- Colección como cualquier otra: juego `lego` (categoría «Juguetes», `adminOnly`, placa roja propia en la tarjeta de
  Juegos), `LegoAdapter` (TCGCSV). `npx tsx scripts/generate-bloques.ts` genera `src/assets/data/lego/` (una expansión
  por tema grande, 11 en total y 182 sets / 1.401 bolsas: **Star Wars clásico** 34, **Star Wars · Nuevas eras** 31,
  **Star Wars · Coleccionista** (UCS) 16, **Arquitectura** 37, **Skylines** 11, **Castillo** 26, **Piratas** 7,
  **Harry Potter** 7, **El Señor de los Anillos** 5, **Ciudad** 6, **Espacio clásico** 2), el SVG de cada bolsa en
  `public/bloques/bolsas/` y la bolsa cerrada genérica `bolsa.svg`. Cada set se reparte en bolsas = «cartas»
  (`Card.bloques`: set, bolsa n de m, piezas, tema, archivo `.mpd`): `bagCount` ~15 piezas por bolsa hasta 6 y los
  grandes una más cada ~120 piezas (máx. 12); la rareza va por tamaño (`bagRarity`: ≥1000 Mítica, ≥200 Ultra rara,
  ≥100 Holo, ≥55 Rara, ≥35 Poco común). Sobre `lego-sobre` de 3 bolsas (`lego.pack-configs.json`). Valores de polvo y
  tienda en `scripts/economy-games.ts` → `card-values.sql`.
- Modelos: los 16 primeros, de los ejemplos de three.js r171 (`FIRST_SETS` en el generador); los otros 166, del
  **LDraw OMR** (library.ldraw.org/omr, bajados con OK el 08-12-2026; lista en `scripts/data/lego-omr.json`, autores en
  `public/bloques/omr/CREDITOS.txt`). Todos CC BY 2.0. El más grande, el Halcón Milenario UCS 10179 (5.228 piezas;
  tarda ~30 s en cargar en el visor). Las piezas son las que cuenta el visor (`viewer.pieces`). El AT-ST UCS sigue en
  Star Wars clásico (las entradas de colección guardan la expansión). Nombres en español; los repetidos llevan el año.
- **Ficheros**: cada modelo va empaquetado (LDConfig + modelo + todas sus piezas, referenciadas como `parts/x.dat` /
  `p/x.dat`) y comprimido con gzip (`*.mpd.gz`, 28 MB los 182 frente a 163 MB sin comprimir). `bloques-viewer.ts`
  (`modelText`) los descomprime con `DecompressionStream` (si el servidor ya lo entrega descomprimido, lo lee tal
  cual) y `LDrawLoader.parse` (r171: `parse(text, onLoad, onError)`; los tipos piden un `path` que no existe).
  **Trampa**: las piezas incrustadas con el nombre suelto (`0 FILE 3001.dat`, como vienen del OMR) hacen que el
  loader reutilice el mismo objeto y las repetidas desaparezcan; hay que sacarlas de la biblioteca con su ruta.
- **Fotos**: `public/bloques/fotos/<set>.webp` (320 px, 2 MB todas), hechas al generar los datos con Chrome sin
  interfaz (mismo encuadre que el visor) y servidas como imagen (`BloquesInfo.photo`, `loading="lazy"`); ya no se
  renderizan en el dispositivo (con 182 sets no cabían en `localStorage`). Proceso para añadir más: bajar el modelo
  del OMR (`/webgl/omr/<modelId>` devuelve el `.mpd` en base64), empaquetarlo con la biblioteca completa de piezas
  (complete.zip), comprimirlo, fotografiarlo y añadir su línea a `lego-omr.json`.
- **Portada** (09-12-2026): el abanico de «Mis juegos» y el icono del juego usan cajas de set hechas con la foto del
  modelo montado (`public/bloques/escaparate/*.webp`, 420×588; `python scripts/generate-lego-showcase.py`, Pillow y
  las fuentes de `@fontsource`): Castillo del rey, Halcón Milenario UCS y Barracuda. Las bolsas sueltas quedaban feas.
- **Inventario**: las bolsas no salen (ni en los contadores ni en «Todo el juego»; `NOT_IN_INVENTORY` en
  `inventory.page.ts`): se montan, no se cambian ni se venden. Siguen en la colección de cada expansión.
- Las bolsas se pintan como bolsas, no como cartas: `<app-holo-card>` con `is-bag` (sin marco, brillo ni reflejo), la
  rejilla de la colección con `.cell.bag`, el sobre con la bolsa cerrada de portada (`coverCard` → `LEGO_CLOSED_BAG`)
  y asomando al rasgar (`peekImage` de `<app-booster-pack>`), y en el revelado las bolsas boca abajo son la cerrada genérica «Sorpresa» (opaca: antes era la misma bolsa al 75 % y
  se transparentaba y destripaba la siguiente).
- Con todas las bolsas de un set (`core/data/lego.ts`: `legoSets`, `bagProgress`) se desbloquea `/montar/<set>`; sin
  ellas se ve el modelo entero girando, las bolsas que faltan y «Abrir sobres de LEGO». La ficha de cada bolsa enlaza
  al montaje («Tus bolsas x/y»), sin mercado y con el crédito de LDraw. Misión «Junta las bolsas de <set>» por set
  (`lego:<juego>:<set>`), con atajo «Montar <set>» al completarla.
- **Vitrina** (`/vitrina`, menú lateral, de momento solo admin; rediseñada el 08-12-2026): cabecera con montados,
  piezas colocadas y en marcha; **Montados** en vitrinas iluminadas (foto real, pedestal del color de la rareza,
  récord; abre el visor 3D); **En marcha** (listos en amarillo `--fit`, a medias en azul `--accent-2`, en silueta) y
  **Por conseguir** en cuadrícula de siluetas con chips por tema, lo más cerca de completar primero (`shelfState`).
  Pensada para que entren más cosas además de LEGO. Fotos estáticas (ver «Fotos»).
- Portada del sobre y de cada expansión: una placa de tacos del color del tema (`public/bloques/sobres/<exp>.svg`,
  `legoCover`); también en «Seguir» de Juegos. Al rasgar asoman bolsas «Sorpresa» (`bolsa.svg`).
- Sin spoilers ni montaje automático (08-12-2026, a petición del usuario): solo «Montarlo yo» (se quitó «Ver
  montaje»); un set sin todas sus bolsas se ve en silueta en `/montar/<set>`, y en la Vitrina todo lo no montado sale
  en silueta (la foto de verdad, al montarlo).
- **Sets listos para montar** (`shared/components/lego-sets`, `legoSetStatus`, `setsCompletedBy`): tira con foto,
  bolsas y acceso directo en la colección de cada expansión (todos sus sets, primero los listos) y al terminar un
  sobre («¡Ya puedes montarlo!» con los sets que ese sobre completa). Ya no sale en Juegos (en el móvil tapaba los
  juegos). Listos en amarillo, a medias en azul con las piezas colocadas («Seguir · 20/61»). En el ordenador, flechas
  para desplazarla (`:host { min-width: 0 }`: si no, la fila crece con la rejilla y no hay nada que desplazar).
- El botón de volver de `/montar/<set>` vuelve a la página de la que vienes (`Location.back()` si hay historial en la
  app); por enlace directo, a la colección de su expansión.
- `/bloques` redirige a `/vitrina`.

#### Montaje en 3D (prueba técnica del 08-12-2026)

- three.js (`three` 0.171, solo con `import()` dinámico en `bloques-viewer.ts`) + `LDrawLoader`: modelos LDraw
  empaquetados (`public/bloques/*.mpd.gz` y `omr/*.mpd.gz`, con las piezas y los colores dentro; de los ejemplos de three.js r171, LDraw.org
  CC BY 2.0, licencia en `public/bloques/LICENCIA-LDraw-CC-BY.txt`). Sets: caza estelar mini 30051 (28 pasos), camión
  radar 889 y faro 30023.
- Pasos: los `0 STEP` del modelo (`userData.buildingStep` de cada pieza); si no trae, `syntheticSteps` los inventa por
  altura (de abajo arriba, ~1 cada 6 piezas). Las piezas del paso nuevo caen desde arriba. Sin aristas negras.
- **Montarlo yo**: cada pieza tiene su silueta (clon con material translúcido) y su tipo (archivo + color: dos iguales
  valen para cualquiera de sus huecos). La bandeja (`tray()`) agrupa las del paso con miniatura (renderer aparte,
  `toDataURL`). Arrastras con pointer events desde la bandeja; `tryPlace` proyecta el centro de cada hueco libre de ese
  tipo a la pantalla y encaja si está a menos de `snapRadius` (10 % del lado corto, mín. 48 px). Intro coloca la pieza
  sola (teclado). Cronómetro desde la primera pieza y «¡Montado!» al final.
- Pieza en la mano (08-12-2026): `grab` clona la pieza con su orientación final en un pivote que sigue al dedo
  (`moveHand`: rayo contra el plano horizontal de su hueco) y sale girada (`startYaw`, ≥40° de un giro bueno). Si la
  sueltas cerca pero mal girada (`release` → `orient`), se queda encima del hueco; `rotateHand` (botones ±15°, rueda,
  Q/E) la encaja al entrar en ±14° (`YAW_TOLERANCE`). Simetrías de cada tipo (`symmetriesOf`): se giran sus vértices
  90/180/270° y si el 95 % cae sobre otro vértice, ese giro también vale.
- Montajes en la cuenta (08-12-2026, `core/data/lego-builds.ts` + `lego-builds.service.ts`, tabla `lego_builds`,
  migración `20261217000000_lego_builds.sql`): por set, mejor tiempo, veces terminado y el «a medias»
  ({placed: índices, ms}). Se guarda en `localStorage` `tb-lego-builds-v1` (demo: `tb-demo-lego-builds-v1`) y, con
  cuenta, se sube con un upsert cada 2,5 s (al terminar, al momento; y al ocultar la pestaña). Al entrar se junta con
  la cuenta (`mergeBuild`: tiempo más bajo, más montajes, el «a medias» del cambio más reciente). Las claves viejas
  `tb-bloques-<set>` / `tb-bloques-best-<set>` se pasan solas la primera vez. Sin la tabla (`knownMissing`) se queda
  solo en el dispositivo. «Seguir montando» restaura el «a medias» (`restore`).
- Trofeos de montaje (`achievements.ts`, solo si LEGO está a la vista): «Constructor» (sets distintos, 1→180),
  «Manitas» (piezas de sets terminados, 100→50.000), «Maestro de obras» (montajes contando repes, 1→500), «Obra
  maestra» (un set de 1.000+ piezas) y «Manos rápidas» (200+ piezas en menos de 10 min). `buildStats()`.
- Misiones de montaje (`missions.ts`): con todas las bolsas de un set, «Monta <set>» (`lego-build:<juego>:<set>`,
  premio ~1,5 de polvo por pieza, 100–3.000) y la escalera «Monta tu primer set / N sets distintos»
  (`lego-built:<juego>:<n>`, 1→180, `missionReward(n·150)`).
- Diseño de Claude Design aplicado (08-12-2026, `docs/rediseno/bloques-handoff.md`): pantalla a todo el alto
  (cabecera con cronómetro, barra de pasos, escenario, bandeja fija; en el ordenador, lateral con paso, bandeja y
  atajos). Siluetas con contorno discontinuo perla y, la de la pieza en la mano, en `--fit`. Bandeja con nombre en
  español (`bloques-labels.ts`: «Placa 2×4 · azul» desde la cabecera de cada pieza del `.mpd` y el LDConfig) y estados
  normal / en la mano / puesta. Panel de giro con rueda (`wheelTicks`: marca cada 15° = 16 px, la del sentido bueno
  en amarillo con su franja de ±14°; `input range` para teclado). «¿Dónde va?» (H) con «Aquí va» que sigue a la
  silueta (`spot`), avisos «¡Encaja! +1» y «Ahí no va», sello «Montado» y récord nuevo/anterior. Ver montaje con
  velocidad, cámara que gira sola y «En este paso».
- Más sets: ver «Ficheros» y «Fotos» arriba; listas de piezas e imágenes en Rebrickable (pide clave). Prompt de diseño: `docs/rediseno/prompts-claude-design-bloques.md`.

### Vinilos (prototipo, solo admin, 06-12-2026)

- **10-12-2026, ampliación ESTABLE** (1.843 → 4.397 vinilos): `ALBUMS_PER_ARTIST = 8` y 8 artistas nuevos por género;
  además 24 de reguetón (Latino: 192 → 336 discos) y 20 de rap español (Urbano español: 127 → 236). `ingest-vinyl.ts`
  ya no regenera: deja las cartas que hay tal cual (la gente las tiene) y añade detrás las nuevas con sus propias
  ediciones por fama entre ellas (`vinylEditions`), sin repetir disco ni portada. Para meter más artistas, se añaden a
  su género y se vuelve a lanzar: solo baja lo que falta. Tras ingerir: `data:shared` y `economy:values` (+ SQL, con permiso).

- `npx tsx scripts/ingest-vinyl.ts`: API pública de Deezer (sin clave; caché en `scripts/.cache/deezer`). Cada **género**
  es una expansión (07-12-2026; antes una por artista, con pocos discos y la misma portada en 4-6 acabados): 10 géneros
  (`GENRES`, serie «Géneros»: Pop, Rock clásico, Rock alternativo e indie, Metal, Hip-hop y rap, Latino y reguetón,
  Música española, Electrónica, R&B y soul, Jazz, blues y reggae) de 14-22 artistas con sus 5 discos (`ALBUMS_PER_ARTIST`):
  841 discos, 1.081 vinilos. Artistas de `ARTISTS`: su lista de discos con el año ORIGINAL a mano (Deezer da el de la
  reedición); el resto, sus álbumes de estudio (fuera directos, recopilatorios, remezclas… con `NOT_STUDIO`), con el año
  más antiguo de las versiones con la misma portada. Sin repetir disco ni portada entre géneros. `ICONIC`: los
  imprescindibles (Thriller, Abbey Road, Nevermind, El Mal Querer…) entran siempre y van primero en las rarezas, porque
  los fans de Deezer premian reediciones y discos recientes. De Deezer: portada, canciones, sello, género, fans y la
  canción más escuchada del disco («Canción estrella»).
- Su fragmento de 30 s sale de la búsqueda de iTunes (enlaces estables; los de Deezer caducan; `HIT` elige a mano el éxito donde Deezer no acierta), ~20 búsquedas/min, caché
  en `scripts/.cache/itunes`. Se guarda en `vinyl.track`/`vinyl.preview`: suena ~12 s al revelarlo
  (`FeedbackService.song`, respeta el sonido; reveal-stack: la que queda delante boca arriba, también las comunes; fan-reveal) y la ficha tiene «Escuchar «canción»».
- Ediciones (rarezas) según el puesto de fama del disco en su género (`vinylEditions`): puestos 1-12 Vinilo negro
  (común) + Vinilo transparente (rara), 1-8 también Con dibujo (ultra), 1-3 Disco de oro (especial), 1 Firmado (hiper);
  13-36 solo Vinilo de color (poco común); el resto solo Vinilo negro. Número `01-N/C/T/D/O/F`. Sobre «Caja de vinilos (5)» en `vinilos.pack-configs.json`.
- `Card.vinyl` ({finish, color, track, preview}) → `<app-vinyl>` (`shared/components/vinyl`): NO parece una carta: funda
  cuadrada con la portada abajo y el disco asomando por arriba (cabe en el hueco 5:7; al revelar sale de la funda y
  gira). Portada de etiqueta (con dibujo/firmado: en todo el disco; firmado lleva la firma en la funda, oro una
  pegatina). `app-holo-card` y las celdas de Colección quitan su marco con `.is-vinyl` / `:has(app-vinyl)`; Inspeccionar (`app-inspeccion`) también pinta el vinilo. Se usa en `app-holo-card` (revelado, ficha, inventario,
  mercadillo; gira con `highRes`) y en la rejilla de Colección. Las miniaturas (Buscador, Social, cambios, duelos,
  mercadillo, tira del revelado) usan `<app-vinyl mini class="…">` si `rareza | isVinyl`: la clase de quien la usa pone
  el tamaño. Las cartas ligeras (feed, cambios) no traen `vinyl`: `vinylOf()` (`core/data/vinyl.ts`) saca el acabado
  de la rareza y el color del id (`vin-<álbum>-<acabado>`). Dorso `public/backs/vinilos.jpg`, salvo en la ficha: al
  girarla se ve la contraportada de la funda (`<app-vinyl [back]>`: artista, disco, canción estrella, año, canciones,
  sello, género y código de barras; 07-12-2026).
- **08-12-2026**: 7 géneros nuevos AL FINAL de `GENRES` (La Movida y pop-rock español, Flamenco y rumba, Urbano
  español, K-pop —acepta EP: `eps`—, Disco y funk, Country y folk, Punk y pop punk). Añadir artistas a un género que
  ya existe reordena su fama y cambia qué disco tiene cada acabado (los vinilos que tenga alguien se quedarían sin
  ficha): para crecer, géneros nuevos al final. Canción: si iTunes no encuentra la canción estrella por «artista
  canción», se busca por «artista disco» y se coge esa u otra del disco (antes 34 discos se quedaban sin canción).
  Ficha e Inspeccionar llevan «Escúchalo en» Spotify, YouTube y Apple Music (`musicLinks` en `core/data/vinyl.ts`,
  `<app-music-links>`): búsquedas, sin API ni claves; en el móvil abren la app.
- Otras fuentes vistas: iTunes (portadas y fragmentos de 30 s estables, CORS abierto), MusicBrainz + Cover Art Archive
  (ediciones reales, 1 petición/s), Discogs (colores reales de cada edición, pide cuenta y clave).

### Cartas en varias expansiones (09-12-2026)

Hay cartas con el mismo id en dos expansiones (19 reimpresiones de One Piece, 565 jugadores de fútbol en dos ligas). La
colección guarda cada carta una vez, con una sola expansión: dentro de la expansión cuenta en las dos (se busca por id),
pero el % de fuera contaba solo en una (un usuario con EB-01 al 100 % veía 98 % en la lista). `npm run data:shared`
genera `core/collection/shared-card-ids.json`; `expansionsOf()` la usa en `uniqueByExpansion` y en las misiones, y
`uniqueTotal()` quita las repetidas del total de cada juego (portada, perfil, ranking). **Lánzalo tras cada ingesta.**
El ranking por expansión de Social viene del servidor (`expansion_id` guardado) y sigue contando cada una en una sola.

