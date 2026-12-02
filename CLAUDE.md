# CLAUDE.md

Guía para trabajar en **TCG Booster**: PWA Angular 20 para abrir sobres virtuales de TCG y coleccionar cartas.

**Sesión nueva / otra cuenta de Claude:** lee primero `docs/traspaso.md` (reglas de trabajo y estado) y `docs/pendientes.md`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm start` | `ng serve` (http://localhost:4200) |
| `npm run build` | Build de producción. **Debe pasar antes de cada commit.** |
| `npm run test:ci` | Tests en Chrome headless (usa `CHROME_BIN` o `/opt/pw-browsers/chromium`) |
| `npm run ingest:pokemon` | Ingesta reanudable desde TCGdex (`--only=a,b`, `--force`, `--source=pokemontcg` para la fuente antigua) |
| `npm run sim:completion` | Simula cuántos sobres hacen falta para completar cada expansión (`--trials`, `--only`, `--out`) → `docs/completion-*.md` |
| `npm run ingest:one-piece` | Ingesta de One Piece desde optcgapi.com (23 expansiones, ~3.700 cartas; `--only`, `--force`) |
| `npm run prices:pokemon` | Precios de Cardmarket (EUR) desde TCGdex → `assets/data/pokemon/prices/<set>.json` (reanudable, `--only`, `--max-age=7`; ~40 min completo) |
| `npx tsx scripts/fix-pokemon-categories.ts` | Corrige `supertype` (Entrenador/Energía) en las cartas ya descargadas (2 peticiones) |
| `npx tsx scripts/ingest-sports.ts --sport=football\|nba` | Fútbol (6 ligas) y NBA por temporada desde Wikidata + fotos libres de Commons |
| `npx tsx scripts/prices-tcgcsv.ts` | Precios de mercado (TCGplayer, en € aprox. ×0,9) de todos los juegos de TCGCSV → `assets/data/<juego>/prices/` (`--game=`) |
| `npx tsx scripts/build-top-prices.ts` | Las 20 más caras de cada juego (sin promos ni trofeos) → `assets/data/<juego>/prices/top.json` (buscador). Sin red: relánzalo tras cualquier script de precios |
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
| `npx tsc -p scripts/tsconfig.json` | Type-check de los scripts de Node |

## Stack y convenciones

- Angular 20: componentes standalone, `ChangeDetectionStrategy.OnPush`, signals (`signal`, `computed`, `input`, `output`, `resource`), control flow nuevo (`@if`, `@for`, `@switch`). Sin NgModules.
- Parámetros de ruta como `input()` (`withComponentInputBinding`). Todas las páginas con lazy loading.
- SCSS, mobile-first, tema oscuro. Dirección visual **"Bóveda nocturna"**: UI neutra (tinta + perla) y el color
  reservado a las rarezas. Tokens en `src/styles.scss` (`--bg*`, `--text*`, `--accent` perla, `--accent-2` foco,
  `--complete`, `--tier-*`, `--tier-special-fill`/`--tier-hyper-fill`, `--font-*`, `--dur-*`).
  Desplegables: nunca `<select>` nativo; usa `<app-dropdown>` (`shared/components/dropdown`: `options` {value,label}, `value`,
  `label` accesible, `(changed)`; lista fija con teclado, se cierra al tocar fuera o hacer scroll).
  Cualquier elemento con `data-tier` recibe `--tier` (color) y `--tier-fill` (relleno): úsalos en vez de repetir
  un selector por rareza. Clases globales: `.btn(--primary|--ghost|--danger)`, `.chip(.active, __dot)`,
  `.chip-row`, `.badge(--new|--complete|--active)`, `.eyebrow`, `.display`, `.num`, `.skeleton`, `.empty-state`.
- Fuentes autoalojadas con `@fontsource` (Unbounded títulos, Inter texto, JetBrains Mono números), declaradas en
  `angular.json > styles`. Sin peticiones a Google Fonts (la PWA funciona offline).
- Navegación (rediseño v2, `app.ts`, `navItems`): una lista de secciones, cada una con `group` (Jugar / Comunidad /
  Progreso / Más), `tab` (pestaña del móvil y su orden), `badge`/`tag` (contadores: cambios por responder, "Nivel" si
  hay premios del pase) y `action` (Cerrar sesión / Salir de la demo). Para añadir una sección basta con añadirla ahí.
  - Móvil: 4 pestañas abajo (Juegos · Inventario · Social · Perfil; sin cuenta, Pase en lugar de Social). En las
    pantallas principales (rutas con `data.main`, que es el título) sale una barra arriba (`.topbar`: botón de menú,
    sección y polvo). El menú (`.drawer`, 304 px, desde la izquierda; Esc o tocar fuera lo cierra) lleva cabecera con
    avatar y anillo del progreso del pase, título · nivel, polvo y racha (días seguidos de la temporada,
    `SeasonService.activeDays`) y los grupos.
  - Escritorio (≥1024 px): carril FIJO de 240 px (`--rail-w`) con los grupos y el usuario abajo; sin barra ni menú.
  - El carril y las barras se ocultan en `/…/open` y en el login (`immersive`).
  - Rutas nuevas: `/perfil` (antes `/stats`, que redirige), `/inventario` (ver Inventario) y `/ajustes` (el mismo
    `StatsPage` con `data.section = 'ajustes'`: baja a su bloque de ajustes). Cambios y Duelos son `/social?tab=cambios|duelos`.
  - **Perfil (fase 11, `features/stats`)**: ficha de jugador (avatar con el anillo del pase y su nivel, título del pase,
    puesto por cartas distintas —`social_leaderboard`, solo con cuenta—, medallas, racha y polvo, barra del pase), Mi
    vitrina (el top 9 de `profiles.binder`, fundidas en dorado, "Editar" quita), cifras (sobres, distintas, valor, fundidas,
    % nuevas, puntos con su desglose plegado), retos de la semana, logros (8 hexágonos por medalla; "N de M" despliega
    todos), por juego (distintas / total de sus expansiones) y por rareza (tramos con raíz cuadrada), y ajustes.
    Ordenador: 2 columnas (ficha y cifras a la izquierda, fija con `sticky`).
  - Tokens nuevos: `--dust` (#F7D774, polvo y progreso del pase) y `--elite` (#F2C14E).
- Login (solo con Supabase configurado): usuario + contraseña creados por el admin; `AuthService` convierte
  `raul` en `raul@<auth.usernameDomain>`. `authGuard` protege todas las rutas salvo `/login`. Sin Supabase la app
  funciona en local sin login. Guía: `docs/supabase.md`.
- Admin = `app_metadata.role === 'admin'` (solo escribible con la service key; `AuthService.isAdmin`, `adminGuard`,
  `is_admin()` en SQL). Todo lo que necesite la service key va en una Edge Function (`supabase/functions/*`, Deno),
  nunca en el cliente. Cambios de esquema: nueva migración en `supabase/migrations` + `npx supabase db push --remote`.
  Toda tabla nueva lleva RLS **y** `grant … to authenticated` en su migración (el proyecto no da privilegios por defecto).
  Proyecto: `xxxpsyadtaanalfksosb`; `environment.ts` ya apunta a él (`collectionBackend: 'supabase'`).
- Rarezas visibles en español con el pipe `rarityLabel` (tablas `*_RARITY_LABELS_ES` de cada juego); `Card.rarity`
  sigue en inglés. Series/tipos de sobre con `seriesLabel`. Nombres de carta en español solo donde hay fuente
  (Pokémon desde BW, Magic ~80 %); One Piece, Dragon Ball, Digimon y Yu-Gi-Oh! van en inglés (sin fuente abierta).
- Diseño de referencia (pantallas + sistema): https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK
- TypeScript estricto (+ `strictTemplates`). JSON importable (`resolveJsonModule`).
- Textos de la UI en español.
- Sin zoom accidental en iPhone: `touch-action: manipulation` global (sin doble toque), campos de texto ≥16 px, y
  `ZoomGuardService` en la app instalada (bloquea el pellizco salvo en "Ampliar" y deshace un zoom atascado).
- Accesibilidad: texto ≥4,5:1 sobre cualquier `--bg*` (`--text-faint` es el mínimo, ya ajustado); botones de carta con
  `aria-label` (nombre, rareza, copias, holo inverso) y la `<img>` con `alt=""`; nunca `outline: none` sin un
  `:focus-visible`/`:focus-within` alternativo. Imágenes de rejilla con `loading="lazy" decoding="async"`.
- Dexie para IndexedDB. `@supabase/supabase-js` solo vía `import()` dinámico.

## Arquitectura

```
src/app/
  core/
    models/            Game, Expansion, Card, PackConfig, CollectionEntry, PackOpening, RarityTier
    data/
      game-data-adapter.ts   Interfaz común por juego (expansiones, cartas, rareza→tier, pack configs)
      catalog.service.ts     Elige adaptador por gameId y cachea
      games.ts               Lista de juegos (enabled: false = "Próximamente")
      showcase.ts            Cartas destacadas por juego para la portada (tríos; sin entrada = candado)
      adapters/pokemon|one-piece|dragon-ball-fw
    pack/
      rng.ts                 RNG con semilla (mulberry32) + weightedPick
      pack-opener.ts         Lógica PURA de apertura (testeada) + revealOrder; createPackOpener precalcula por expansión
      completion-sim.ts      Simulación de "sobres hasta completar" (total, por tier, mitad, % repetidas)
      pack-config.resolver.ts expansión > era > default
      configs/*.pack-configs.json
      pack.service.ts        Fachada Angular
    collection/
      collection.repository.ts         Interfaz (clase abstracta = token DI)
      indexeddb-collection.repository.ts  Dexie (por defecto)
      supabase-collection.repository.ts   Supabase (prepare() sube la colección local en el primer login)
      local-import.ts                  Importación local → cuenta (una vez por dispositivo, idempotente)
      collection.providers.ts          provideCollection(environment) elige implementación
      collection.service.ts            Estado en signals; registerPack() calcula "¡NUEVA!"
    config/app-config.ts     APP_CONFIG (backend de colección, Supabase)
  shared/
    components/holo-card     Efecto holográfico CSS por tier (vars CSS escritas fuera de Angular)
    components/card-back     Dorso por juego: public/backs/<gameId>.jpg, y por tipo <gameId>-<variante>.jpg
                             (`backVariant`: líderes de One Piece → one-piece-leader.jpg, dorso rojo);
                             si no existe, dorso propio generado con el color y nombre del juego. Dorsos
                             oficiales: pokemon, one-piece(-leader), magic, yugioh, dragon-ball-fw, star-wars-unlimited, gundam;
                             diseño propio: football y nba (campo y pista, sin logos) y riftbound (azul marino y oro, al estilo del
                             oficial, sin el logo de LoL).
                             Resto (lorcana, digimon, wwe, topps-nba y los 18 automáticos): dorsos propios generados (colores del
                             juego, marco metálico y un motivo por juego), sin logos. Pasa `gameId` a <app-card-back>. Tras añadir un PNG
                             nuevo hay que reiniciar `ng serve` (no detecta archivos nuevos en public/).
    components/card-fan      Abanico de 3 cartas reales (holo + halo por tier); `size="sm"` para "Próximamente"
    components/progress-bar
    services/tilt.service.ts Giroscopio (pide permiso en iOS desde un gesto)
  features/
    games/ expansions/ collection/ pack-opening/ stats/
scripts/
  ingest-pokemon.ts, generate-sample-data.ts
  ingest/ (IngestSource, runner reanudable, RateLimitedClient, sources/*)
supabase/migrations/       Esquema + RLS + add_cards, is_admin, import_local_collection
supabase/functions/        Edge Functions (admin-users: alta/contraseña/borrado de usuarios)
```

### Modo demo (`core/config/demo-mode.ts`)

`/?demo=1` (o "Probar sin cuenta" en el login) activa una colección local en otra base de IndexedDB
(`tcg-booster-demo`), sin login ni Supabase (`SupabaseClientProvider.enabled` = false, sin Social). Se recuerda en
sessionStorage (solo esa ventana); la barra "Modo demo · Salir" o `?demo=0` lo quita. Úsalo para probar aperturas
de sobres sin tocar ninguna cuenta real (el sobre se guarda al primer gesto de rasgar).

### Keep-alive de Supabase

El plan gratis se pausa tras 7 días sin uso: `.github/workflows/keepalive.yml` llama a diario a `public.ping()`
(migración `*_keepalive.sql`) con la clave publishable. Se puede lanzar a mano con `gh workflow run keepalive.yml`.

### Social (solo con Supabase)

`core/social/social.service.ts` lee perfiles, colecciones y sobres ajenos (RLS ya lo permite) y usa funciones
SQL para los agregados (`social_leaderboard`, `social_best_pulls`, `social_expansion_counts`, `pull_score`).
`/social` (rediseño v2, `?tab=muro|ranking|cambios|duelos|mercadillo|hoy|amigos`): pestañas Muro · Ranking · Cambios ·
Duelos (+ Mercadillo con el botón de la cabecera y en el menú). **Muro** (`features/social/social-feed.ts`, puro y testeado):
tiradas (ilustración o mejor —las ultra saturaban—, con precio; `activityMinScore`), fundidas (`golden_cards`; si la tabla no existe, nada), cambios que esperan tu
respuesta y retos de duelo, con filtros Todo/Tiradas/Fundidas y reacciones Fuego/Envidia (`fire`/`cry`, iconos SVG).
Amigos: fila en el móvil, columna con buscador en el ordenador; "en línea" = abrió un sobre hace <10 min (no hay
presencia real). **Ranking**: Esta semana / Temporada = cartas distintas nuevas (`newCardsSince`: un `count` por usuario
sobre `collections.first_obtained_at`), Siempre = puntos u otra métrica (desplegables), Sobre del día; podio de 3 y
subidas/bajadas respecto al último día que entraste (localStorage `tb-social-rank`, sin histórico en servidor).
Ordenador (≥1024): 3 columnas (amigos · muro · ranking semanal, cambio pendiente y duelos). "Proponer un cambio" /
"Retar a un amigo" abren una hoja para elegir amigo (`/social/:u?retar=1` abre el reto).
**Rendimiento (02-12-2026)**: `social_tier_counts`, `social_best_pulls` y `social_top_pulls` recorrían el jsonb de todos
los sobres (1-2 s de media, hasta 8 s → errores). Migración `*_social_speed.sql`, `20261202001000`, aplicable sola): tabla `pulled_cards` (una fila por
usuario y carta sacada de sobres, mantenida por trigger al insertar en `pack_openings`) y las tres funciones leen de ahí;
más el índice `(user_id, opened_at desc, id)` del historial. Lo que falta en la BD (migraciones sin aplicar) se recuerda en
`core/social/db-missing.ts` para no repetir llamadas que siempre fallan. `tierCounts` nunca tumba el ranking (sin él, los
puntos van sin el extra por rareza).
Ojo: `social_best_pulls` supera el tiempo máximo del servidor (8 s) con tantos sobres: va en su propio `resource` y
solo se pide en Siempre · Mejor carta; nunca meterla en el `Promise.all` del ranking (lo tumbaba entero).
`/social/:username`: comparar repetidas ("te puede dar" / "le puedes dar") y sus
expansiones; la colección de un amigo es la página normal con `?de=usuario` (solo lectura, marca "Te falta").
PostgREST devuelve máx. 1000 filas: `collectionOf` pagina, y TAMBIÉN el repositorio (`getAll`, `getOpenings`,
`getMarks` con `fetchAllPages`): sin paginar, a partir de 1000 cartas distintas "desaparecían" de la colección.

**Intercambios** (`core/social/trade.service.ts`, migración `*_trades.sql`): en el perfil de un amigo se tocan
repetidas suyas y tuyas → "Proponer cambio"; en Social → Cambios (`/social?tab=cambios`) se aceptan, rechazan o
cancelan. Solo repetidas (quien da conserva ≥1 copia). `propose_trade`, `respond_trade`, `cancel_trade` son
security definer y atómicas; al aceptar se revalida todo con bloqueo de filas y `game_id`/`expansion_id` se copian
de la fila del que da (los datos de carta del JSON son solo para mostrar). La tabla `trades` no admite escrituras.
Cambio justo (`core/social/trade-balance.ts`, solo en el cliente): lo que pides no puede valer más del doble de lo
que das (valor = `CRAFT_COST` por nivel); regalar sí se puede. La barra de proponer avisa y desactiva el botón.

Rutas: `/buscar` búsqueda global (`?juego=&q=`) · `/:gameId` expansiones · `/:gameId/:expansionId` colección · `/:gameId/:expansionId/open` abrir sobre · `/perfil` (`/stats` redirige) · `/ajustes` · `/temporada` · `/tienda` · `/inventario` · `/social` · `/social/:username` · `/admin` (solo admin) · `/login`.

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

### League of Legends · Skins (`adapters/lol`)

- `npx tsx scripts/ingest-lol.ts`: una carta por skin (~2.100) con el arte de pantalla de carga de **Data Dragon** (Riot;
  CORS sí, en `sw.js`). Rareza y línea de **CommunityDragon** (datos del cliente de Riot en español): Clásica (skin
  base), Normal, Épica, Legendaria, Mítica (incluye prestigio) y Definitiva / Trascendente / Exaltada (hiper).
- Expansiones: líneas con ≥12 skins (PROYECTO, K/DA, Guardianas…), "Campeones clásicos" y "Colección variada" en
  grupos iguales por orden alfabético. Cofre de 6 (`lol.pack-configs.json`). Dorso: el de Riftbound (`lol.jpg`).
- **Permitido por Riot** para proyectos de fans gratuitos ("Legal Jibber Jabber"): el aviso legal sale en la ficha.
- El arte de carga es más alargado que una carta: `Card.fit = 'contain'` lo enseña entero sobre la misma imagen
  difuminada (holo-card `.holo__backdrop`, celda `.cell.contain`) con `Card.plate` (nombre de la skin y línea).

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

### Star Wars: Unlimited, Disney Lorcana y Gundam (ingesta genérica de TCGCSV)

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

- **En pruebas: solo el admin** (`adminOnly` en `games.ts` + `gameGuard` en las rutas `:gameId`). Sin API ni imágenes con permiso (TCDB lo prohíbe). Datos copiados a mano de la lista de 2026 Topps Chrome WWE
  (`scripts/data/wwe-2026-chrome.ts` → `npx tsx scripts/build-wwe.ts` → `assets/data/wwe/`): base 1-200 + 301
  (`Base` común, `Legend` rara), Iconic Imprints 226-300 (ultra), Alternate Persona 201-225 (especial).
  `supertype` = marca (Raw, SmackDown, NXT, Legend). Refractor = holo inverso (reverseFor Base/Legend).
- Sobre de 6 cartas (`wwe.pack-configs.json`); probabilidades de hits **ajustadas** (la caja real es 1:230 / 1:689).
- Imagen: la foto subida por el admin o, si no hay, diseño propio en SVG (`wweCardArt`, data URL por marca y rareza).
- Fotos: Admin → Imágenes (`/admin/imagenes`, subida en lote por número "12.jpg") o "Subir imagen" en el detalle.
  `CardImagesService`: bucket PRIVADO `card-images` + tabla `card_images` (migración `*_card_images.sql`; leer con
  cuenta, escribir admin), URL firmadas de 30 días reutilizadas desde localStorage para que el SW las cachee.
  Nunca subir esas imágenes al repo (es público).

### Topps NBA (`adapters/topps-nba`)

- **En pruebas: solo el admin** (`adminOnly` + `gameGuard`), igual que la WWE. Listado público de Topps Chrome
  Basketball 2025-26 (`scripts/data/topps-chrome-nba-2025-26.json`: número, jugador, rookie, equipo, serie) →
  `npx tsx scripts/build-topps-nba.ts` → `assets/data/topps-nba/` (924 cartas: base, rookies, inserts, variaciones,
  case hits y autógrafos de rookies; sin reliquias ni el resto de autógrafos). Sin imágenes: foto subida por el
  admin (Admin → Imágenes tiene selector WWE / NBA · Topps, `PHOTO_GAMES`) o diseño propio `toppsNbaCardArt`
  (colores del equipo). Refractor = holo inverso. Sobre de 8 con hits ajustados (`topps-nba.pack-configs.json`).

### PackConfig

`slots[]`, cada uno con `count`, `weights` (rareza → peso, no hace falta que sumen 100),
`reverseFor` (rarezas que salen como reverse holo en ese slot) y `fallback`.
En los slots de rara y de hit los pesos son **% por sobre** sacados de tasas públicas de cada era
(p. ej. SV: doble 1/6, IR 1/13, SIR 1/32, hiper 1/54). No subirlos "para que salgan más": el ritmo de
completado se mide con `npm run sim:completion` (tablas en `docs/completion-*.md`).
Decisión de producto (01-12-2026): **máximo 3.000 sobres al día** (antes 1.000; 02-12-2026) por persona (ver Economía). Lo que hace que completar
cueste es la cola larga (mitad en ~10-20 sobres, completa en cientos-miles); las comunes siguen el ritmo real.
**Ajuste global** encima del JSON: `TIER_RATE_SCALE` en `pack-opener.ts` (especial ×0,6, hiper ×0,65 —antes 0,5, 02-12-2026—; se renormaliza en
el slot) se aplica al abrir, en la simulación y en `slotProbabilities(slot, cards, tierOf)`. Ej. 151: completar pasa de
~900 a ~1.100 sobres (mediana), especiales de ~500 a ~865 e hiper de ~240 a ~490.
Rarezas inexistentes en la expansión se ignoran y se renormaliza; si no queda ninguna se usa
`fallback` y, en último caso, cualquier carta. Para ajustar una expansión concreta, añade una
entrada en `expansions` del JSON.

### Imágenes sin conexión (`public/sw.js`)

**Descargar para jugar sin conexión** (`core/data/offline.service.ts`, botón en la colección de cada expansión): pide
todas las imágenes de la expansión (6 a la vez) para que las guarde el SW; las expansiones descargadas se recuerdan en
localStorage `tb-offline`. Caché de imágenes ampliada a 9000.

El SW registrado es `sw.js`: un listener de fetch propio para las imágenes de cartas y luego
`importScripts('ngsw-worker.js')`. Pide las cartas en modo CORS y las guarda en la caché `tb-card-images-v1`
("primero caché", máx. 4000, se recorta por antigüedad). optcgapi.com no da CORS ni caché: se sirve por
`/op-img/*` (rewrite-proxy en `vercel.json` con caché inmutable; `proxy.conf.json` en `ng serve`) y el SW reescribe
también las URL antiguas de optcgapi guardadas en la BD. Si cambias de dominio de imágenes, añádelo en `sw.js`.

### Social en tiempo real (`SocialService.live`)

Canal de Supabase Realtime (`postgres_changes`, respeta RLS) sobre `pack_openings`, `golden_cards`, `trades`, `duels` y
`market_listings` (migración `*_social_realtime.sql`, publicación `supabase_realtime`). No pinta filas sueltas: recarga
el resource que toque, como mucho una vez cada 4 s (8 s en el perfil del amigo, filtrado por `user_id`) y solo con la
pestaña visible. Se da de baja al salir (`DestroyRef`).

### Avisos push (`core/social/push.service.ts`)

SwPush + `push_subscriptions` + Edge Function `notify` (`test`, `trade` tras proponer/responder, `market` al vender
en el mercadillo, `duel` al retar y al terminar un duelo, `streak` diaria
por pg_cron con cabecera `x-cron-secret`). Claves VAPID: pública en `environment.push.vapidPublicKey`, privada solo
en secretos de Supabase. Sin clave pública el interruptor no aparece. Activación: `docs/supabase.md → Avisos push`.

### Economía (`core/economy`)

- **Límite diario: 3.000 sobres por persona** (barra "Hoy te quedan N de 3.000" en la portada) (`DAILY_PACK_LIMIT` en `economy/limits.ts`, duplicado en SQL
  `daily_pack_limit()`, migración `*_daily_pack_limit.sql`). Había quien abría 8.000+ al día con cajas. El servidor
  lleva un contador aparte (`pack_daily_counts`, día de Madrid; borrar sobres no lo baja) que sube con un trigger
  antes de insertar en `pack_openings` y falla con `daily_pack_limit` al pasarse. El sobre del día no cuenta.
  `registerPack` guarda primero el sobre y luego las cartas (si el límite salta, no se suma nada).
  `CollectionService.packsLeftToday()` lee el contador una vez al día y luego lo lleva en memoria; la apertura
  apaga las tandas más grandes que lo que queda, avisa con ≤100 y al llegar enseña el mensaje (`PACK_LIMIT_MESSAGE`).
  En local/demo cuenta desde la medianoche local.
- **Sobre dios** (`godPack` en el JSON de configs, 1/2000, a la mitad por `GOD_PACK_SCALE` = 0,5 → 1/4000): todas las cartas holo o mejor. Se decide con
  `isGodPack(seed)` (RNG derivado de la semilla: reproducible y sin alterar los sobres normales). Se guarda
  `PackOpening.god` / `pack_openings.god`.
- **Polvo**: "Convertir repetidas" en cada expansión y comprar con polvo una carta que falta (tocando su hueco en
  la colección). Al convertir se elige quedarse con 1 o 2 copias y "Guardar las buenas" (por defecto: no convierte
  ultra o mejor) → `duplicatesOf(entries, tierOf, { keep, maxTier })`. El SQL solo exige dejar ≥1 copia. Precios en `dust.ts` (`DUST_VALUE`, `CRAFT_COST`) **duplicados en SQL**
  (`dust_value`, `craft_cost`): cambia los dos. En Supabase solo se escribe vía `dust_duplicates` / `craft_card`
  (security definer, atómicas); la tabla `wallets` no tiene permisos de escritura. En local, `meta.wallet` en Dexie.
  Límite conocido: el nivel de rareza lo manda el cliente (los datos de cartas no están en la BD).
  Precios de compra (29-11-2026, `*_craft_rebalance.sql`): común 40, poco común 80, rara 250, holo 600, ultra 4.000,
  ilustración 8.000, especial 60.000, hiper 100.000. Las rarezas altas tienen que costar MUCHO más que abrir sobres hasta
  que salgan (≈50-70 de polvo por sobre): si no, se compran y abrir no tiene gracia. No bajarlos sin pensarlo.
- **Rachas y logros**: se calculan del histórico (`achievements.ts`), no se guardan. Rachas por día local.
  Logros por niveles con 8 medallas (bronce, plata, oro, platino, diamante, maestro, leyenda, mítica: `TRACKS`; escalan hasta 500.000 sobres), "Maestro de <juego>" (oro al completar una
  expansión de ese juego) y logros sueltos (primera holo…, sobre dios). `medalCount()` = medallas totales.
- **Puntos** (`points.ts`, en Estadísticas y ranking de Social por defecto): 1 por carta distinta + extra por rareza
  sacada de sobres (rara 2 … hiper 50) + 250 por expansión completa + 25 por expansión a ≥50 % + 50 por juego.
  Mismo cálculo para todos: amigos con `social_expansion_counts` + `social_tier_counts` (SQL, desde
  `pack_openings`) y los totales de las expansiones. Si cambias los valores de `POINTS`, cambian para todos a la vez.

### Búsqueda global y objetivos (`features/search`)

Busca por nombre (sin tildes ni mayúsculas) en TODAS las expansiones de un juego (6 descargas a la vez; luego en
caché) y marca las que tienes. "Guardar como objetivo" ("Todos los «charizard»") → localStorage `tb-goals` con el
último progreso y las 3 mejores que faltan (`miss`); tocar un objetivo repite la búsqueda.

**Rediseño fase 12 (fase 3)**: `search.page.{ts,html,scss}` + lógica pura en `search.ts` (con tests: filtros, orden,
`didYouMean` con distancia Damerau, `quickPicks`). Sin búsqueda: héroe «¿Qué carta persigues hoy?» con campo (atajo «/»),
chips «Prueba con» (escaparate + las más caras) y abanico de las 5 más caras (`prices/top.json`, generado por
`build-top-prices.ts`; sin precios —One Piece, fútbol…— no hay abanico ni lista), tarjetas de objetivo y «Las más caras».
Al buscar, los resultados salen según llegan las expansiones (barra «Buscando en N expansiones… x/N» y huecos de
carta); si alguna falla, «Reintentar» solo baja esas y lo encontrado se queda. Segmento Todas / Las tengo / Me faltan,
rareza y orden (precio con los `prices/` de las expansiones con resultados, rareza, expansión). Tocar una carta abre la
ficha (con `missing` si te falta y anterior/siguiente). Vacío: «¿Querías decir…?» con los nombres ya descargados y
coincidencias en otros juegos ya cargados en la visita. «Lo más buscado entre amigos» no existe (no se guardan búsquedas).
En el ordenador ocupa todo el ancho (sin el máximo de `.page`; rejilla `auto-fill` de ≥140 px).
Ojo: `.res` es global (resultado del duelo); en el buscador las cartas son `.hit`.

**Cambios (rediseño fase 12, fase 4)**: `features/social/trades-inbox.component.{ts,html,scss}`. Cada cambio es una
**mesa**: Tú das | balance (`app-trade-balance`, valor en polvo = `CRAFT_COST` × copias, `linesValue`) | Te da, con
abanicos (`spreadOf`: 1/2/3 o 5 cartas) y lista nombre · rareza · valor; en el móvil apilada (Das → balance → Recibes).
Orden: Esperan tu respuesta (mesas con borde `hl` y «Te toca») → Esperando a tus amigos (filas con miniaturas y
Cancelar) → Historial plegado (Aceptado / Rechazado / Cancelado). Aceptar = **«¡Trato hecho!»** (3,1 s: los abanicos
cruzan a la posición del otro —`--dx/--dy` medidos al pulsar—, rayos y sello a los 0,9 s, la mesa se va a los 2,6 s) mientras
`respond_trade` trabaja; la mesa se queda en su sitio hasta acabar (`deal` + `dealIndex`) y sale un toast con lo recibido.
Vacío con tus repetidas, skeletons y error con Reintentar. «Proponer un cambio» arriba (ordenador) o flotante (móvil)
emite `(propose)` y Social abre su hoja de amigos. `sample` + `me` pintan cambios inventados sin servidor: se ven y se
prueban en `/piezas` («Ver vacío», «Reiniciar»).
El abanico (`app-card-spread`) de 2, 3 y 5 sube las cartas para que queden dentro de su caja (antes se salían por abajo).

### Colección (`features/collection`)

- **Rediseño v2 (dentro de una expansión)**: panel del sobre con `SobreArt` (`shared/components/sobre-art`: color, abreviatura,
  nombre, nº de cartas; variantes `premium` y `flat`; escala con `width`, todo en `cqw`), anillo de progreso (móvil) o barra
  por rarezas (ordenador), probabilidades por sobre (`core/pack/pack-odds.ts`: `packOdds` con los mismos pesos que la apertura,
  "1 de cada N"; la hoja "Ver todas las probabilidades" da por nivel y por rareza) y "¿Cuántos sobres?" 1/5/10 → `open?sobres=5`
  (también "Caja" = 36; la apertura lo usa y NO vuelve a enseñar su selector; las tandas que no caben en el límite de hoy salen desactivadas). Pestañas Todas /
  Tengo / Faltan / Repetidas con contador; Favoritas, Deseos y rarezas como chips. Móvil: barra fija abajo; ordenador: panel
  de 340 px a la izquierda. El color del sobre es el dominante de la carta de portada (`coverCard` + `dominantColor`).
  Ojo: `data.value()` LANZA si el resource está en error; en la plantilla usa `exp()` (o `hasValue()` antes).

- Vistas **Cuadrícula** (con filtros, incl. Favoritas/Deseos) y **Carpeta** 3×3 por número (páginas con
  botones o deslizando). La vista elegida se recuerda en localStorage (`tb-collection-view`).
- **Detalle de carta**: girar, inclinar, Ampliar (pantalla completa, doble toque acerca), Favorita, y ficha en
  vivo de TCGdex (`core/data/card-info.service.ts`: ilustrador, PS, tipo, debilidad, ataques en inglés, precio de
  Cardmarket). El SW cachea `api.tcgdex.net` (freshness, 7 días) para verla sin red.
- **Valor**: copias × tendencia de Cardmarket con los JSON de `prices/` (por expansión en la colección y total en
  Estadísticas). TCGdex solo da precios por carta (ni sets ni GraphQL), por eso se pre-descargan.
- **Favoritas / Deseos**: tabla `card_marks` (los amigos pueden ver tus deseos) o `marks` en Dexie (v3).
  Deseos se marcan en la ficha (también la de una carta que falta).

### Hit garantizado, cajas, eventos y numeradas (`core/pack/pack-boost.ts`, `core/economy/events.ts`)

- **Hit garantizado (pity)**: tras `PITY_LIMIT` (30) sobres seguidos sin ultra o mejor (todos los juegos, del
  histórico), el siguiente trae uno seguro. Barra bajo el sobre ("Hit garantizado en N sobres").
- **Caja**: opción de 36 sobres seguidos con al menos `BOX_MIN_HITS` (4) hits: los últimos sobres fuerzan hit si hace falta.
  Antes del primer sobre se ve la caja (`booster-box.component.ts`: ilustración de la expansión, tapa que se abre,
  filas de sobres y uno que sube).
- **Eventos** por fecha (iguales para todos, sin servidor): "Hora de hits" el sábado de 20 a 21 y el domingo de 13 a 14
  (`HITS_HOURS`, doble de probabilidad en todo; la portada avisa antes); miércoles "Miércoles flashback" (una expansión antigua por juego con doble de hits,
  `flashbackExpansionId`, marcada en la lista). Aviso en la portada y en el sobre.
- Cómo: `PackService.open(..., { forceHit, boost })` → `boostedPack` prueba semillas derivadas (`<seed>~n`) y guarda la
  usada: el sobre sigue siendo reproducible. `boost` = segunda oportunidad si el primero no trae hit (≈ ×2).
- **Numeradas /10**: cada carta ultra o mejor tiene 1/40 de salir numerada (antes 1/25) (`serialsFor`, determinista por semilla);
  se guarda `serial` en el histórico del sobre (`PulledCardRecord.serial`), no en la colección. Rótulo "¡NUMERADA 07/10!".

### Sobre del día, retos, reacciones, top 9, mercadillo y duelos (migración `*_social_plus.sql`)

Rankings "Mejor carta" y "Hoy" por **valor**: `core/social/card-value.ts` (`bestByValue`, `valueKey`): primero las cartas
con precio de mercado (por precio, el del holo inverso si salió así), después por rareza; se enseña el precio. Para el
ranking se usan las 12 mejores por rareza de cada uno (`social_top_pulls`, migración `*_top_pulls.sql`); si la función
falla, se cae a `social_best_pulls` (por rareza).

Ojo PostgREST: `reactions` y `duels` enlazan `pack_openings` con `profiles`, así que unir un sobre con su dueño es ambiguo:
usa siempre `profiles!pack_openings_user_id_fkey(...)` (si no, el muro falla).

Servicio `core/social/extras.service.ts` (`SocialExtrasService`). Sin Supabase (local/demo) solo hay retos y top 9,
guardados en el dispositivo.
- **Sobre del día** (`core/economy/daily.ts`): juego y expansión rotan por día (iguales para todos; `dailyGame`,
  `dailyExpansion`), semilla por usuario y día (`dailySeed`: no se puede recargar). Portada → `/:game/:exp/open?modo=diario`.
  Se guarda con `kind='daily'` y `daily_day` (índice único por usuario y día). Ranking en Social → Hoy (mejor carta).
  Para saber si ya está abierto se usa `CollectionService.hasDaily(día)` (consulta directa): NO mirar los últimos N sobres
  (con muchos sobres el del día quedaba fuera, la app dejaba repetirlo y la BD lo rechazaba).
- **Retos semanales** (`core/economy/challenges.ts`): 3 por semana (lunes a domingo), deterministas; progreso con los
  sobres de la semana; al completarlos, "Reclamar" → tabla `challenge_claims` (+100 puntos al ranking: 4.º
  parámetro de `computePoints`) y medalla "Retador". En Estadísticas.
- **Reacciones** 🔥😱😭👏 en el muro (tabla `reactions`, una de cada tipo por usuario y sobre).
- **Top 9** (`profiles.binder`, máx. 9): botón "Top 9" en la ficha de carta; se ve en Estadísticas y en el perfil del amigo.
- **Mercadillo** (`market_listings` + `list_card` / `buy_listing` / `cancel_listing`, atómicas): "Vender" en la ficha
  de una repetida (precio en polvo, sugerido CRAFT_COST/2); la copia sale de la colección al ponerla a la venta y
  vuelve si se retira. Social → Mercadillo.
- **Duelos** (`duels` + `create_duel` / `submit_duel` / `decline_duel`): desde el perfil del amigo se elige expansión,
  se crea y se abre el propio sobre (`?modo=duelo&duelo=<id>`, `kind='duel'`); `submit_duel` puntúa en SQL
  (mejor `pull_score` ×100 + suma). Social → Duelos; medalla "Duelista" por victorias.
- `CollectionService.registerPack(game, pack, { kind, dailyDay })` y `lastOpeningId` (para enlazar el sobre al duelo).

### Pase de temporada (`core/economy/season.ts`, `season.service.ts`, `features/season`, migración `*_season_pass.sql`)

- Temporada 1 "Bóveda Estelar" (`SEASON`, 6 semanas). 50 niveles, `levelCost(n) = 600 + 30·(n-1)`: ~5.000 sobres para el 50
  (ritmo real: los que más juegan abren 600-750 sobres al día). XP (`XP`): sobre 10, carta nueva 1, ultra/ilustración
  25, especial/hiper 60, sobre del día 150, reto semanal 600, duelo ganado 100. **Tope diario**: más de 3.000 XP de sobres
  en un día cuenta un 25 % (`cappedDay`). La XP no se guarda: sale de los sobres de la temporada (`getOpeningsSince`) y
  `CollectionService.lastOpening` la suma al momento.
- Premios (`REWARDS`): pista normal y élite (élite = 5 retos semanales en la temporada). Polvo, comodines
  (`wild_rare|ultra|special|star`: canjear por una carta que falte, botón en la ficha de la carta que falta), sobres con
  hit / dorados (chips al abrir un sobre: fuerzan ultra+ / especial+ con `minTier`), dorsos exclusivos (`season-*.jpg`,
  `activeSeasonBack` en `season-cosmetics.ts` sustituye el dorso de todos los juegos), títulos (`profiles.title`, se ven en
  Social) y en el 50 la carta exclusiva "Guardiana Estelar" (diseño propio en CSS) o un Comodín estelar.
- Con cuenta: `season_claims` (lo reclamado), `season_uses` (lo gastado) y funciones `season_claim`, `season_use_pack`,
  `season_redeem_wildcard`. Sin cuenta (demo): localStorage `tb-season-s1`.
- Aviso al subir de nivel (`SeasonService.notice`): tarjeta flotante (`.lvl-toast` en `app.ts`: abajo en el móvil, arriba a
  la derecha en el ordenador), "Recoger"/"Ver" y cerrar; se va sola a los 9 s y no sale abriendo sobres. Ruta `/temporada`.
- **Rediseño v2 (fase 10)**: cabecera (insignia de nivel, temporada, días, XP y "+XP hoy" = `todayXp`), **Pase Élite con
  polvo** (`ELITE_PRICE` 4.000, duplicado en SQL `season_elite_price()`, tabla `season_elite` + `season_buy_elite`, migración
  `*_season_elite.sql` aún sin aplicar; en local, meta `season-elite-<id>` en Dexie). Incluye lo ya alcanzado; los 5 retos
  semanales siguen desbloqueándolo. Recompensas: móvil = línea vertical Gratis | nivel | Élite (solo niveles con premio y
  el tuyo) con pestañas Recompensas/Retos; ordenador (≥1024) = carril de 10 niveles con flechas (abre en la página del
  primer premio por recoger) y "Recoger todo". Estados: recogido/bloqueado atenuados, listo = borde del polvo que brilla,
  Élite sin pase = candado; cada 5 niveles premio grande (`isBigLevel`). Los premios de sobres se llaman "sobres premium
  con hit / dorados" (los de siempre, se abren sellados).
- **Retos de hoy** (`core/economy/daily-challenges.ts`, puro y con tests): 3 al día, deterministas, se cumplen solos con los
  sobres del día (`DayStats` por día en `SeasonService`) y dan 50-120 XP cada uno (fuera del tope diario). Los semanales se
  reclaman también en el pase (+600 XP y puntos).

### Tienda de sobres (`core/economy/shop.ts`, `shop.service.ts`, `features/shop`, migración `*_shop_golden.sql`)

- Pestaña "Tienda" (`/tienda`). Sobres que se pagan con polvo (`SHOP_PACKS`, precios **duplicados** en SQL `shop_price`):
  Jumbo 2.500 (×2 cartas), Potenciado 4.000 (doble de hit), con Hit 10.000 (ultra+), Mega 15.000 (×3 + hit + doble),
  Dorado 30.000 (especial+) y Leyenda 60.000 (la rareza más alta de la expansión, `minTier: 'top'`).
- Se compran (inventario: tabla `shop_packs`, `shop_buy` descuenta el polvo con el precio del SERVIDOR; en local, meta
  `shop` en Dexie) y se abren eligiendo juego y expansión (recordados en localStorage `tb-shop-target`) →
  `/:game/:exp/open?modo=tienda&sobre=<tipo>`. Se gasta al primer gesto de rasgar (`shop_use`).
- `PackService.open(..., { packs, minTier })`: `packs` = varios sobres en uno (semillas `<seed>#2`…); si la rareza
  mínima no sale nunca en esa expansión se baja un nivel hasta ultra (pagado es pagado). `boostedPack` prueba 4.000 semillas.
- Diseño: lista de ofertas (1 columna en el móvil, 2 en el ordenador), cada una con sus sobres pintados en CSS (la carta
  de portada de la expansión elegida a sangre —`coverCard`—, foil del color de su rareza, abanico de 2 o 3 en Jumbo/Mega),
  qué trae y su botón "Comprar" con confirmación ("¿Seguro?", se cancela a los 4 s) + "Abrir ×N" si tienes. En modo demo
  hay un botón "+50.000 de polvo de prueba" (solo demo).

- **Rediseño v2 (fase 9)**: la página es "Tienda". Oferta del día (caja de 10 premium de la expansión del día, `dailyGame`
  + `dailyExpansion`, con cuenta atrás a medianoche), "Cómo conseguir polvo" (ordenador), **sobres premium** por expansión
  (chips "Las tuyas" = las últimas abiertas, o un juego tuyo; 2 columnas móvil / 6 ordenador; el sobre real en pequeño
  `shared/components/pack-thumb`), sobres especiales en filas y "Tus sobres" (sin abrir, se abren en la expansión elegida).
  **Hoja de compra** (móvil desde abajo, ordenador diálogo): cantidad 1-20 con −6 % desde 5 y −10 % desde 10 (`shopTotal`,
  duplicado en SQL `shop_total`), "Te quedarán", "Comprar y abrir N" (`/open?modo=tienda&sobre=<tipo>&sobres=N`: se abren
  seguidos, sellados si traen algo asegurado) o "Guardar en el inventario"; sin polvo, "Te falta polvo".
  **Sobre premium** (`premium`, 1.500, mínimo holo): en expansiones SIN cartas de nivel holo (Escarlata y Púrpura…) no
  asegura nada y lleva doble de hit (`OpenedPack.premiumBoost`): asegurar "holo o mejor" ahí era asegurar una ultra (el
  Sobre con Hit de 10.000). Compra de varios: `shop_buy_many` (migración `*_shop_premium_qty.sql`, va DESPUÉS de
  `*_shop_golden.sql`; aún sin aplicar). "Para tu perfil" (dorsos/marcos/títulos a la venta): pendiente, necesita tablas.

### Cartas doradas (`GOLDEN_COPIES` = 10)

- Con 10 copias de una carta **especial o hiper** (`GOLDEN_MIN_TIER`; la rareza «blanca» para arriba, usuario 02-12-2026; antes ultra o mejor), en su ficha: "Fundir 10 en una dorada" → se gastan 9 (normales primero) y la
  carta pasa a dorada para siempre (una por carta). Tabla `golden_cards` + `fuse_golden` (atómica); en local, meta `golden`.
  `CollectionService.golden()` / `fuseGolden()`.
- En pruebas: varios diseños de la versión fundida (`goldStyle`: `gold` oro, `noir` blanco y negro, `chrome` cromada,
  `smoke` humo) para elegir uno; se comparan en `/doradas` (página de pruebas, sin entrada en el menú). Ahora se usa `gold`.
- Diseño propio en holo-card (`golden` → `.holo__gold-tint`, `.holo__gold-frame` con esquinas de filigrana, sello con
  estrella; sustituye al marco de su rareza) y en la colección (`.cell.golden` + `.cell__gold`). Barra "Dorada N/10" en la ficha.

### Rediseño fase 12 (ficha, buscador, Cambios y Duelos; `docs/rediseno/`)

Diseño de Claude Design en `docs/rediseno/` (`IMPLEMENTACION.md` con fases y especificación, `referencia/` con los
prototipos y su CSS, `fase-0-mapa.md` con lo que existe y los datos que faltan). Piezas compartidas (fase 1):
- Fundida «Bóveda» (`goldStyle = 'boveda'`, la de por defecto en holo-card): marco de oro que barre, tinte `color`,
  filigrana `.holo__fil` con 4 remaches y sello con estrellas. Las otras (`gold`, `noir`…) siguen en `/doradas`.
- holo-card `missing` (te falta: gris, sin foil ni marco); marcas globales `.own-mark`, `.qty-tag`, `.missing-tag`.
- `ToastService.show(texto, icono)` + `<app-toast-host>` en `app.ts` (2,2 s, encima de las pestañas).
- `app-card-spread` (abanico de 1/2/3/5, `cardWidth`, `faceDown`), `app-trade-balance` (pista 0–3×, tope en 2×,
  `balanceText` puro), directiva `appStageTilt` (puntero/giroscopio, `--px`/`--py`/`--glare`, `sway` en reposo).
- Clases globales: `.rarity-pill`, `.btn--gold`, `.btn--line-danger`, `.badge--ok|ko|gold`, `.cnt`, `.segment`/
  `.segment__b` (con `.n`), `.stat-kpi`, `.progress-ring` (`--p`), `.medal(--silver|--off)`, `.meter(--gold|--dust)`,
  `.hl`, `.pulse-dot`, `.res--w|l|t`, `.pair-in` (`--d`). Página de pruebas: `/piezas` (sin menú, no guarda nada).
- **Ficha de carta (fase 2)**, `card-detail.component.{ts,html,scss}`: diálogo 600 | 1fr en el ordenador (flechas a los
  lados, ← → cambian, F gira, Esc cierra, foco atrapado) y hoja de DOS alturas en el móvil (asa: media con 3 cifras,
  alta con todo; barra de acciones abajo con un botón principal: comprar / fundir / convertir / Top 9). Escenario con
  `appStageTilt`, deslizar cambia de carta. `nav: CardNav` (posición, «Vienes de…», precarga de la siguiente) y `(step)`:
  colección (lo que se ve: rejilla filtrada o carpeta), inventario (lo filtrado) y resumen del sobre (lo mostrado); helpers
  `cardNavOf` / `stepIn`. Fundir con animación (destello, anillo, 6 copias que convergen, sello; `fuseGolden` mientras
  tanto). Convertir las repetidas de UNA carta (`dustDuplicates` con una entrada; ultra o mejor pide un segundo toque).
  Precio de los `prices/` de todos los juegos. **`missing`**: la carta que te falta abre la misma ficha (comprar con polvo,
  comodín, deseo y «La tienen nora y teo» → proponer cambio: `SocialService.holdersOf`, repetidas de otros, solo con
  cuenta). `craft-sheet` ya no existe. Toasts en favorita, deseo, Top 9, convertir, comprar y fundir.

### Holo inverso

Versión aparte de una carta: `CollectionEntry.reverseCount` / `collections.reverse_count` (0..count). Los sobres la
suman (`add_cards` con `reverse`), el polvo y los cambios gastan primero copias normales y conservan una inversa
(`dustPlan` en `dust.ts` = mismas reglas que `dust_duplicates` / `trade_move` en SQL); una inversa convertida da ×1,5.
Precios: `prices/<set>.json` (`v: 3`) guarda `r` (precio del holo inverso) y `noReverse` (cartas sin esa versión según
TCGdex `variants.reverse`). En XY/SM TCGdex trae variantes `"generated"` que siempre dicen "sin inverso": ahí no se
guarda `noReverse` y se usan los `reverseFor` del PackConfig. `reverseCheck(file)` lo resume (null = no se sabe). Con él: el sobre no saca inversos de cartas que no
lo tienen (p. ej. 30th), el valor usa `r` para las copias inversas y la colección muestra el **set maestro**
(cartas + inversos existentes). En la colección: marca "INV ×N" con brillo; en el detalle, Normal / Holo inverso.

### Inventario (`features/inventory`, rediseño v2, `/inventario`)

- Todas tus cartas de todos los juegos sin entrar en cada expansión. Resumen arriba: cartas, distintas, valor (€) y
  repetidas. Dos vistas: **Cartas** y **Por expansión** (por juego: distintas/total, %, copias, repetidas y valor de cada
  expansión, con enlace a su colección; orden más nuevas / más completas / más cartas / más valor).
- Carga: primero los `sets.json` de cada juego (sale "Por expansión" al momento) y luego cartas + precios de cada
  expansión con 6 a la vez (`mapLimit`), pintando según llegan (barra "Cargando tus cartas… N/M"). Los ítems se
  recalculan de `CollectionService.entries()` (polvo, favoritas y fundidas se ven al momento).
- Filtros (`inventory.ts`, puro y con tests): juego, rareza, estado (Repetidas, Fundidas, Nuevas = 7 días, Favoritas),
  texto (carta o expansión) y precio por carta. Ordenar: más valiosas (sin precio al final), rareza, recientes, copias,
  nombre. Ordenador: panel lateral fijo de 268 px + chips de filtros activos. Móvil: chips rápidos (juego y estados) y
  "Filtros" abre una hoja desde abajo (Esc o tocar fuera la cierra; "Ver N cartas"). Rejilla de 60 en 60 ("Ver más").
- Tocar una carta abre `card-detail` (la ficha de la colección). Imágenes que no cargan: carta de reserva
  (`useCardPlaceholder`) en la rejilla y la abreviatura del juego en lugar del logo de la expansión (`brokenLogos`).
- Casillas y desplegables con estilo propio GLOBAL (`styles.scss`: `input[type='checkbox']` oscura con borde y, marcada,
  azul de foco con el visto; `select option` en oscuro). Los `fieldset` con texto largo llevan `min-width: 0`.
- **Modo selección**: solo repetidas y nunca fundidas (las demás salen atenuadas). "Todas las repetidas" coge las de
  lo filtrado SIN ultra o mejor (las buenas se marcan a mano). "Convertir en polvo" (dos toques) deja siempre 1 copia
  (`dustPlan`, misma regla que el SQL). "Ofrecer en un cambio" (solo con cuenta): guarda lo elegido del juego con más
  cartas en `TradeDraftService` y va a Social → Amigos (`?tab=amigos`); al abrir el perfil del amigo sale ya marcado en
  "Le puedes dar".

### Portada (`features/games`, rediseño v2)

- En el móvil el título "Juegos" va en la barra de arriba; en el ordenador, título + buscador (filtra los juegos al
  escribir, Intro busca cartas en `/buscar?q=`, atajo "/" para enfocarlo).
- **Recompensa diaria**: de momento es el sobre del día (racha = `SeasonService.streak`); si ya está abierto se queda con
  "el siguiente, mañana" y enlaza al ranking de hoy. Pasará a sobre premium cuando existan.
- **Seguir**: las 4 últimas expansiones abiertas (de `getOpenings(120)`), con % y de foto la mejor carta que te salió en
  esos sobres (`pullScore`); carrusel en el móvil, 4 columnas en el ordenador.
- **Mis juegos**: los juegos con cartas tuyas (máx. 4, más cartas primero) con el primer trío del escaparate
  (`core/data/showcase.ts`), nº de expansiones, cartas y %. En el móvil y la tableta 2 por fila con el abanico arriba lo más grande que cabe (`--fan-scale` 0,66 / 0,9; antes era una columna, como la
  portada de antes); en el ordenador 4, con el abanico pequeño arriba a la derecha.
- **Todos los juegos**: chips de categoría (`core/data/game-meta.ts`: `gameCategory` TCG/Deportes/Videojuegos/Lucha y
  `gameAbbr` PK, OP, MTG…) y rejilla de fichas con la ilustración de su carta destacada (centro del primer trío del
  escaparate) y la abreviatura encima (3 columnas móvil, 5 tableta; en el ordenador, las que quepan de ≥140 px).
- En el ordenador la portada ocupa todo el ancho (sin el máximo de 1200 px de `.page`). Los juegos sin
  datos salen como "Próximamente". Las cuentas (expansiones y cartas por juego) se cargan en paralelo.

### Apertura de sobre

1. `PackService.open()` precalcula el sobre (semilla aleatoria) y precarga imágenes. Para no quedarse en
   "Preparando sobre" con mala cobertura: los dorsos se cargan en segundo plano, los precios (solo para saber qué
   cartas tienen holo inverso) esperan como mucho 2,5 s y a los 5 s se avisa de que la conexión va lenta.
2. Al primer gesto sobre el sobre: se pide el giroscopio y se guarda el sobre (`registerPack`),
   así no se pierde aunque el usuario salga a mitad.
3. `revealOrder` ordena de peor a mejor; las cartas desde `rare` salen boca abajo con carga
   (`CHARGE_MS` en `reveal-item.ts`: rara 500, holo 800, ultra 1200, ilustración 1400, especial 1800, hiper 2200).
   **Firmas por rareza (rediseño v2, fase 7)**: `components/rarity-fx.ts` (capas por rareza y fase, puro y determinista)
   + `app-rarity-fx` (las pinta escaladas a la carta; `layer="back"` detrás y `"front"` delante). Preaviso boca abajo
   (contorno, fuga de luz, brasas, iridiscencia, corona de oro), carga (escáner, barridos, latidos, pinceladas, auroras
   que convergen, grietas de oro), revelado (polvo, trazo verde, destello, prisma, golpe con 16 rayos, se pinta, aurora
   con esquirlas, corona con lluvia de oro y perla) y estela al pasar (líneas del color; chispas desde holo; monedas en
   hiper). Entrada de la cara en `.entry[data-entry]` (pop/golpe/se pinta/sube/corona; el giro lo hace el flipper).
   Aviso de debajo escalonado ("Algo brilla debajo…" / "…mucho debajo…", `omenHint`). Sin confeti de colores: el
   jackpot llueve oro y perla (hiper) o nácar, azul y rosa (especial). Con reducir movimiento: sin carga ni partículas.
   Probador: `/efectos` (la pila real con una carta de cada rareza, y el sobre con cada aviso; no guarda nada).
   **Sobre** (`booster-pack`): al EMPEZAR a rasgar (nunca cerrado: sin spoiler) sale la firma "pack" de la mejor rareza
   (`hintTier`; numerada = su rareza + sello "Nº ··/10" que parpadea; sobre dios = la de hiper más grande y oscureciendo
   la pantalla con `.pack__god-dim`, que va FUERA del sobre porque este se mueve y `fixed` dejaría de ser la pantalla),
   la línea de rasgado se enciende del color y la firma se apaga a los 900 ms de abrirlo. **Sonido** (`feedback.service`):
   rara = nota con eco; ultra = latidos que se aceleran en la carga (con vibración) y golpe al revelar; ilustración =
   pinceladas en la carga y antes del acorde; especial = coro brillante (`choir`); hiper = la fanfarria del jackpot.
   Ojo: no poner `filter` en elementos con `transform-style: preserve-3d` (rompe el flip).
   Safari (iPhone) podía dejar el dorso "pintado" encima de la cara tras el giro (especiales: temblor + jackpot): por eso
   la cara que no toca se oculta con `visibility` a mitad del giro (`.flipper .face--back` / `.face--front`). No quitarlo.
   El sobre (`booster-pack`) imita un envoltorio real: foil del color de la carta de portada (`core/pack/pack-art.ts`:
   `coverCard` elige una SIR/IR de un Pokémon de la expansión, `dominantColor` saca el color con canvas (lee la imagen
   con fetch + createImageBitmap: con <img> Safari reutilizaba la copia sin CORS y salía el color por defecto); las de
   optcgapi van por el proxy `/op-img/`), su ilustración recortada, logo y bordes dentados (máscaras CSS). La chispa sigue
   al dedo, la tira vuela y asoman las cartas (dorsos reales del juego con `<app-card-back>`, no siluetas). `packHint` (sin spoiler: con el sobre
   cerrado NO se muestra nada, solo al rasgar) tiene un fondo por categoría (`PackHint`: ultra plata, illustration nácar,
   special arcoíris, serial numerada —cromo y rejilla—, hyper oro, god cósmico; `.pack__bg`, "Fondos del preaviso" en
   el SCSS) y además pone el aviso detrás del sobre sin decir qué hay: halo, rayos que giran (de colores en "high"), anillo que late, chispas y temblor
   si es muy buena (`.pack__aura`, `.pack__rays`, `.pack__ring`, `.pack__spark`). Al rasgar, si había aviso, explosión corta
   (destello con el color del sobre, rayos disparados y onda; "Explosión al abrir" en el SCSS) que se apaga sola: no
   dejar un halo fijo detrás de las cartas.
   Aspecto "con cuerpo" (bloque final de `booster-pack.component.scss`): la ventana de arte de la carta de portada,
   ampliada (232 %) hasta cubrir todo el cuerpo sin desenfoque y con un degradado oscuro abajo; encuadre por juego
   con `[data-game]` (Yu-Gi-Oh! y Magic tienen el arte más abajo). Abombado del plástico (`.pack__pillow`), canto
   con grosor (`.pack__edge`) y sombra en el suelo. La tira de arriba lleva la misma
   ilustración oscurecida (`.pack__top-art`) para ir a juego, y abajo (`.pack__lower`) van el juego (`gameName`), el
   nombre de la expansión si no hay logo y el pie (tipo de sobre · nº de cartas). Comprobado con capturas de Chrome headless. Reverso del sobre: la misma ilustración en espejo y oscurecida
   (`.pack__art--mirror`, como vista a través del plástico) con la info encima.
   Ojo: el sobre se GUARDA al primer gesto de rasgar (aunque no se termine), para no perder cartas.
   Ordenador: Espacio / Intro rasgan el sobre sin tener el foco (`onDocKey`, `document:keydown`; no con la tecla mantenida
   ni sobre botones/campos) y debajo del aviso sale "o pulsa Espacio" (`.key-hint`, solo con ratón).
   En el revelado, ultra o mejor tiñen el fondo (`.tint`) e ilustración/especial/hiper lanzan partículas.
   **Aperturas (fase 8)**, las decide el tipo de sobre o el modo, nunca un menú:
   - **Rasgar** (normal): la tira se curva (−16° con `--tear`), luz por el corte (`.pack__cutlight`: perla si no hay
     nada; del color del aviso si lo hay), 6 chispas en la punta y, al abrir, las cartas salen en abanico (`fanTiers`,
     ~9° entre cartas; las de ultra o mejor con su borde) y se recogen antes de la pila (`opened` a 1.450 ms).
   - **Abanico** (Perfil → Ajustes → "Elegir el orden", `OpeningPrefsService`, localStorage `tb-open-fan`; no en duelos):
     `fan-reveal`, boca abajo en arco, tocas la que quieras y se ve en grande con su firma; "Revelar el resto".
   - **Sellado** — QUITADO (usuario, 02-12-2026: `sealed` = false en `pack-opening.page.ts`; los premium se rasgan). Era: (premium = carta buena asegurada: tienda con `min` —con Hit, Mega, Dorado, Leyenda— y los sobres con hit
     o dorados del pase): `pack-seal` encima del sobre real; mantener ~1,2 s (o Espacio), se recompone si sueltas, se
     parte en dos y la asegurada (la mejor) sale la primera. `sealedPack` se fija al preparar (el del pase se gasta al
     primer gesto). Jumbo/Potenciado no aseguran nada: rasgar.
   - **Duelo cara a cara**: si el rival ya abrió su sobre (`SocialExtrasService.duelFaceOff`), `duel-reveal` en vez de la
     pila: parejas de peor a mejor (`duel-pairs.ts`), GANAS/PIERDES/EMPATE, marcador y valor; gana la mejor carta (el
     resultado oficial sigue siendo `submit_duel`). Si el rival no ha abierto, apertura normal.
   - **Caja de 36**: no cambia (decisión del usuario).
4. Sonido y vibración: `shared/services/feedback.service.ts` (Web Audio sintetizado, sin archivos; en ultra o mejor
   un "golpe" de hit: bombo, barrido de brillo con eco y acorde en especial/hiper — `impact()`; patrones de
   vibración por tier). Preferencias por dispositivo en localStorage (`tb-feedback`), en Estadísticas → Ajustes;
   con prefers-reduced-motion la vibración empieza apagada.
5. Varios sobres seguidos: se eligen en la expansión (`?sobres=5`, 10 o caja de 36). Los sobres de la tanda salen uno
   tras otro (rasgar y revelar cada uno) y al final un **resumen general** (15 mejores). **No** hay resumen entre sobre y
   sobre (decisión del usuario, 01-12-2026: se probó y no le gustó). El título
   lleva "· sobre N de M". En el móvil el sobre y la primera carta quedan a la misma altura (arriba, sin centrar).
   **Ordenador** (≥1024): a pantalla completa (sin el ancho máximo de `.page`: su `overflow-x: clip` cortaba en un
   rectángulo los efectos de las cartas buenas) con el contenido centrado a 1.200 px; sobre con la cola a la izquierda
   (el mismo sobre en pequeño, `.qpack`) y "Qué puede
   salir" a la derecha (`packOdds`); revelando, la anterior a la izquierda, ficha (rareza, NUEVA, número, precio,
   "Primera copia / Ya la tenías") a la derecha y tira de huecos abajo (`reveal-stack` emite `position`); resumen con
   rejilla de 5 y panel (mejor carta, colección antes → después, valor, repetidas, polvo si las conviertes y XP:
   `summary-stats.ts`). "Ver en el muro" (Social) si salió holo o mejor: las tiradas buenas salen solas en el muro. "Saltar" va al resumen del sobre.
   Los botones del resumen van pegados abajo (`position: sticky`): por eso `.opening` usa `overflow-x: clip` y no
   `hidden` (hidden crea un contenedor de scroll y el sticky deja de funcionar).
6. Revelado (`reveal-stack`): la carta sigue al dedo con inclinación 3D y se lanza con la velocidad del gesto
   (`fling`); si la de debajo es ultra o mejor, su borde brilla y sale "Algo brilla debajo…" (anticipación); al
   revelar ultra o mejor aparece un rótulo grande con la rareza (`hit-banner`) y en especial/hiper tiembla la pila.
   Todo con alternativa sin movimiento (prefers-reduced-motion). Tests en `reveal-stack.component.spec.ts`.
   Mantener pulsado (380 ms quieto) hace que las cartas pasen solas cada 430 ms hasta soltar (`holding`); en el
   ordenador, Espacio / Intro / → pasan la carta (mantener la tecla = seguidas) y Esc salta.
   "Saltar" (`skip`) no va directo al resumen: se para en la siguiente carta NUEVA o buena (ultra o mejor,
   `nextStop`); el botón dice siempre "Saltar" (decir "Ir a la buena" / "Ir al resumen" era spoiler; columna propia en
   `.counter`, no se monta sobre el número). Tras saltar NO se pinta la carta de antes (`skipped`): quedaba encima de la actual (más
   z-index) y tapaba la buena, que se giraba debajo y solo se veía un dorso.
   Jackpot de especial/hiper (rayos, ondas, confeti y sonido de campanas, `showJackpot` + `FeedbackService.jackpot`):
   activado (`JACKPOT_FX` y `jackpotSound`; aprobado por el usuario con la página de prueba).
7. Reverse holo: foil fuera de la ilustración, con barrido lento en reposo y etiqueta "Holo inverso" en el resumen.
8. Estilo por rareza alta (holo-card y miniaturas de la colección): marco animado propio de cada nivel — ultra plata
   pulida, ilustración nácar que gira, especial arcoíris, hiper oro — (`.holo__frame` / `.cell::after`, máscara de
   borde + `@property` para girar el `conic-gradient`); especial e hiper además purpurina que parpadea
   (`.holo__sparkles`) y brillo que respira; hiper un destello que cruza (`.holo__streak`). En reposo el foil de esas
   rarezas se mueve solo. Todo se apaga con prefers-reduced-motion.

## Tests

- `core/pack/pack-opener.spec.ts`: determinismo, tamaños, distribución estadística con semilla
  (20.000 sobres, tolerancia 4,5σ), fallback, reverse, orden de revelado.
- `core/collection/collection.service.spec.ts`: IndexedDB real con BD aleatoria, lógica de "¡NUEVA!".
- `core/pack/completion-sim.spec.ts`: simulación determinista y detección de cartas inalcanzables.
- `core/collection/local-import.spec.ts`: importación local → cuenta (una vez, reintento sin duplicar).
- `core/auth/auth.guard.spec.ts`: `adminGuard`.

## Próximos pasos

1. Ejecutar `npm run ingest:pokemon` con red para tener todas las expansiones (y revisar rarezas
   nuevas en `pokemon-rarities.ts` / pesos por era).
2. Afinar `PackConfig` por expansión con pull rates reales (SWSH Trainer Gallery, sets especiales,
   sobres sin reverse, etc.).
3. Alojar imágenes propias (Supabase Storage / Vercel Blob) y cachearlas en el SW
   (las respuestas opacas cross-origin no siempre se cachean).
4. Notificaciones de intercambios recibidos (ahora solo el contador en la pestaña Cambios).
5. Dragon Ball Fusion World: hecho (TCGCSV). Falta español y precios.
6. Actualizaciones de la PWA instalada: `shared/services/app-update.service.ts` (SwUpdate) busca versión nueva al abrir,
   al volver a la app y cada 30 min; si llega en los primeros 6 s recarga sola (salvo abriendo un sobre), si no
   muestra "Nueva versión disponible · Actualizar".
6. Despliegue en Vercel: `vercel.json` (build `npm run build` → `dist/tcg-booster/browser`, rewrite SPA a
   `index.html`, sin caché para index/ngsw, caché inmutable para los JS/CSS con hash). Los avisos push solo
   funcionan en el despliegue (HTTPS + service worker).
7. Iconos propios: hechos (monograma "TB" sobre dos cartas holo, `public/icons/*`, generados con Chrome headless).
