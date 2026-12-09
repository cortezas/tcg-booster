# Economía, pase, tienda y doradas

Detalle sacado de CLAUDE.md (se lee solo cuando hace falta).

### Economía (`core/economy`)

- **Límite diario: 5.000 sobres por persona** (04-12-2026; antes 3.000) (barra "Hoy te quedan N de 5.000" en la portada) (`DAILY_PACK_LIMIT` en `economy/limits.ts`, duplicado en SQL
  `daily_pack_limit()`, migración `*_daily_pack_limit.sql`). Había quien abría 8.000+ al día con cajas. El servidor
  lleva un contador aparte (`pack_daily_counts`, día de Madrid; borrar sobres no lo baja) que sube con un trigger
  antes de insertar en `pack_openings` y falla con `daily_pack_limit` al pasarse. El sobre del día no cuenta.
  `registerPack` guarda primero el sobre y luego las cartas (si el límite salta, no se suma nada).
- **Sobres extra de hoy (admin)** (06-12-2026; migración `20261207100000_admin_pack_bonus.sql`, aplicada y subida): en
  Admin → usuarios, cada persona enseña «Hoy N de 5.000 sobres» y botones +500 / +1.000 / Quitar extra. Se guarda en
  `pack_daily_bonus` (persona + día de Madrid) y el trigger `pack_limit_check` permite `daily_pack_limit()` + el extra
  de hoy; al día siguiente vuelve al límite normal. RPC `admin_grant_packs(p_user, p_add)` y `admin_packs_today()`,
  solo admin. El cliente suma el extra al límite (`CollectionService.packLimitToday`, barra de la portada). Sin la
  migración, el panel no enseña la fila y la app sigue con 5.000.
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
  Trofeos de montaje de LEGO (`LEGO_TROPHIES`): ver `juegos.md` → LEGO.
- **Puntos** (`points.ts`, en Estadísticas y ranking de Social por defecto): 1 por carta distinta + extra por rareza
  sacada de sobres (rara 2 … hiper 50) + 250 por expansión completa + 25 por expansión a ≥50 % + 50 por juego.
  Mismo cálculo para todos: amigos con `social_expansion_counts` + `social_tier_counts` (SQL, desde
  `pack_openings`) y los totales de las expansiones. Si cambias los valores de `POINTS`, cambian para todos a la vez.

### Valor de cada carta según su expansión (03-12-2026; `core/economy/card-value.ts`)

- El precio ya no depende solo del color: `V` = cada cuántos sobres sale UNA carta concreta en su expansión (mismos
  pesos que la apertura, tope 10.000 desde el 04-12-2026; antes 25.000 y fabricar llegaba a 2,1 millones). **Todas las expansiones dan el mismo polvo por sobre** (`DUST_PER_PACK` = 55 de
  media si conviertes todo; p10–p90 52–58) para que no compense abrir siempre las mismas: **convertir** una copia =
  55 × V / cartas de la expansión que salen en sobres (mín. 1; inversa ×1,5). **Fabricar** = 1,5 × el polvo de los V
  sobres que tardarías en sacarla (`CRAFT_SHARE` × V × 55), redondeado (`niceRound`), con mínimo por color
  (`CRAFT_FLOOR`: ultra 1.000, ilustración 3.000, especial 15.000, hiper 40.000): depende solo de la dificultad.
  Con el 60 % inicial, y 500-900 sobres al día por jugador en producción, una dorada difícil (Mega Hyper Rare, 1 de
  cada 1.354) costaba 45.000, un día de polvo: las colecciones se acabarían enseguida. Ahora 110.000; fabricar es para
  la carta que te falta, no un atajo. Rarezas que no salen en sobres: precio del tier.
- **Manda el color** (03-12-2026; el usuario vio en One Piece naranjas más caras que doradas). Por proporciones, una
  rareza de color bajo puede salir menos que una de color alto (One Piece: muchas Alternate Art y pocas Manga Rare;
  Digimon: Alternate Art comunes rarísimas; Yu-Gi-Oh!: Rare frente a Super Rare). Antes había cruces en cientos de las 1.203
  expansiones; ahora 0: **fabricar** de un color siempre > el más caro de los colores de debajo (si no, sube a
  `TIER_STEP` 1,1 × ese), y **convertir** igual, pero recortando las de abajo (`dustByTier`) y reescalando a 55 por
  sobre (subir las de arriba inflaba el polvo: hasta 340 por sobre en Digimon EX-07). Test en `card-value.spec.ts`.
  Detalle y números:
  `docs/economia/propuesta.md` y `auditoria.md` (`npm run economy:audit`).
- `npm run economy:values` genera `src/assets/data/card-values.json` (cliente, ~30 KB gzip) y `supabase/card-values.sql`
  (rellena `public.card_values`). **Regenerar al ingerir expansiones o tocar pesos/colores** y aplicar el `.sql` en
  producción (con permiso).
- Cliente: `CardValuesService` (`craft`, `dust`, `suggested`) con `ValueRef` {gameId, expansionId, rarity, tier}; sin
  dato, `CRAFT_COST`/`DUST_VALUE`. Lo usan la ficha (comprar, convertir, vender), Colección e Inventario (convertir),
  resumen de apertura, Mercadillo (sugerido, chollo = ≤ 60 % del sugerido de ESA carta, orden «Chollos»), cambios
  (balance; las líneas nuevas llevan `gameId`/`expansionId`, las antiguas toman los de tu colección o el tier).
- Servidor (migración `20261203010000_card_values.sql`, sin aplicar): tabla `card_values`, `card_craft_cost`,
  `card_dust_value`, `craft_card` de 5 argumentos (con `p_rarity`; la app usa la de 4 si falta) y `dust_duplicates`
  con la rareza de cada línea. Mercadillo con tope 5.000.000 (`list_card`, `update_listing_price`, constraint).
- **Tienda por expansión** (`shopPrices` en `card-value.ts`, `shop-prices.json`, migración
  `20261203020000_shop_by_expansion.sql`, sin aplicar): con precio fijo, el valor de lo asegurado variaba muchísimo
  según dónde lo abrieras (un Leyenda de 60.000 daba de media una carta de 12.000 en One Piece EB-05 y de 1.700.000 en
  algunas de Weiss Schwarz): solo se usaría en 4 expansiones. Ahora Hit, Mega, Dorado y Leyenda cuestan
  `SHOP_SHARE` (2) × 55 × cada cuántos sobres sale de media algo de ese color o mejor en ESA expansión (Mega = 1,5 × Hit
  + 2.500; mínimos `SHOP_FLOOR` 1.000/4.000/5.000/10.000). Ej.: One Piece OP-06 1.000/4.000/5.000/21.000, Pokémon me06
  1.000/4.000/5.500/150.000. Se compran **para una expansión** y solo se abren en ella (clave de inventario
  `kind@juego/expansión`, `shopKey`; en Supabase `shop_packs.game_id/expansion_id`, `shop_buy_many` y `shop_use` de 4 y
  3 argumentos; las viejas ya no venden esos cuatro). Premium, Jumbo y Potenciado siguen con precio fijo. «Tus
  sobres» muestra de qué expansión es cada uno; los guardados antes del cambio se abren donde elijas.
  La rareza la manda el cliente (como antes el tier): como mucho puede cobrar otra rareza de la misma expansión.
- Colores corregidos (03-12-2026): Pokémon `Rare Ultra`/`Ultra Rare`/`LEGEND` → naranja; Yu-Gi-Oh! `Ultimate Rare` →
  blanca; Dragon Ball FW `SR Alternate Art` → blanca; juegos automáticos en `auto/auto-tier-overrides.ts` (Union Arena,
  Vanguard, Hololive, Grand Archive…). Expansiones con colores amontonados o sin blanca/dorada: de 147 a 43.

### Premio por completar una expansión (08-12-2026)

- Con todas las cartas de una expansión, sus cartas se fabrican a **mitad de precio** (`COMPLETE_DISCOUNT`,
  `completeCost`, `isExpansionComplete` en `dust.ts`). En la ficha de una carta que tienes sale «Expansión completada ·
  Comprar otra copia por N» (copias para fundir o para las misiones x2/x4); en la colección, «Premio: sus cartas, a
  mitad de precio» o «Complétala y sus cartas te costarán la mitad».
- Servidor: `20261216000000_complete_discount.sql` crea `expansion_sizes` (cartas de cada expansión; la rellena
  `supabase/card-values.sql`, que se aplica DESPUÉS) y `craft_card` cobra la mitad si `expansion_complete()` (cartas
  con `count > 0` ≥ tamaño). Sin fila no hay descuento. Las misiones de completar ya daban polvo y un sobre con hit.

### Cajas de CS2: polvo por grupo, límite propio, comprar y vender (06-12-2026)

- **Polvo de los ★ por grupo**: `PackConfig.groupDust` (en `cs2.pack-configs.json`: `["Excepcional"]`) hace que
  `expansionValues` calcule el polvo de esa rareza como si todos los ★ fueran una sola carta (V = cajas por ★, ~192).
  Antes cada cuchillo concreto valía el tope (5.000 ✦) y una caja daba ~13 ✦ solo de ★. Ahora: ★ 1.175, Encubierto 955,
  Clasificado 286, Restringido 96, Grado militar 27 (una caja da de media lo mismo que un sobre, `DUST_PER_PACK`).
  Fabricar (comprar) sigue siendo por objeto concreto: un cuchillo concreto cuesta 410.000–830.000 ✦.
- **Límite de 300 cajas al día** (`DAILY_CASE_LIMIT`, `CASE_GAMES` en `limits.ts`), además de contar para los 5.000.
  `CollectionService.packsLeftToday(gameId)` devuelve el mínimo de los dos (`casesLeftToday`, con
  `countGamePacksToday` del repositorio). En el servidor, con la migración `*_cs2_contracts_case_limit.sql` (sin aplicar aún).
- **Comprar y vender desde la caja**: en la inspección de un arma de `/cs2/:caja`, «Comprar por ✦ N» (lo mismo que
  «Comprarla» en las cartas: `collection.craft` con el precio de `card-values.json`) y «Vender repetidas» (convierte las
  copias de sobra; se queda 1, la StatTrak™ si la hay). En el inventario, «Vender repetidas · ✦ N».

### Contratos (06-12-2026; `core/economy/contract.ts`, `features/contracts`, ruta `/contratos`)

Como los de CS2: metes repetidas de una rareza y te llevas una de la siguiente. Siempre se queda 1 copia de cada.
- Escalera (`contractLadder`): rarezas que salen en sobres, ordenadas por color y, dentro del color, de la que más sale
  a la que menos. Hacen falta `max(10, round(2 × p(entrada) / p(salida)))` (5 si la de salida va por grupo, los ★); en
  CS2 da 10, 10, 10 y 5 Encubierto → ★. No se ofrece un escalón que pida más de 50.
- Armas: de cajas distintas a la vez; el resultado sale de una de esas cajas con peso = armas metidas de cada una
  (`pickContractExpansion`) y desgaste = media del de las que metes (media de sus floats en el historial,
  `meanFloats`). Normales o StatTrak™, sin mezclar; los guantes nunca salen StatTrak™.
- Cartas: de una expansión; la nueva sale de ella, normal (se pueden meter inversas).
- Repositorio: `tradeUp(consume, output, float)` (IndexedDB: una transacción; el desgaste de lo sacado en contratos va
  en `meta` → `contract-floats`, que `bestFloats` mezcla con el del historial). Supabase: `trade_up`
  (si aún no existe, `ContractsUnavailableError`).
- Entradas: «Contratos» en el menú lateral (Jugar), botón en el inventario y «Hacer un contrato» bajo «Abrir caja» en
  las cajas de CS2.
- Pantalla (diseño de Claude Design, `Downloads/contratos-diseno`; se hace por partes): escalera de pasos arriba
  (candado y «Te faltan N» si no llegas). El **sello** (`shared/components/contracts/sello-contrato.component.ts`,
  solo dibuja; la página le pasa una `SelloVista`): huecos en círculo con lo metido (tocar uno lo saca), núcleo con
  «7/10» y aro del color de entrada al de salida, «Listo para firmar» al llenarse, anillo exterior con lo que puede
  salir y el sello «Firmado». Repetidas con `aria-pressed` y la insignia de sus huecos; Rellenar mete primero lo que
  menos polvo vale. Ordenador: repetidas | sello | «Puede salir» (330 | 440 | resto). Móvil: sello arriba, pestañas
  «Tus repetidas / Puede salir» y barra fija con «7 de 10», puntos, Rellenar y Firmar. Tocar una de «Puede salir» o
  mantener pulsada una repetida (táctil, 450 ms) la abre en grande con `app-inspeccion` (`preview`); el zoom de la foto
  al pasar el ratón va solo con `(hover: hover)`, porque en el iPhone se quedaba pegado. Lo metido se congela mientras
  se firma (`frozen`), porque la colección cambia al guardar. «Puede salir» (`saleGroups`): por caja, con su % y el
  porqué («6 de 10 armas son de esta caja»), cada resultado con barra y %; el anillo lleva una porción por resultado
  y un tono por caja (color de salida, +34 % blanco, −32 % negro, +60 % blanco; en cartas, dos tonos alternos).
  Desgaste: media de lo que metes, cada una relativa al rango de su skin (0-1), con barra de tramos y categoría; al
  firmar se lleva al rango de la skin que sale.
- Firma (`features/contracts/components/contrato-firma.component.ts`, aparte como la ruleta de las cajas; cuentas
  puras en `contract-spin.ts`, con tests): lo que sale se decide al pulsar Firmar (`contract.ts`) y el guardado
  (`tradeUp`) empieza a la vez. Se dibuja la firma (900 ms), los huecos se van al centro (120 ms entre uno y otro,
  tic por hueco) y, **solo si el guardado ha ido bien**, el anillo da 5 vueltas (4,2 s) y se para en la porción de lo
  que ha salido (45 %: se pasa 1,2° y vuelve con un empujón). Tics en cada borde que cruza el puntero (inversa de la
  bezier), tinte del color de salida 1 s antes de parar, sello «Firmado» (+ temblor y vibración en Encubierto/★ o
  ultra o mejor) y resultado con rayos si es ★: Inspeccionar (`app-inspeccion`), Otro contrato, Ver en el inventario.
  «Saltar» o tocar va al resultado; con «reducir movimiento», directo. Si el guardado falla no gira nada y vuelve a
  la página con el aviso «No has perdido nada». Ojo: `.res` es clase global (duelos); el resultado usa `.win`.
- Estados: sin repetidas («Aún no tienes repetidas» con Abrir sobres y, si se ve CS2, Abrir cajas); paso al que no
  llegas (candado, «Te faltan N repetidas de …» y Firmar desactivado); error al guardar en un `alertdialog` («No has
  perdido nada», Reintentar / Cerrar, foco al abrirse, Escape); con cuenta y sin `trade_up`, aviso de que llega con la
  próxima actualización del servidor.
- Ordenador: repetidas a la izquierda usando todo el ancho y el scroll de la página; sello y «Puede salir» (con foto
  de cada resultado) fijos a su derecha (`1fr | 440 | 300-360`).
- Servidor: migración `20261208000000_cs2_contracts_case_limit.sql` (sin aplicar): `trade_up` + `contract_log` y el
  límite de 300 cajas (`daily_case_limit`, `pack_daily_game_counts`). Con cuenta y sin ella, el primer intento marca
  `trade_up` como ausente y la hoja dice que llega con la próxima actualización.

### Pase de temporada (`core/economy/season.ts`, `season.service.ts`, `features/season`, migración `*_season_pass.sql`)

- Carga (08-12-2026): una sola carga compartida (`load()`), tras la sesión; los sobres de la temporada se piden con
  dos reintentos y, si fallan, el nivel es provisional y se vuelve a pedir más tarde (antes un fallo dejaba la XP sin
  los sobres: «nivel 8»). El aviso «¡Has subido al nivel N!» espera a toda la XP (`xpReady`: sobres y duelos) y el
  nivel visto (`tb-season-seen-*`) solo sube.

- **Carta exclusiva en el inventario** (08-12-2026): la carta del nivel 100 recogida (JAWS en la T2,
  `Season.card`/`cardImage`/`cardNumber`) sale en el inventario como carta de Magic con la rareza propia
  «Exclusiva» (`Card.exclusive` → `data-excl` en `<app-holo-card>` y `data-tier="exclusive"`; marco, foil y halo en rojo,
  estilos en `styles.scss`). No está en la colección: no se convierte, ni se ofrece, ni se tasa (`SeasonService.seasonCards`).
  Al ordenar por rareza van primero las exclusivas, luego las fundidas (antes una fundida «Especial», la blanca, quedaba
  detrás de todas las hiper) y después la rareza.

- **Temporadas** (`SEASONS` en `season.ts`; `SEASON` = la última que ya ha empezado, `MAX_LEVEL`/`REWARDS` salen de
  ella). Al empezar una nueva la anterior queda cerrada (no da XP ni se recoge), pero lo conseguido sigue:
  `SeasonService` lee `season_claims`/`season_uses` de todas las temporadas; los comodines y sobres se gastan de la más
  antigua que tenga (`seasonOf`, con su `p_season`) y los dorsos y títulos salen de `ALL_REWARDS`. En local, una clave
  `tb-season-<id>` por temporada. Sin migración: el servidor ya guardaba todo por temporada.
- **Temporada 2 "Bóveda Abisal"** (03-12-2026, del 04-12 al 17-12 incluido; se sube a producción el 04-12): 100 niveles, `levelCost = 500 + 10·(n-1)` (98.010 XP;
  con el ritmo de producción, los que más juegan llegan en ~9 días, la mediana ronda el 80). Premio en todos los niveles
  de las dos columnas (`fillLevels`: los huecos, polvo creciente y cada 4 un sobre con hit; polvo ≤ 2.000 por premio,
  tope de `season_claim`). Dorsos Coral, Marea, Abismo (gratis) y Perla, Leviatán, Kraken (élite), generados con
  `python scripts/season-backs.py` (SVG propio → Chrome sin ventana → JPG). En el 100, la carta "Centinela Abisal" (CSS,
  `.prize__card[data-season='s2']`) o un Comodín estelar. **Vista previa en desarrollo**: `?temporada=s2` (se recuerda en
  la pestaña; `?temporada=` la quita) la pone como actual empezada hace 3 días. Pruébala solo en modo demo.
- Temporada 1 "Bóveda Estelar" (29-11 → 03-12 incluido, cerrada al empezar la 2). 50 niveles, `levelCost(n) = 600 + 30·(n-1)`: ~5.000 sobres para el 50
  (ritmo real: los que más juegan abren 600-750 sobres al día). XP (`XP`): sobre 10, carta nueva 1, ultra/ilustración
  25, especial/hiper 60, sobre del día 150, reto semanal 600, duelo ganado 100. **Tope diario**: más de 3.000 XP de sobres
  en un día cuenta un 25 % (`cappedDay`). La XP no se guarda: sale de los sobres de la temporada (`getOpeningsSince`) y
  `CollectionService.lastOpening` la suma al momento.
- Premios (`REWARDS`): pista normal y élite (élite = 5 retos semanales en la temporada). Polvo, comodines
  (`wild_rare|ultra|special|star`: canjear por una carta que falte, botón en la ficha de la carta que falta), sobres con
  hit / dorados (chips al abrir un sobre: fuerzan ultra+ / especial+ con `minTier`), dorsos exclusivos (`season-*.jpg`,
  `activeSeasonBack` en `season-cosmetics.ts` sustituye el dorso de todos los juegos; desde el 06-12 se guarda también en
  la cuenta, `profiles.card_back`: null = nunca elegido, '' = sin dorso, y al cargar el pase manda lo de la cuenta; antes
  solo iba en localStorage y quitarlo en Safari no lo quitaba en la app instalada. «Volver al dorso normal» sale siempre
  que haya uno puesto, aunque no esté en la lista), títulos (`profiles.title`, se ven en
  Social) y en el 50 la carta exclusiva "Guardiana Estelar" (diseño propio en CSS) o un Comodín estelar.
- Con cuenta: `season_claims` (lo reclamado), `season_uses` (lo gastado) y funciones `season_claim`, `season_use_pack`,
  `season_redeem_wildcard`. Sin cuenta (demo): localStorage `tb-season-s1`.
- Aviso al subir de nivel (`SeasonService.notice`): tarjeta flotante (`.lvl-toast` en `app.ts`: abajo en el móvil, arriba a
  la derecha en el ordenador), "Recoger"/"Ver" y cerrar; se va sola a los 9 s y no sale abriendo sobres. Ruta `/temporada`.
- **Rediseño v2 (fase 10)**: cabecera (insignia de nivel, temporada, días, XP y "+XP hoy" = `todayXp`), **Pase Élite con
  polvo** (`ELITE_PRICE` 20.000 desde la temporada 2 —antes 4.000: con la economía nueva se ganaba en dos horas y su
  columna da ~47.000 de polvo más comodines—, duplicado en SQL `season_elite_price()`, tabla `season_elite` + `season_buy_elite`, migración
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
  mínima no sale nunca en esa expansión se baja un nivel hasta ultra (pagado es pagado). `boostedPack` prueba hasta 100.000 semillas (antes 4.000: en Studio Ghibli el Sobre con Hit fallaba 2 de cada 3 veces).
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
  Premium de un juego: TODAS sus expansiones (antes solo las 12 últimas) con paginador; cada página son 2 filas de la
  rejilla (3 en el móvil), medidas con un `ResizeObserver` sobre `#pgrid`; vuelve a la 1.ª al cambiar de chip.

### Cartas doradas (`GOLDEN_COPIES` = 10)

- Con 10 copias de una carta **especial o hiper** (`GOLDEN_MIN_TIER`; la rareza «blanca» para arriba, usuario 02-12-2026; antes ultra o mejor), en su ficha: "Fundir 10 en una dorada" → se gastan 9 (normales primero) y la
  carta pasa a dorada para siempre (una por carta). Tabla `golden_cards` + `fuse_golden` (atómica); en local, meta `golden`.
  `CollectionService.golden()` / `fuseGolden()`.
- En pruebas: varios diseños de la versión fundida (`goldStyle`: `gold` oro, `noir` blanco y negro, `chrome` cromada,
  `smoke` humo) para elegir uno; se comparan en `/doradas` (página de pruebas, sin entrada en el menú). Ahora se usa `gold`.
- Diseño propio en holo-card (`golden` → `.holo__gold-tint`, `.holo__gold-frame` con esquinas de filigrana, sello con
  estrella; sustituye al marco de su rareza) y en la colección (`.cell.golden` + `.cell__gold`). Barra "Dorada N/10" en la ficha.

### Tasación «Bóveda · Tasación» (07-12-2026, en curso; diseño de Claude Design)

Diseño: https://claude.ai/artifact/5ZW3B9ugrv8dZuaA1WQsNs (páginas «Tasación» y «Misiones»). Fases: 1 funda,
2 flujo de tasar, 3 dónde se ve la nota, 4 Misiones.

- Fase 1 (hecha): `core/grading/grading.ts` (notas 1-10 con su palabra: Gema, Impecable, Casi nueva, Muy buena, Buena+,
  Buena, Correcta, Usada, Gastada, Dañada; aspecto de la etiqueta: 10 Oro, 9 perla con filo plateado, resto perla;
  `SlabLabel`, `formatCert`, `shortGameName`, `slabName`).
- `<app-graded-slab>` (`shared/components/graded-slab`): funda de 3,1 × 5,4 en CSS 3D con sus capas (trasera, dorso de
  la etiqueta con holograma, dorso y cara de la carta, soporte, etiqueta, cristal con reflejo y bisel, canto de 4 planos
  + 8 láminas). La carta es `app-holo-card` con `driven` (nuevo: sin inclinación propia; la funda le escribe
  --px/--py/--bgx/--bgy/--strength). Bucle rAF fuera de Angular que escribe --srx/--sry (giro; no --rx/--ry, que son de
  holo-card), --gp/--gq, --la y --hx/--hy: arrastre en dos ejes con inercia, vuelta a la cara más cercana en
  horizontal y siempre derecha en vertical (cambio sobre el diseño: boca abajo quedaba rara), balanceo, giroscopio
  (`TiltService`, permiso de iOS en el primer toque), flechas e Intro, `prefers-reduced-motion`. Entradas: `grade`,
  `card`, `tier`, `gameId` (dorso), `label`, `width`, `sealed` (precinto que se despega), `still`, `exploded`,
  `flipButton`, `startRx/startRy`; `flip()` público.
- `<app-graded-slab-thumb>`: miniatura sin 3D para rejillas (brillo fijo, etiqueta con la nota, pie opcional con chip).
- Página de pruebas `/tasacion` (como `/doradas`): cualquier carta y nota, precinto y vista despiezada.
- Fase 2 (hecha, 07-12-2026): tasar una **repetida** (la copia del álbum no se toca; la tasada sale de `collections`
  y no se puede convertir ni fundir). Solo juegos de cartas (fuera vinilos, videojuegos y CS2). Reglas en
  `core/grading/grading-config.ts` (provisional): precio = máx(20, 10 % del coste de fabricarla), Exprés ×2 y al
  momento, normal 1 h; «Acabar ya» cobra otra vez el precio normal. Notas: 1 1,5 % · 2 3 · 3 5 · 4 10 · 5 15 · 6 22 ·
  7 24 · 8 15 · 9 4 · 10 0,5 %. Multiplicador para el mercadillo (fase 3): 10 ×8, 9 ×3, 7-8 ×1,5, resto ×1,1.
- Servidor: migración `20261210000000_grading.sql`, aplicada en producción el 07-12-2026 (tabla `graded_cards`, nº de certificado desde 10000001,
  `grade_card`, `rush_grading`, `reveal_grading`, `my_gradings`). La nota se tira en el servidor y no se puede leer
  hasta `ready_at` (sin grant de columna; solo `my_gradings` la da cuando toca). Sin la migración aplicada, la cuenta
  ve la tasación como no disponible (`knownMissing('grade_card')`). En modo demo/IndexedDB va en `meta` (`gradings`).
- UI: `GradingService` (lista, temporizador de 1 s mientras hay alguna en curso), `features/grading/grading-sheet`
  (hoja «Tasar carta» / «Mis tasaciones»: abajo en el móvil, panel derecho en el ordenador) y `grading-reveal`
  (pantalla completa: mantener pulsado 1,5 s —o Espacio/Intro—, se pierde al soltar; efectos oro 10, plata 9,
  perla 5-8, calma 1-4; respeta `prefers-reduced-motion`). En la ficha: botón «Tasar una copia» junto a
  Vender/Convertir y enlace «Mis tasaciones» debajo. Cambios sobre el diseño: los mensajes del revelado no dicen
  que sale en el muro (llega en la fase 3) y sin «Compartir en el muro» ni «Ver en mi vitrina» todavía.
- Fase 3 (hecha, 07-12-2026; migración `20261211000000_grading_social.sql`, aplicada en producción):
  - Inventario: pestaña «Tasadas» (`features/grading/graded-grid`; `?ver=tasadas`): resumen (tasadas, gemas, nota media),
    juego, orden por nota/recientes/valor; al tocar una funda se abre el revelado en modo resultado. En el móvil, con
    tres pestañas, bajan a su propia fila.
  - Vitrina: «Tus 3 mejores fundas» en Perfil y «Sus mejores fundas» en el perfil del amigo (`graded-showcase`; nota y,
    a igualdad, valor). Las de otros se leen con `graded_showcase(usuario)` (solo reveladas y no en venta).
  - Mercadillo: «Vender en el mercadillo» en la ficha de la funda (precio sugerido × multiplicador de la nota),
    `list_graded`; `buy_listing`/`cancel_listing` mueven la funda (`graded_cards.listing_id`, `market_listings.graded_id`).
    En el anuncio, chip «GEMA 10»; filtros «Solo tasadas» y «Nota 9 o más» (`?tasadas=1|9`; siempre visibles, también sin fundas, y lo mismo el filtro «Tasadas» del muro). Los cambios entre amigos
    no llevan fundas.
  - Muro: publicación automática de los 9 y 10 (`graded_feed()`, de todos, como las fundidas), filtro «Tasadas» y
    «Ver funda». Sin reacciones (van por sobre abierto).
  - Aviso «Ya está tasada»: tarjeta flotante de la shell como la de subir de nivel (`GradingService.notice`; no se
    repite: ids vistos en localStorage `tb-graded-seen`) y revelado global (`revealing`/`viewing`, con `@defer`).
    Push: `graded_to_notify()` + Edge Function `notify` (`kind: 'graded'`), llamada por pg_cron cada minuto
    (`tcg-tasadas`, creada por la migración copiando la llamada de `tcg-racha`; solo llama si hay alguna lista sin
    avisar). Las exprés no avisan.
  - Medallas de tasación (08-12-2026, `achievements.ts`): «Tasador» (cartas tasadas), «Ojo clínico» (notas de 9+) y
    «Gema» (dieces), con enlace a tus tasadas desde los logros del perfil (`gradingStats`).

### Misiones (08-12-2026, fase 4 de «Bóveda · Tasación»; `core/missions`, `features/missions`, ruta `/misiones`)

- Carga (08-12-2026): lo reclamado se lee con la sesión ya restaurada y un error ya no se da por «nada reclamado» (se
  reintenta); «Por reclamar» (`claimable`) vale 0 hasta tenerlo todo cargado. Antes salían «9 por canjear» al entrar
  y al momento 0.

- **Motor puro** (`missions.ts`, con tests): `generateMissions` recibe el catálogo cargado (solo juegos y expansiones
  que ya tienes empezados), la colección, las doradas, las tasaciones y lo reclamado. Ids estables
  (`xt:<juego>:<exp>:<rareza>`, `ch:<juego>:<personaje>:<n>`…). Plantillas: por expansión (la mitad, completa y «todas
  las <rareza>»), rareza en un juego (escalera 3→500), cartas distintas del juego, expansiones completas, holo inverso,
  personajes (`CHARACTERS`, lista por juego; se buscan por nombre con límites de palabra), personaje en varios juegos
  (`CROSS_CHARACTERS`), ilustradores (juegos con `artist` real), una de cada era y de cada año, doradas, notas ≥ 8 y
  dieces. Ampliado el 08-12 para quien ha jugado mucho: un cuarto y tres cuartos de cada expansión grande (`q1`/`q3`),
  todos los hits de una expansión (`hits`), hits del juego (`gb`, 5→1.000), expansiones empezadas (`es`), doradas por
  juego (`gg`), personajes automáticos sacados de los nombres (`ac`, `baseName` quita paréntesis y «ex/V/VMAX…»; hasta
  60 por juego, ≥ 4 cartas y que tengas alguna) y escaleras de toda la colección: cartas distintas (`gu`), copias
  (`cp`), cartas con 5+ copias (`rep`) y juegos con cartas (`gj`). Segunda tanda (08-12, tras mirar de forma agregada
  las colecciones reales: mediana de 3.800 cartas distintas, 18.500 copias, 12 juegos, 38 expansiones y 886 cartas con
  5+ copias): techos de todas las escaleras mucho más altos, arcoíris de cada expansión (`rb`, una de cada rareza),
  expansión x4 (`ps`, cuando ya tienes 3/4), % del juego entero (`pg`, con `totalCards`), mitad y entera de cada era
  (`eh`/`ef`), cartas con 10+ copias (`r10`), copias de una misma carta (`mc`), hits en total (`gh`), copias de un mismo
  hit (`hc`) y cartas compradas con polvo (`cr`). Las escaleras enseñan solo el siguiente peldaño sin reclamar. Solo salen misiones que se pueden completar con
  lo cargado. Premio = polvo según la rareza de lo que pide (`MISSION_WEIGHT`, mín. 100, máx. 3.000).
- **Retos semanales del pase** salen como misiones «Temporal» (con plazo); se recogen en el pase, no aquí.
- **Servicio** (`missions.service.ts`): carga el catálogo de lo empezado (6 expansiones a la vez, caché del service
  worker), y la shell lo pide 8 s después de entrar (contador del menú y aviso). Al abrir un sobre añade esa expansión.
  Aviso flotante verde «¡Misión completada!» (solo cuando algo pasa de en curso a completa con todo ya cargado; no
  sale en `/misiones`). Avisos de la shell por color: nivel = polvo, tasada = perla, misión = verde (`data-kind`).
- **Reclamar**: con cuenta, `mission_claim(p_id, p_title, p_reward)` (migración `20261213000000_missions.sql`, aplicada en producción el 08-12-2026: tabla
  `mission_claims`, una vez por misión, ≤ 3.000 por misión (sin tope diario desde la migración del 14, aplicada); mismo límite conocido que el pase: el
  progreso lo calcula el cliente). Sin cuenta, localStorage `tb-missions` (`tb-missions-demo` en demo).
- **Pantalla**: resumen, juego (`<app-dropdown>`), chips de tipo, pestañas En curso / Para reclamar / Completadas,
  «Las 3 más cerca» y lista con paginador (8 por página en el móvil, 24 en el ordenador; Completadas de 20 en 20).
  «Ver» en una carta que falta (o tocar una que tienes) abre su ficha encima, sin salir de Misiones, y se pasa por las
  cartas de la misión con las flechas. «Reclamar todas» (pestaña Para reclamar) reclama de la de más polvo a la de
  menos y refresca la cartera una vez al final. Sin tope diario desde `20261214000000_missions_no_daily_cap.sql`
  (aplicada en producción el 08-12-2026; el usuario: «si están hechas, pues ya está»). `MissionLimitError` queda por si
  algún día vuelve un tope. Va por tandas de 25 y sigue con los peldaños que se desbloquean hasta que no queda ninguna.
  El resumen enseña también el **Total**: hechas + las de la lista + los peldaños que vienen detrás en cada escalera
  (`Mission.later`), para que no parezca que «salen más» al completar. Las reclamadas se leen paginadas (hay cuentas
  con más de 1000; sin paginar, las de después de la 1000 volvían a salir como «por reclamar» al recargar).
- **Premios que no son polvo** (08-12-2026): las misiones gordas dan además sobres (`missionBonus`: completar una
  expansión o todos sus hits → sobre con hit; x4, era entera → dorado; % del juego, expansiones completas, dieces…).
  `mission_claim(p_id, p_title, p_reward, p_pack, p_pack_n)` (migración `20261215000000_mission_rewards.sql`, aplicada
  el 08-12-2026) los guarda en `season_claims` con la temporada `misiones` (`MISSION_SEASON`), así salen al abrir
  sobres como los del pase y se gastan después de ellos. Títulos y dorsos por misiones reclamadas
  (`MISSION_COSMETICS`: 10 Aventurero, 50 dorso Brújula, 150 Cazamisiones, 400 dorso Mapa, 1.000 Leyenda de las
  misiones, 2.500 dorso Trofeo; `public/backs/mision-*.jpg`): sin servidor, el pase los da según
  `SeasonService.missionCount` (lo pone `MissionsService`). Más plantillas: holo inverso de una expansión (`rx`),
  del 1 al 20 (`n20`), x2 (`p2`), expansiones a la mitad / completas de todos los juegos (`hx`/`et`) y juegos con 100+
  cartas (`g100`). **Regla del usuario**: toda expansión o colección nueva tiene que generar misiones (el motor las
  saca del catálogo; si trae datos propios, plantillas nuevas).
- **Trofeos** (`achievements.ts`): «Misionero» (misiones reclamadas, 1→5.000), «Cazarrecompensas» (polvo ganado con
  misiones, 1.000→5.000.000) y «Gran premio» (reclamar una de 3.000). Salen en los logros del perfil con enlace a
  Misiones, y en Misiones hay una fila con los tres que lleva al perfil (`missionAchievements`). En el ordenador ocupa todo el ancho (lista en columnas de ≥300 px). Detalle (pantalla completa en el móvil, panel de 560 px en el ordenador) con
  «Me faltan» (de la más barata a la más cara, coste de fabricar y «Ver» → `/<juego>/<exp>?carta=<id>`, que abre su
  ficha) y «Tengo». Pantalla de premio con sello y `aria-live`.

### Ruleta «Gambling» (09-12-2026; `core/economy/gamble.ts`, `gamble.service.ts`, `features/gamble`, ruta `/gambling`)

Diseño de Claude Design (lienzo «Gambling»). Entrada en el menú (Jugar, debajo de Contratos) con punto dorado cuando
la gratis del día está lista (también en la pestaña Juegos del móvil).

- **Tiradas**: 1 gratis al día (día de Madrid), normal ✦ 1.500 y premium ✦ 6.000 (bajadas el 09-12 desde 2.500/10.000, migración `*_gamble_cheaper.sql`;
  el polvo esperado sigue por debajo del precio: ≈ 1.470 y ≈ 5.300); ×5 solo con polvo. El domingo la
  gratis es premium si has tirado de lunes a sábado (`freeIsPremium`).
- **Ruedas** (`WHEELS`, 12 casillas cada una, ancho = probabilidad). Normal: jackpot «Sobre Leyenda + ✦ 50.000» (1 %).
  Premium: jackpot «Comodín estelar + ✦ 50.000» (2 %), sin premios flojos. **La tabla está duplicada en
  `gamble_spin` (SQL)**: si cambias una, cambia la otra (mismo orden de casillas).
- **Premios**, con sistemas que ya existían: polvo → `wallets`; sobres → `shop_packs` sin expansión (se abren donde
  quieras desde «Tus sobres» de la tienda; `shop_use` y `ShopService.use` gastan primero el de la expansión y luego
  el genérico); «+N sobres para hoy» → `pack_daily_bonus`; comodines de carta → `season_claims` con `season = 'ruleta'`
  (se canjean en el pase como los demás).
- **Servidor decide**: `gamble_spin(p_mode, p_qty)` cobra, elige con `random()`, da el premio y guarda la tirada;
  el cliente solo anima la rueda hasta esa casilla. En demo (`IndexedDbCollectionRepository`) se tira en local.
  `gamble_summary` (racha, gratis usada, últimas 20; el campo `levels` ya no se usa: el usuario quitó los niveles del pase de la ruleta el 09-12) y `gamble_feed` (premios gordos de los
  demás, 14 días).
- **Animación**: `requestAnimationFrame` fuera de Angular; 6 vueltas en 6,6 s (×5: 3 vueltas en 2,4 s cada una),
  desenfoque si va rápida, «tic» del puntero y vibración al pasar casillas despacio. Casi-premio: las vecinas del
  jackpot se paran pegadas a él. Revelado según rareza: flojo (tarjeta abajo), bueno (la casilla vuela y sale la
  tarjeta grande) o jackpot (rayos, confeti, contador). Reducir movimiento: 1 vuelta en 450 ms y fundidos.
- Nada destripa el premio antes de que pare la rueda (09-12, el usuario: «cutrada»): `GambleService.spin` solo
  descuenta el precio y devuelve `reveal(sp)` (polvo de esa tirada, al pararse) y `settle()` (saldo exacto del
  servidor, historial, racha, sobres; también al salir de la pantalla a mitad).
- **Sonido** (09-12): `FeedbackService.wheelStart/wheelTick/nearMiss/wheelWin` (Web Audio sintetizado, como los sobres;
  respeta el interruptor de sonido y hay botón de silencio en la propia ruleta). El arranque suena dentro del toque,
  antes del `await` del servidor: si no, el navegador no deja crear el audio.
- **A todo el ancho** (09-12): la rueda crece con la pantalla (`clamp(400px, min(44vw, 100dvh - 400px), 700px)`) y
  el texto del botón central va en `cqw`. Cartel «BOTE», hilo dorado que da vueltas al borde, chispas flotando.

### Auditoría de trampas (05-12-2026)

Producción revisada: las cartas de cada usuario cuadran con sus sobres (+ comprados, cambios, mercadillo), nadie ha
reclamado premios del pase inventados ni retos de más. Pero el servidor se fiaba del cliente en varios sitios:

- **Arreglado en la migración `20261205000000_economy_hardening.sql`** (aplicada el 05-12-2026): `season_claim` solo
  acepta premios de `season_rewards` (tipo y cantidad del servidor; élite exige pase o 5 retos), `challenge_claims` solo la
  semana actual o la anterior, 100 puntos y 3 por semana (trigger), `submit_duel` solo con un sobre `kind='duel'`,
  `import_local_collection` una vez por usuario (no por dispositivo) y fuera `craft_card` de 4 argumentos.
  Al cambiar premios del pase en `season.ts`, regenerar las filas de `season_rewards`.
- **Polvo infinito con la tienda (arreglado)**: en 60 expansiones sin comunes (25 de Yu-Gi-Oh!, 13 de Pokémon, 6 de
  Pokémon japonés, Shadowverse SP01/ECP01, Union Arena UP01BT, Palworld TD01/TD02, Force of Will...) los huecos de
  comunes cogían cualquier carta, híper incluidas: un Sobre con Hit de 1.000 daba hasta ~15.000 de polvo al
  convertirlo. Ahora caen en el color más bajo de la expansión (`effectiveWeights`). Además `shopPrices` pone de
  suelo `SHOP_DUST_MARGIN` (1,5) × el polvo medio del sobre (`expectedDustWith`, media condicionada a traer lo
  asegurado) y se regeneraron `card-values.json`, `shop-prices.json` y `supabase/card-values.sql` (también con las
  tasas actuales: especial 0,6, híper 0,5).
- **Arreglado en la app**: el Mercadillo enseña nombre, rareza e imagen del catálogo por `cardId`, no lo que mandó el
  vendedor en `list_card` (se podía anunciar una común como híper).
- **Pendiente (lo gordo)**: `collections` y `pack_openings` se pueden escribir directamente desde el cliente (RLS de
  insert/update propios, `add_cards`), así que alguien con las herramientas del navegador puede inventarse cartas y
  sobres. Y sin un catálogo en el servidor, `dust_duplicates`, `craft_card`, `season_redeem_wildcard` y `fuse_golden`
  se fían de la rareza que manda el cliente. Solución: abrir los sobres en el servidor (Edge Function que genera el sobre
  con su semilla y lo guarda con la service key), tabla `card_catalog` (230.000 cartas: id → juego, expansión, rareza)
  y quitar los permisos de escritura directa.
