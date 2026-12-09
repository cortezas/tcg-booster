# Pantallas (rediseño v2 y fase 12)

Detalle sacado de CLAUDE.md (se lee solo cuando hace falta).

### Navegación y Perfil (rediseño v2)

- Navegación (rediseño v2, `app.ts`, `navItems`): una lista de secciones, cada una con `group` (Jugar / Comunidad /
  Progreso / Más), `tab` (pestaña del móvil y su orden), `badge`/`tag` (contadores: cambios por responder, "Nivel" si
  hay premios del pase) y `action` (Cerrar sesión / Salir de la demo). Para añadir una sección basta con añadirla ahí.
  - Móvil: 4 pestañas abajo (Juegos · Inventario · Social · Perfil; sin cuenta, Pase en lugar de Social). En las
    pantallas principales (rutas con `data.main`, que es el título) sale una barra arriba (`.topbar`: botón de menú,
    sección y polvo). El menú (`.drawer`, 304 px, desde la izquierda; Esc o tocar fuera lo cierra) lleva cabecera con
    avatar y anillo del progreso del pase, título · nivel, polvo y racha (días seguidos de la temporada,
    `SeasonService.activeDays`) y los grupos.
    La barra ya deja el hueco de la barra de estado del iPhone: con ella, `.app-main.has-topbar` pone `--safe-top: 0px`
    y las páginas usan `var(--safe-top, env(safe-area-inset-top))` (antes el hueco salía doble).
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

### Búsqueda global y objetivos (`features/search`)

Busca por nombre (sin tildes ni mayúsculas) en TODAS las expansiones de un juego (6 descargas a la vez; luego en
caché) y marca las que tienes. El juego se elige con un `<app-dropdown>` (antes una fila de chips; 03-12-2026). "Guardar como objetivo" ("Todos los «charizard»") → localStorage `tb-goals` con el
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
  "1 de cada N"; en móvil, las 4 mejores y la hoja "Ver todas las probabilidades" por nivel y por rareza; en ordenador,
  todas las rarezas a la vista y sin botón; al abrir, «Qué puede salir» también lista todas las rarezas) y "¿Cuántos sobres?" 1/5/10 → `open?sobres=5`
  (también "Caja" = 36; la apertura lo usa y NO vuelve a enseñar su selector; las tandas que no caben en el límite de hoy salen desactivadas). Pestañas Todas /
  Tengo / Faltan / Repetidas con contador; Favoritas, Deseos y rarezas como chips. Móvil: barra fija abajo; ordenador: panel
  de 340 px a la izquierda. El color del sobre es el dominante de la carta de portada (`coverCard` + `dominantColor`).
  Ojo: `data.value()` LANZA si el resource está en error; en la plantilla usa `exp()` (o `hasValue()` antes).

- Vistas **Cuadrícula** (con filtros, incl. Favoritas/Deseos) y **Carpeta** 3×3 por número (páginas con
  botones o deslizando). La vista elegida se recuerda en localStorage (`tb-collection-view`).
- **Detalle de carta**: girar, inclinar, Ampliar (pantalla completa, doble toque acerca), Favorita, y ficha en
  vivo de TCGdex (`core/data/card-info.service.ts`: ilustrador, PS, tipo, debilidad, ataques en inglés, precio de
  Cardmarket). El SW cachea `api.tcgdex.net` (freshness, 7 días) para verla sin red.
  Giro libre (04-12-2026): arrastrar la carta con el ratón o el dedo la gira 360° en los dos ejes; al soltar con
  impulso sigue girando con inercia y, quieta 1,8 s, vuelve sola a la cara que más se ve (`onSpin*`, el giro se
  escribe en línea sin detección de cambios). Sobre la carta ya no se desliza para cambiar de carta (flechas o fuera).
- **Valor**: copias × tendencia de Cardmarket con los JSON de `prices/` (por expansión en la colección y total en
  Estadísticas). TCGdex solo da precios por carta (ni sets ni GraphQL), por eso se pre-descargan.
- **Favoritas / Deseos**: tabla `card_marks` (los amigos pueden ver tus deseos) o `marks` en Dexie (v3).
  Deseos se marcan en la ficha (también la de una carta que falta).

### Rediseño fase 12 (ficha, buscador, Cambios y Duelos; `docs/rediseno/`)

Diseño de Claude Design en `docs/rediseno/` (`IMPLEMENTACION.md` con fases y especificación, `referencia/` con los
prototipos y su CSS, `fase-0-mapa.md` con lo que existe y los datos que faltan). Piezas compartidas (fase 1):
- Fundida «Bóveda» (`goldStyle = 'boveda'`, la de por defecto en holo-card): marco de oro que barre, tinte `color`,
  filigrana `.holo__fil` con 4 remaches y sello con estrellas. Las otras (`gold`, `noir`…) siguen en `/doradas`.
- holo-card `missing` (te falta: gris, sin foil ni marco); marcas globales `.own-mark`, `.qty-tag`, `.missing-tag`.
- holo-card, foil del holo y del holo inverso (05-12-2026): la ventana de la ilustración es una máscara radial difuminada
  (`$art-window`), no un `clip-path` rectangular. El recorte solo encajaba en algunas cartas de Pokémon y en el resto
  (otros juegos, diseños nuevos) salía un recuadro raro encima de la carta.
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

### Deslizar para actualizar (`shared/components/pull-refresh`)

- En el móvil, con la página arriba del todo, tirar hacia abajo y soltar (≥64 px amortiguados) llama a
  `AppUpdateService.refresh()`: busca versión nueva, la activa si la hay y recarga. No actúa en `/open`, con el scroll
  de la página bloqueado (hojas, menú), dentro de diálogos/visores/campos (`[data-no-pull]` para excluir más) ni en
  zonas con scroll propio que no estén arriba. Los gestos horizontales (chips) se ignoran.
- `AppUpdateService` comprueba al abrir que `ngsw.json` llega del servidor (sin caché ni service worker). Si no (p. ej. la
  vista previa de Vercel caducó el inicio de sesión), la app se quedaría para siempre en la versión guardada: sale el
  aviso «No se pueden buscar versiones nuevas · Volver a entrar», que abre `/?ngsw-bypass=true` desde el servidor.

### Lista de expansiones (`features/expansions`)

- Etiqueta «Nueva» (verde, `.badge--fresh`) en las expansiones que salieron hace ≤30 días
  (`core/data/new-expansion.ts`, por `releaseDate`; las futuras no cuentan).

### Inventario (`features/inventory`, rediseño v2, `/inventario`)

- Armas de CS2 (pestaña «Objetos», filtros Armas/StatTrak™, inspección 2.5D): `docs/arquitectura/juegos.md` → Cajas de armas.

- Todas tus cartas de todos los juegos sin entrar en cada expansión. Resumen arriba: cartas, distintas, valor (€) y
  repetidas. Barra "Todo el juego": tus distintas / cartas de todos los juegos públicos; las dos cifras sin los juegos
  de pruebas (`adminOnly`: Fútbol y NBA), también para el admin (03-12-2026: antes tus cartas de fútbol sí contaban
  arriba y no en el total). Dos vistas: **Cartas** y **Por expansión** (por juego: distintas/total, %, copias, repetidas y valor de cada
  expansión, con enlace a su colección; orden más nuevas / más completas / más cartas / más valor).
- Carga: primero los `sets.json` de cada juego (sale "Por expansión" al momento) y luego cartas + precios de cada
  expansión con 6 a la vez (`mapLimit`), pintando según llegan (barra "Cargando tus cartas… N/M"). Los ítems se
  recalculan de `CollectionService.entries()` (polvo, favoritas y fundidas se ven al momento).
- Filtros (`inventory.ts`, puro y con tests): juego, rareza, estado (Repetidas, Fundidas, Nuevas = 7 días, Favoritas),
  texto (carta o expansión) y precio por carta. Ordenar: más raras (por defecto desde el 09-12-2026), más valiosas (sin precio al final), recientes, copias,
  nombre. Ordenador: panel lateral fijo de 268 px + chips de filtros activos. Móvil: chips rápidos (juego y estados) y
  "Filtros" abre una hoja desde abajo (Esc o tocar fuera la cierra; "Ver N cartas"). Rejilla de 60 en 60 ("Ver más").
- Tocar una carta abre `card-detail` (la ficha de la colección). Imágenes que no cargan: carta de reserva
  (`useCardPlaceholder`) en la rejilla y la abreviatura del juego en lugar del logo de la expansión (`brokenLogos`).
- Casillas y desplegables con estilo propio GLOBAL (`styles.scss`: `input[type='checkbox']` oscura con borde y, marcada,
  azul de foco con el visto; `select option` en oscuro). Los `fieldset` con texto largo llevan `min-width: 0`.
- **Modo selección**: solo repetidas y nunca fundidas (las demás salen atenuadas). "Todas las repetidas" coge las de
  lo filtrado SIN ultra o mejor (las buenas se marcan a mano; el botón lo dice: «(sin hits)»). La barra de abajo enseña
  el desglose por rareza de lo elegido (`dustSelection().byTier`, de la mejor a la peor: cartas y copias) con una × para
  quitar una rareza entera, y un aviso rojo si entra algún hit (08-12-2026, quejas de miedo a vender las buenas).
  "Convertir en polvo" (dos toques) deja siempre 1 copia
  (`dustPlan`, misma regla que el SQL). "Ofrecer en un cambio" (solo con cuenta): guarda lo elegido del juego con más
  cartas en `TradeDraftService` y va a Social → Amigos (`?tab=amigos`); al abrir el perfil del amigo sale ya marcado en
  "Le puedes dar".

- Rendimiento (05-12-2026): las cartas de la rejilla van con `<app-holo-card calm>` (también el buscador y las tiradas del
  amigo): foil, marcos, barridos y chispas quietos, sin capa 3D propia por carta; solo se animan al pasar el ratón (en el
  móvil, nunca). Y cada `li` lleva `content-visibility: auto` (lo que no se ve ni se maqueta ni se pinta). Medido con 60
  cartas (mitad doradas) y la CPU ×4 más lenta: en reposo de 23-28 fps a sin gasto; scroll de 11-12 fps a 24-29.

### Portada (`features/games`, rediseño v2)

- En el móvil el título "Juegos" va en la barra de arriba; en el ordenador, título + buscador (filtra los juegos al
  escribir, Intro busca cartas en `/buscar?q=`, atajo "/" para enfocarlo).
- **Recompensa diaria**: de momento es el sobre del día (racha = `SeasonService.streak`); si ya está abierto se queda con
  "el siguiente, mañana" y enlaza al ranking de hoy. Pasará a sobre premium cuando existan.
- **Seguir**: hasta 12 expansiones: las de tus últimos sobres (`getOpenings(120)`, foto = la mejor carta que te salió,
  `pullScore`) y, si son pocas, las que más recientemente te dieron una carta nueva (`firstObtainedAt` de la colección,
  foto = `coverUrl`). Las completas van al final con marco dorado y «Completa». Carrusel en el móvil; en el ordenador,
  4 columnas con paginador ‹ 1/3 ›.
- **Mis juegos**: los juegos con cartas tuyas (máx. 4, más cartas primero) con el primer trío del escaparate
  (`core/data/showcase.ts`), nº de expansiones, cartas y %. En el móvil y la tableta 2 por fila con el abanico arriba lo más grande que cabe (`--fan-scale` 0,66 / 0,9; antes era una columna, como la
  portada de antes); en el ordenador 4, con el abanico pequeño arriba a la derecha.
- **Todos los juegos**: chips de categoría (`core/data/game-meta.ts`: `gameCategory` TCG/Deportes/Videojuegos/Lucha y
  `gameAbbr` PK, OP, MTG…) y rejilla de fichas con la ilustración de su carta destacada (centro del primer trío del
  escaparate) y la abreviatura encima (3 columnas móvil, 5 tableta; en el ordenador, las que quepan de ≥140 px).
- En el ordenador la portada ocupa todo el ancho (sin el máximo de 1200 px de `.page`). Los juegos sin
  datos salen como "Próximamente". Las cuentas (expansiones y cartas por juego) se cargan en paralelo.
- **Sobres de hoy**: en el móvil, tarjeta bajo la barra de arriba; en el ordenador, compacta en la cabecera junto a
  «Juegos» (texto + barra de 120 px). Es un `ng-template` pintado en los dos sitios y ocultado por CSS.
- Skeletons con el tamaño medido de lo que sustituyen (recompensa 111/181 px, Seguir 150/153, Mis juegos 208/200 en
  móvil/ordenador); repiten el fondo del skeleton porque las tarjetas llevan el suyo. El % de Seguir brilla
  (`sk-text`) hasta que llegan los totales, en vez de mostrar un 0 % falso.

### Duelos (rediseño fase 12, fase 5)

`features/social/duels-tab.component.{ts,html,scss}` (Social → Duelos) + lógica pura en `features/social/duels.ts` (con
tests: `duelGroups`, `duelRecord`, `duelistMedal`, `duelScore`, `bestCard`). Marcador (victorias, derrotas, racha desde el
último, % ganados de los decididos con `.progress-ring`) y medalla Duelista con su progreso (`DUEL_LEVELS` de
`achievements.ts`). Te retan (sobre del rival boca abajo, «Abrir mi sobre» / «Rechazar»), En curso (fila VS: tu mejor carta
si ya abriste) y Terminados (tarjetas VS con la mejor carta de cada uno, puntuación y +XP si ganaste; rechazados aparte).
Las mejores cartas salen de `SocialExtrasService.duelOpenings(ids)` (una consulta). «Retar a un amigo» abre una hoja
propia (amigo + juego + expansión con `app-dropdown`) → `create_duel` y a abrir tu sobre. `sample` + `sampleCards` + `me`
pintan duelos de prueba en `/piezas` (también el cara a cara). Social recarga la pestaña con el tiempo real
(`duelsTab()?.reload()`).

**Cara a cara** (`pack-opening/components/duel-reveal.component.{ts,html,scss}`): tras rasgar tu sobre, si el rival ya
abrió el suyo, las parejas salen solas de peor a mejor cada 750 ms (GANAS / PIERDES / EMPATE con `.res`, la última —la
que decide— resaltada), el marcador sube con la suma y al final enseña la puntuación OFICIAL (`duelScore` = mejor carta
×100 + la suma, igual que `submit_duel`; `duelWinner` usa lo mismo) con banda «¡Ganas el duelo!», +XP y Revancha / Seguir.
«Ver resultado» (o Espacio) salta al final. Con reducir movimiento sale todo de golpe.


### Repaso final (rediseño fase 12, fase 6)

- **Doradas «Bóveda» en las rejillas**: en Colección (`.cell.golden`) la celda lleva el mismo lenguaje que la ficha: marco
  dorado enmascarado con barrido (`--gold`, `gold-sweep-bg`), tinte y 4 remaches, sello de estrellas abajo al centro y
  halo que crece con `data-stars`; sin animación con reducir movimiento. En Inventario sobra la etiqueta propia
  (`item__gold`): ya la dibuja `app-holo-card` con `[golden]`.
- **Rendimiento**: `app-holo-card` comparte un único `IntersectionObserver` (margen 200 px) que marca `is-offscreen` y pausa
  el foil y los marcos animados fuera de la pantalla (rejillas largas en el móvil).
- **Teclado y lectores**: la hoja «Retar a un amigo» atrapa el foco (Tab), se cierra con Esc y devuelve el foco al botón;
  el marcador del cara a cara ya no es `aria-live` (cantaba cada pareja); el resultado final va en `role="status"`.

### Desplazamiento (todas las pantallas)

- Barras de scroll finas y oscuras en toda la app (`scrollbar-width: thin` + `scrollbar-color` en `styles.scss`); las
  filas que la ocultan (`scrollbar-width: none`) siguen igual.
- `WheelScrollService` (arrancado en `app.ts`): con ratón, la rueda vertical mueve en horizontal las filas que solo se
  desplazan a lo ancho (chips, estantes, pestañas) mientras les quede recorrido.
- Listas de juegos (son muchos y crecen): siempre `<app-dropdown>`, nunca una fila de chips, y con **todos** los juegos
  (también los de «Más juegos»); nunca recortar listas de juegos, expansiones o cartas con un `slice` sin «Ver más».
  Social (ranking, perfiles, duelos) usa `SOCIAL_GAMES` = `POINT_GAMES` (todos los activos salvo los de pruebas). Tienda → sobres premium
  («Tus expansiones recientes» + todos los juegos) y Mercadillo → «Vender una repetida» (Juego + Más valiosas / Ultra).

### Pantalla de lanzamiento (`shared/components/launch-gate`)

Bloqueo de la versión 2: desde `LAUNCH_FROM` (04-12-2026 10:00; se subió a las 10:30, antes de lo previsto: antes de subirla no hay bloqueo) hasta `LAUNCH_AT` (04-12-2026 22:00, hora local del
navegador) toda la app queda tapada por una pantalla con cuenta atrás (días/horas/min/seg) y lo que llega. Los admin la
saltan (para probar en producción) y `/login` queda libre para que puedan entrar («Soy admin · entrar»). Para mover la
presentación, cambia `LAUNCH_AT`. Vista previa en desarrollo: `?bloqueo=1` (se recuerda en la pestaña; `?bloqueo=0` la
quita).
