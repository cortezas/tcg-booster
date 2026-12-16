# Social

Detalle sacado de CLAUDE.md (se lee solo cuando hace falta).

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
LEGO no se cambia ni se vende (09-12-2026): fuera de `TRADE_GAMES` (`social-game.ts`), sin «Vender» en la ficha
ni en «Vender una repetida», y en el servidor triggers `trades_no_lego` / `market_no_lego` (migración
`20261219000000_lego_no_trade.sql`; bolsas = ids `bq-…`).
Cambio justo (`core/social/trade-balance.ts`, solo en el cliente): lo que pides no puede valer más del doble de lo
que das (valor = `CRAFT_COST` por nivel); regalar sí se puede. La barra de proponer avisa y desactiva el botón.

**Límite diario de cambios** (11-12-2026, a petición del usuario: para que se use el mercadillo): como mucho
`DAILY_TRADE_LIMIT` = 3 cambios ACEPTADOS al día por persona (día de Madrid), contando los que propone y los que acepta
(con 7 días de datos: mediana 1-4 al día, algunos 8-12). En el servidor, trigger `trades_daily_limit` (migración
`*_trade_daily_limit.sql`, como `trades_no_lego`): al proponer mira a quien propone (`daily_trade_limit`); al aceptar,
a los dos (`partner_trade_limit` si es el otro), con bloqueo por usuario para que dos aceptaciones a la vez no se
cuelen; si salta, el cambio entero se deshace y la propuesta sigue pendiente. En la app (`core/social/trade-limit.ts`,
con tests): «Cambios hoy: x de 3» en Cambios y aviso antes de proponer o aceptar.
Además, **1 cambio con carta dorada al día** (rareza híper, la del brillo dorado; las fundidas no viajan en un cambio):
`DAILY_GOLDEN_LIMIT` = 1 cambio aceptado con alguna dorada por persona, dada o recibida, y como mucho 1 dorada por cada
lado (híper por híper sí). Migración `*_trade_golden_limit_v2.sql` (el mismo trigger: `golden_trade_limit` /
`partner_golden_limit`; cuenta el `tier` de las líneas). La v1 contaba cartas y bloqueaba un híper por híper sin haber
cambiado ninguna (16-12-2026). En la app: «Cambios con dorada: x de 1» y aviso con el nombre de las doradas.

Rutas: `/buscar` búsqueda global (`?juego=&q=`) · `/:gameId` expansiones · `/:gameId/:expansionId` colección · `/:gameId/:expansionId/open` abrir sobre · `/perfil` (`/stats` redirige) · `/ajustes` · `/temporada` · `/tienda` · `/inventario` · `/social` · `/social/:username` · `/admin` (solo admin) · `/login`.

### Social en tiempo real (`SocialService.live`)

**Tráfico (16-12-2026, aviso de Supabase por pasar el límite de egress del plan gratis, 5,5 GB/mes):** el muro
(`SocialService.activity`) guarda lo descargado y al refrescar solo pide los sobres nuevos (`id >` el último); antes
cada sobre de cualquiera hacía que cada Social abierto bajase los 120 últimos enteros (~400 KB, hasta cada 10 s). El
perfil de un amigo recarga su colección entera como mucho cada 5 min (antes 20 s). Cualquier recarga nueva por tiempo
real tiene que ser incremental o muy espaciada.
**Colección incremental** (`collection-sync.ts`, migración `20261229000000_collections_updated_at.sql`, aplicada el
16-12-2026): `collections.updated_at` (disparador `collections_touch`, `clock_timestamp()`) e índice `(user_id,
updated_at)`. `SupabaseCollectionRepository.getAll` guarda una copia en IndexedDB (`tcg-booster-sync`, por usuario) y
solo pide las filas con `updated_at >=` la última vista − 5 min; entera sin copia o una vez al día. Las filas no se borran
nunca (polvo/venta dejan `count` a 0), salvo `clear()`, que borra también la copia. Antes cada arranque bajaba la
colección entera (hasta 16 páginas): ~35.500 páginas en 18 días, lo que más tráfico gastaba.

Canal de Supabase Realtime (`postgres_changes`, respeta RLS) sobre `pack_openings`, `golden_cards`, `trades`, `duels` y
`market_listings` (migración `*_social_realtime.sql`, publicación `supabase_realtime`). No pinta filas sueltas: recarga
el resource que toque, como mucho una vez cada 10 s (20 s en el perfil del amigo, filtrado por `user_id`) y solo con la
pestaña visible. Se da de baja al salir (`DestroyRef`). Desde el 06-12-2026 `onChange` recibe las tablas que han
cambiado y Social recarga solo lo suyo (un sobre → muro; un duelo → duelos…), no todo.

### Avisos push (`core/social/push.service.ts`)

SwPush + `push_subscriptions` + Edge Function `notify` (`test`, `trade` tras proponer/responder, `market` al vender
en el mercadillo, `duel` al retar y al terminar un duelo, `streak` diaria
por pg_cron con cabecera `x-cron-secret`). Claves VAPID: pública en `environment.push.vapidPublicKey`, privada solo
en secretos de Supabase. Sin clave pública el interruptor no aparece. Activación: `docs/supabase.md → Avisos push`.

**Avisos que no llegaban (11-12-2026)**: la suscripción solo se guardaba al pulsar «Activar avisos»; si el móvil la
renovaba o se activó en otra versión, el interruptor (que mira el `SwPush` del dispositivo) salía encendido y el
servidor no la tenía (solo 5 personas guardadas). Ahora `PushService.sync()` (desde `app.ts`, 4 s tras entrar con
sesión) la vuelve a guardar si el permiso está dado, la crea si el móvil no tiene y la rehace si se hizo con otra
clave VAPID (`sameKey`). `notify` apunta cada envío en `push_log` (migración `*_push_log.sql`, solo service key:
usuario, tipo de aviso, host de Apple/Google, código y error; «sin suscripción» si no hay a dónde) y manda con
`urgency: 'high'`. Para ver qué pasa: `select * from push_log order by created_at desc`.
**La causa de verdad**: `service_role` no tenía permisos en ninguna tabla (el proyecto no los da por defecto), así
que `notify` leía las suscripciones con error, lo ignoraba y no mandaba nada a nadie. Migración
`*_service_role_push.sql` le da solo lo que usa `notify`; ahora un error de lectura queda en `push_log`
(«lectura: …»). **Toda Edge Function que lea o escriba tablas con la service key necesita su `grant … to service_role`.**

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

### Piezas de la fase 13 (Mercadillo y perfil del amigo; `docs/rediseno-fase13/`)

- `shared/components/market/`: `market.ts` (tipo `ListingView`, `listingFlag`, `priceMode`, `dealIds` = chollo si el
  precio ≤ 60 % de la mediana de su rareza con 3+ anuncios, si no del sugerido `CRAFT_COST/2`; con tests),
  `app-listing-card` (carta + `.flag` Te falta / La tienes ×N / Tu anuncio + Chollo, `flying` = «¡Comprada!» que vuela,
  `gone` = llegas tarde), `app-price-button` (comprar / te faltan N / editar), `app-dust-box`, `app-market-shelf`.
- `shared/components/trade-pick/`: `TradeItem`, `trade-values.ts` (suma, tope 2×, posición del marcador; con tests),
  `app-pick-card` (`aria-pressed`, anillo perla + ✓), `app-group-header` (plegable), `app-mesa-row`, `app-trade-mesa`
  (Recibes → balance → Das → botón; huecos vacíos; enviada con abanicos y «Cancelar propuesta»), `app-trade-tray` (móvil,
  fija sobre las pestañas; oculta ≥ 1024 px).
- Globales en `styles.scss`: `.flag(--need|--have|--mine|--deal)`, `.fly` (950 ms hacia Inventario), `.stamp-in`,
  `.gone`, `.btn--sm`. Todas con muestra en `/piezas`.

### Mercadillo (fase 13.2, `features/social/market-tab.component.*`)

- `app-market-tab` (input `me`, `reload()` público para el tiempo real): cabecera con polvo, «Mis anuncios» y
  «Vender una repetida»; estante (Te faltan y están a la venta / Chollos / Recién puestas); filtros en la URL
  (`juego`, `exp`, `rareza`, `faltan`, `inverso`, `orden`, `q`); en el móvil van en una hoja.
- Comprar: hoja de confirmación (precio, tu polvo, te quedan, Cardmarket si hay). Al comprar, la carta vuela
  («¡Comprada!») y se refresca la colección. Si `buy_listing` responde `not_open`, aviso «Llegas tarde» con quién se la
  llevó (`listingBuyer`, lee `buyer → profiles`) y sin cobrar nada.
- Mis anuncios: cambiar precio (`update_listing_price`; si la migración no está aplicada, retira y vuelve a poner con
  `isMissingObject`), retirar y «vendido este mes» (`soldThisMonth`).
- Vender: repetidas (count ≥ 2) con buscador y chips, panel de precio con sugerido (`CRAFT_COST/2`), coste de fabricar,
  Cardmarket, quién la vende ya y atajos −20 % / Sugerido / +20 %.
- `listings()` baja hasta 500 anuncios abiertos (el chollo se calcula en el cliente).
- Migración `20261203000000_market_price.sql` (`update_listing_price`): **sin aplicar en producción**, va con las demás
  el día del lanzamiento.
- Filtros: «Juego» lista todos los juegos (no solo los que tienen anuncios); con un juego elegido, «Expansión» lista
  todas las suyas. Los anuncios antiguos sin `expansionName` en el jsonb toman el nombre del catálogo.

### Perfil de un amigo (fase 13.3, `features/social/friend.page.*`)

- Ruta `social/:username` (`?retar=1` abre la hoja de duelo al entrar). Ocupa todo el ancho (`max-width: none` sobre
  el tope de `.page`). Cabecera: puntos · completas · juegos · puesto del ranking (calculado en el cliente con el
  ranking y `expansionCounts`), «Retar a un duelo» y «Proponer cambio». Las medallas y el nivel de temporada del
  diseño no se pintan (no hay datos públicos de otro usuario).
- Aviso de cambio pendiente (`pendingWith`): suyo → «Responder» en Cambios; tuyo → «Esperando su respuesta» y la mesa
  muestra la propuesta enviada (cancelable).
- Pestaña Cambiar: desplegable con todos los juegos («Nombre · N cartas»; por defecto el último elegido o el que
  más cartas tiene), «Te puede dar» / «Le puedes dar», buscador + expansión + rareza + orden, grupos por expansión
  plegables (las 3 primeras abiertas) con la primera fila ajustada al ancho (ResizeObserver) y «Ver N más».
- Mesa (`app-trade-mesa`) en una columna de 380 px en el ordenador; en el móvil, bandeja fija + hoja. Se guarda por
  amigo en localStorage (`tb-mesa:<usuario>`, `friend-trade.ts`, con tests) y se descartan las cartas que ya no valen.
- Pestaña Su colección: vitrina (o una línea si no tiene), comparativa tú/él por expansión del juego (10, +20) y sus
  mejores tiradas recientes (`ExtrasService.recentPullsOf`: `pulled_cards` de 30 días por puntuación; si no hay, de
  siempre).
- `app-duel-sheet` (`duel-sheet.component.*`): la hoja de retar sale de la pestaña Duelos y se reutiliza aquí con
  `fixed` (sin elegir amigo, cabecera «Retar a {nombre}»).

### Polvo en los cambios (10-12-2026; en producción desde el 10-12-2026)

Por qué: el Mercadillo casi no se usa (32 ventas en 10 días; lo que queda en venta pide de mediana 25.000) y los cambios
sí (59 aceptados). En vez de cobrar o limitar los cambios, se puede meter polvo: «mi carta + 2.000 por la tuya».
- `trades.offer_dust` / `request_dust` (0–5.000.000, solo una de las dos > 0). Siempre con al menos una carta: nada de
  pasar polvo a pelo entre cuentas. `propose_trade(..., p_offer_dust, p_request_dust)` (la firma vieja de 3 argumentos se
  borra; las llamadas antiguas siguen valiendo) comprueba el polvo de quien propone; `respond_trade` mueve cartas y
  polvo en la misma transacción (`trade_move_dust`, bloquea la cartera que paga); si ya no llega, `insufficient_dust`.
- App: `TradeService.propose(to, offer, request, {offer, request})` solo manda el polvo si hay (un cambio sin polvo
  funciona con el servidor antiguo); `load()` detecta si existe la columna (`dustReady`) y sin ella no se ofrece.
  `app-trade-mesa`: «+ Polvo» en Recibes (pedir) y en Das (dar), campo numérico con atajos 500–10.000 y el tope de tu
  polvo; el polvo cuenta en el balance como una carta (mismo límite 2×). Bandeja de Cambios: fila «✦ Polvo» en cada
  lado, totales y balance con el polvo, «1 carta + ✦ 2.500» en los que esperas y en el historial. Vista previa en
  `/piezas` (mesa con 20.000 de polvo y dos cambios de ejemplo con polvo).

### Repaso de la fase 13 (13.4)

- Teclado: todas las cartas elegibles (`app-pick-card`), anuncios, estante y cabeceras de grupo son `<button>` con
  `aria-pressed`/`aria-expanded` y `:focus-visible`; las hojas del Mercadillo y del perfil atrapan el foco y se cierran con Esc.
- Reducir movimiento: lo cubre la regla global de `styles.scss` (más `.fly`/`.stamp-in`/`.pair-in` sin animación); las
  cartas holo pausan sus animaciones fuera de pantalla (`is-offscreen`).
- Rejillas largas sin pintar todo de golpe: escaparate del Mercadillo de 48 en 48 y «Vender una repetida» de 60 en 60
  (se reinician al cambiar filtros), y en el perfil del amigo grupos plegados con una fila y «Ver N más». Nunca se
  esconde nada sin «Ver más».

## Llamadas más rápidas (05-12-2026)

- El id del usuario sale de la sesión guardada (`SupabaseClientProvider.userId()` / `auth.getSession()`), no de
  `auth.getUser()`, que iba al servidor de login en CADA operación (colección, sobres, mercadillo, duelos, títulos). La
  seguridad no cambia: RLS y funciones SQL usan `auth.uid()` del token.
- Caché de 60 s en `SocialService` también para `collectionOf` (páginas de 1000 en paralelo; la primera trae el total),
  `topPulls`, `newCardsSince` y `profileByUsername` (5 min). El tiempo real del perfil del amigo borra su colección
  cacheada (`forgetCollection`) antes de recargar.
- `ExtrasService.challengePoints()`: paginada (pasaba de 1000 filas con unas semanas de retos) y con caché de 60 s que
  se borra al reclamar un reto.
- Mercadillo (05-12-2026): las cartas en venta (`app-listing-card`) y las repetidas para vender o cambiar (`app-pick-card`)
  van con `<app-holo-card calm>` y `content-visibility: auto` (como el inventario y el buscador); `overflow-clip-margin`
  deja ver el halo y la subida al pasar el ratón, y la carta que vuela a Inventario se pinta entera (`is-flying`).
- Perfil del amigo → Cambiar (05-12-2026): cada carta lleva «Te falta» (lo que te puede dar) o «Le falta» (lo que le
  puedes dar) (`app-pick-card [badge]`). La expansión se elige con pestañas arriba (`expChips`, con su nº de cartas, de la
  que más tiene a la que menos, y «Todas» al final); sin elegir se abre la que más cartas tiene (`selExp`) en vez de
  apilar todas y tener que bajar hasta el final. El desplegable de expansión se quitó (quedan Rareza y Orden).


## Base de datos saturada con varios en Social (06-12-2026; en local, sin subir)

Síntoma: con varios amigos a la vez, cartas que no cargan y sobres que se quedan colgados, sobre todo si alguien está en
Social, Mercadillo o Cambios. `pg_stat_statements` (desde el 28-11): picos de 7-8 s en casi todo (el tiempo máximo) y
guardar un sobre, normalmente 7 ms, hasta 4,6 s. Causas y arreglo:

- **Agregados de Social por usuario**: `social_leaderboard` (2,4 s), `social_tier_counts` (1,2 s), `social_best_pulls`
  (0,7 s) se calculaban en cada visita de cada uno. Migración `20261207000000_social_snapshots.sql`:
  `social_snapshot(clave)` guarda el resultado en `social_snapshots` y lo recalcula como mucho una vez por minuto para
  todos (cerrojo `pg_try_advisory_xact_lock`; mientras uno recalcula, los demás reciben el anterior). El cliente
  (`SocialService.snapshot`) vuelve a las funciones de siempre si la migración no está (`db-missing`).
- **Pase de temporada**: al arrancar se bajaban todos los sobres de la temporada con sus cartas (hasta 6.600 sobres,
  ~15 MB). Ahora `my_opening_digests(desde)` (misma migración) devuelve un resumen por sobre (≈300 KB) y el cliente
  suma XP y retos con `OpeningDigest` (`core/economy/opening-digest.ts`, `digestXp`, `addDigestToDay`; tests de que da
  lo mismo que `packXp`/`addToDay`). Sin la migración, como antes.
- **Pity y portada**: releían los 60/40 últimos sobres con sus cartas en cada sobre (11.000 lecturas). Ahora
  `CollectionService.recentOpenings(n)` los guarda en memoria y añade delante cada sobre nuevo.
- **Perfil**: se bajaba TODO el histórico (hasta 23.000 sobres) en cada visita y tras cada sobre. Ahora
  `CollectionService.allOpenings()` una vez por sesión. Pendiente: pasar logros/cartas por rareza al servidor
  (`pulled_cards` ya tiene las cartas por rareza) para no bajarlo nunca.
- Tiempo real: ver arriba (10 s / 20 s y solo lo que cambia).

### Avisos de Social estés donde estés (09-12-2026)

`core/social/social-alerts.service.ts` (arranca en `app.ts` con sesión): un canal de tiempo real con solo tus filas
(`trades` INSERT `to_user=yo` y UPDATE `from_user=yo`, `duels` INSERT `opponent=yo` y UPDATE `challenger=yo`,
`market_listings` UPDATE `seller=yo`) → aviso con botón («Ver»/«Jugar» → la pestaña de Social que toca): te proponen
un cambio, lo aceptan/rechazan, te retan, termina tu duelo (ganas/pierdes/empate) o te compran algo. `ToastService`
admite `action` (botón) y dura 6 s si lo lleva (2,2 s si no); uno nuevo sustituye al anterior. Los avisos grandes de
`app.ts` (nivel, tasación lista, colección subida: 7 s; misión completada: 5 s) también se van solos, y solo cuentan
mientras se ven (en un sobre se esconden). Barra fina arriba (`.nav-progress`) si cambiar de pantalla tarda >150 ms.

### Rendimiento

**16-12-2026**: otra vez lento con la CPU al límite. Migración `*_perf_card_owners_snapshot_ttl.sql`: índice
`collections (card_id, count desc)` para «¿quién tiene esta carta?» (recorría la tabla: 150-650 ms) y `social_snapshot`
pasa de 60 s a 5 min. Lo que más gasta de forma continua es Realtime (`pack_openings` en la publicación: ~9 s de CPU
por minuto) y `my_opening_digests` (~2 s por arranque en cuentas con muchos sobres); si vuelve, mirar ahí o subir el
tamaño del servidor.
