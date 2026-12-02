# TCG Booster · Implementación del rediseño de 4 pantallas

> Documento de traspaso para la conversación que implementa el código.
> Diseño de referencia (lienzo con prototipos navegables): https://claude.ai/artifact/XAU53dPGxwQqkfLbCurgoa
> Este fichero se lee entero antes de empezar. Se implementa **una fase cada vez** y se para al final de cada una.

## 0. Prompt para arrancar (pégalo en la otra conversación)

```
Vamos a implementar el rediseño de 4 pantallas de TCG Booster (Ficha de carta, Buscador,
Social → Cambios y Social → Duelos) en este repo Angular + SCSS.

Lee primero, entero, `docs/rediseno/IMPLEMENTACION.md`. Ahí están las reglas, el plan por
fases, las especificaciones de cada pantalla y dónde están los prototipos de referencia
(`docs/rediseno/referencia/`).

Trabaja fase a fase:
1. Empieza por la FASE 0 (explorar el repo y hacer el mapa). No escribas código de producto
   todavía: dame el mapa y la lista de huecos y espera mi OK.
2. En cada fase: implementa, compila, prueba a 390 × 844 y 1440 × 900, haz commit con el
   nombre de la fase y dame un resumen corto (qué hiciste, qué falta, qué decisiones tomaste).
   Luego para y espera mi OK antes de la siguiente.
3. Si algo del diseño choca con lo que ya existe en el código (datos que no hay, componentes que
   ya resuelven lo mismo), dímelo antes de inventar nada.
```

## 1. Qué es esto

Las pantallas nuevas se diseñaron como prototipos HTML/CSS (`referencia/prototipos/*.dc.html`) sobre el sistema
"Bóveda nocturna" que ya está en la app. **No son código para copiar tal cual**: son la referencia visual y de
comportamiento. Hay que traducirlos a componentes Angular + SCSS del repo, reutilizando lo que ya existe.

Cómo leer un `.dc.html`:

| En el prototipo | En Angular |
| --- | --- |
| `{{ valor }}` | interpolación / binding |
| `<sc-if value="{{ x }}">` | `@if (x)` |
| `<sc-for list="{{ xs }}" as="x">` | `@for (x of xs; track ...)` |
| `onClick="{{ fn }}"` | `(click)="fn()"` |
| `class Component extends DCLogic { renderVals() {...} }` | estado del componente (signals/computed); los datos de ejemplo de ahí son **mock**, en producción vienen de los servicios |
| clases `.tc`, `.btn`, `.chip`, `.panel`… | ver `referencia/tcg-prototipo.css`; mapéalas a los componentes/estilos que ya tenga el repo |

`referencia/tcg-prototipo.css` tiene los tokens, el marco de carta por rareza, holo, fundida, abanicos, balance de
cambio, skeleton y **todas las animaciones con sus tiempos** (fundir, trato hecho, cara a cara). Úsalo como fuente de
valores; no lo importes entero.

Las ilustraciones de carta del prototipo son marcadores abstractos: en la app van las imágenes reales. El dorso del
prototipo es genérico: en la app va el dorso real de cada juego (o la otra cara si es de doble cara).

## 2. Reglas que se cumplen en todas las fases

1. **Interfaz neutra, color solo para las rarezas** (y oro de polvo/élite/fundida). Ningún color fuera de los tokens
   existentes. Única excepción aceptada: la medalla Duelista Plata usa `--silver` en degradado.
2. **Sin librerías** de UI ni de animación. Solo HTML, SCSS (`@property`, `conic-gradient`, máscaras, `transform`,
   `backdrop-filter`) y algo de TS. Nada de vídeo ni Lottie.
3. **Reutiliza antes de crear**: carta con marco/holo (la del inventario rediseñado), chips, botones, desplegables
   propios, hojas con asa, diálogos, skeletons, avatares con anillo, icono de polvo. Si hay que ampliar uno, amplíalo
   (p. ej. añadir `fundida` con filigrana y sello si la carta aún no lo tiene).
4. **Accesibilidad**: texto ≥ 4,5:1; objetivos ≥ 44 px en móvil; foco visible (`--accent-2`); diálogos con foco
   atrapado y Esc; `aria-pressed` en Favorita/Deseo/Top 9; rareza siempre con su nombre, nunca solo color;
   **todo lo animado con alternativa `prefers-reduced-motion`** (estado final directo).
5. **Rendimiento en móvil normal**: animar solo `transform`, `opacity`, `background-position` y `--ang`. Pausar el
   holo de las cartas fuera de pantalla (IntersectionObserver o `content-visibility`). En rejillas largas, el holo es
   la animación CSS en bucle; la inclinación que sigue al dedo solo en la ficha.
6. **Textos en español de España**, tono cercano, como en los prototipos.
7. **Datos reales**: los números del prototipo son de ejemplo. Si falta un dato en el backend, avísalo en el
   resumen de la fase y propone: (a) endpoint mínimo, o (b) ocultar el bloque. No inventes valores.
8. Estados obligatorios en cada pantalla: **cargando** (skeletons con la forma final), **vacío** y **error con
   Reintentar**.
9. Responsive: móvil 390 (barra superior + pestañas abajo) y ordenador 1440 (carril lateral fijo de 240 px, contenido
   máx. 1120–1200 centrado, sin barra superior).

## 3. Plan por fases

Cada fase termina con: compila sin errores · probada a 390 y 1440 · reduce-motion revisado · commit
`rediseno: fase N – <nombre>` · resumen corto · **parar y esperar OK**.

### Fase 0 — Exploración y mapa (sin código de producto)
- Localiza: componente de carta (marco, holo, holo inverso, fundida), hoja móvil, diálogo, chips, desplegable,
  skeleton, toast, avatar, icono de polvo, carril lateral, pestañas.
- Localiza los servicios/endpoints de: carta y copias del usuario, precios Cardmarket (incl. holo inverso), fundir
  (niveles 10 / 16 / 26), favoritas, deseos, Top 9, mercadillo (precio sugerido), convertir en polvo, comprar con
  polvo, comodines del pase, búsqueda global y objetivos, cambios (propuestas, aceptar/rechazar/cancelar, regla 2×),
  duelos (retos, puntuación, XP, medalla Duelista).
- Entrega: tabla "pieza del diseño → componente/servicio existente → qué falta". Lista de datos que el diseño pide y
  quizá no existen, por ejemplo: "lo más buscado esta semana entre tus amigos", "las más caras del juego",
  "la tienen nora y teo", valor por carta en los cambios, desglose de puntuación del duelo, progreso de medalla.

### Fase 1 — Piezas compartidas
- Revisar tokens (ya existen) y añadir solo lo que falte como variables SCSS/CSS, no colores nuevos.
- Carta: variantes `falta` (gris), `fundida` (marco oro animado, tinte, filigrana `tc-fil`, sello ★/★★/★★★),
  marca `la tengo`, contador `×N`, dorso. Tamaños por `width` y todo lo interno en `cqw` (container queries).
- `card-fan` (1, 2, 3 y 5 cartas), `trade-balance`, `toast`, `medal` (oro y plata), `progress-ring` si no existe,
  `rarity-pill`, `kpi`, segmented control con contador.
- Directiva/servicio de **inclinación** (puntero + giroscopio con permiso en iOS, `deviceorientation` β/γ ±20°,
  rotateX ±9°, rotateY ±12°, holo y brillo siguiendo el punto, `sway` en reposo, desactivada con reduce-motion).
- Página de prueba interna (o Storybook si existe) con todas las variantes.

### Fase 2 — Ficha de carta (la más importante)
1. Esqueleto: diálogo grande en ordenador (inset 36/72, rejilla `600px | 1fr`), pantalla completa con hoja de dos
   alturas en móvil (media top 478, alta top 92).
2. Escenario: fondo con el color de la rareza, carta con inclinación, Girar (flip 700 ms), Ampliar (pantalla completa).
3. Bloques de información en este orden: cabecera → Favorita/Deseo/Top 9 → Tus copias (Normal / Holo inverso) +
   Mercado → Fundición → Repetidas (Vender con precio sugerido, Convertir) → Ficha técnica plegable → Atribuciones.
4. Fundir: panel con medalla, escalera de 3 niveles, barra oro y botón; animación de 2,3 s (ver especificación).
5. Variante "te falta": comprar con polvo, canjear comodín, deseos, quién la tiene → proponer cambio.
6. Anterior/siguiente según la lista de origen (flechas + ← → en ordenador, deslizar en móvil), precarga de la
   siguiente imagen.
7. Botón principal contextual en móvil (Fundir / Comprar / Convertir / Top 9).
8. Estados cargando/error. Probar las 4 variantes: común sin precio, hiper con precio alto, ultra fundida ★★, te falta.

### Fase 3 — Buscador (`/buscar`)
1. Estado inicial: héroe con campo (atajo `/`), chips "Prueba con", abanico de las 5 más caras del juego elegido.
2. Tus objetivos (tarjetas grandes con %, barra y 3 que faltan) + "Nuevo objetivo".
3. Listas "Lo más buscado" y "Las más caras" (o se ocultan si no hay datos: ver Fase 0).
4. Búsqueda progresiva con barra "Buscando en 87 expansiones… 42/87" y resultados que aparecen en streaming;
   skeletons del resto de la rejilla.
5. Resultados: segmento Todas / Las tengo / Me faltan, rareza, orden (precio, rareza, expansión), contador,
   "Guardar como objetivo".
6. Vacío con sugerencias ("¿Querías decir…?", coincidencias en otros juegos), cargando, error que conserva lo encontrado.

### Fase 4 — Social → Cambios
1. Secciones: Esperan tu respuesta (destacado, contador también en pestaña Social, lateral y segmento) → Esperando a
   tus amigos → Historial plegado.
2. `trade-table` horizontal (ordenador) y apilada (móvil) con abanicos, rareza, valor y balance.
3. Aceptar con animación "¡Trato hecho!" (3,1 s) → pasa al historial, toast, baja el contador. Rechazar / Cancelar.
4. "Proponer un cambio": hoja/diálogo para elegir amigo → lleva al perfil del amigo (flujo existente). En el editor
   de propuesta, el balance bloquea el envío si lo pedido > 2× lo dado (regalar sí se puede).
5. Vacío, cargando, error.

### Fase 5 — Social → Duelos
1. Marcador (V / D / racha / % ganados) y medalla Duelista con progreso.
2. Retos que esperan respuesta (sobre del rival boca abajo, "Abrir mi sobre" / "Rechazar"), en curso, terminados
   como tarjetas VS.
3. Cara a cara animado al abrir tu sobre si el rival ya abrió (parejas de peor a mejor cada 750 ms, marcador que sube,
   banda final con XP; botón "Ver resultado" para saltar). Si el rival no ha abierto, el duelo pasa a "En curso".
   Usar la misma animación de apertura de sobre que ya tiene la app antes del cara a cara.
4. "Retar a un amigo": amigo + expansión (desplegable propio).
5. Vacío, cargando, error.

### Fase 6 — Repaso final
- Contraste, foco y teclado en las 4 pantallas; lectores de pantalla en ficha y cara a cara.
- reduce-motion en todas las animaciones nuevas.
- Rendimiento en un móvil de gama media (rejilla de resultados con 40+ cartas animadas).
- Capturas 390 y 1440 de cada pantalla y estado para comparar con el lienzo.

## 4. Animaciones clave (tiempos de referencia)

| Momento | Secuencia | Clases en `tcg-prototipo.css` |
| --- | --- | --- |
| Inclinar carta | 140 ms lineal siguiendo puntero; `sway` 7 s en reposo | `.tilt`, `.tilt.idle`, `.tc-holo`, `.tc-glare` |
| Girar | rotateY 180° en 700 ms `--ease` | `.flip`, `.face` |
| Fundir (2,3 s) | copias doradas entran 0–1,1 s · anillo + destello 0,9–2,2 s · sello 1,35 s · halo del panel 0,9 s | `.fuse-ghosts`, `.fuse-ring`, `.fuse-flash`, `.fuse-stamp`, `.fusing`, `.just` |
| Trato hecho (3,1 s) | abanicos cruzan 0–1,15 s · rayos + sello 0,9 s · desvanece 2,6 s | `.deal`, `.give`, `.get`, `.deal-burst`, `.deal-stamp` |
| Cara a cara | avatares 550 ms · "VS" 600 ms (+350) · pareja cada 750 ms · banda final | `.slideL`, `.slideR`, `.vsbig`, `.pairIn`, `.res` |
| Entrada de resultados | 400 ms, escalonado 25 ms | `.pairIn` |
| Marcos por rareza | ultra plata 5 s · ilustración nácar 7 s · especial arcoíris 4,5 s + purpurina · hiper oro 3 s + destello 3,4 s | `.r-ultra`, `.r-ilus`, `.r-esp`, `.r-hiper` |

Movimiento base: 120 / 220 / 420 ms, `cubic-bezier(.2,.8,.2,1)`.

## 5. Especificación por pantalla

(Copiada de las notas de diseño del lienzo: componentes, medidas, tokens y estados.)

### 4.1 Ficha de carta

De formulario a vitrina: la carta manda, la información se agrupa en bloques y cada variante tiene UNA acción principal. Abre los prototipos: mueve el ratón sobre la carta, ← → para cambiar, F para girar y pulsa «Fundir 26 para ★★★».

**Estructura**

- **Ordenador**: diálogo a sangre `inset 36px 72px` (1296 × 828), rejilla `600px | 1fr`. Izquierda `card-stage`; derecha columna con scroll propio, padding `32 40`. Flechas anterior/siguiente fuera del diálogo (48 px, `--bg-elev-2`), teclado ← → F Esc.
- **Móvil**: carta 272 px arriba (top 70) + `card-sheet` con dos alturas: media (top 478) y alta (top 92). Deslizar en horizontal cambia de carta; tocar el asa sube/baja.
- Orden de bloques: cabecera → acciones rápidas → copias + mercado → fundición → repetidas → ficha técnica plegable → atribuciones.

**Componentes nuevos**

- `card-stage`: fondo `--bg-elev` + 2 radiales con `color-mix(var(--rc) 20%)`; variante `ra-esp` con tres radiales (violeta/azul/rosa al 8–16 %). Partes: carta con `tilt` (rotateX ±9°, rotateY ±12°, 140 ms lineal), capa `tc-holo` (color-dodge, sigue al puntero), `tc-glare` (overlay radial), sombra de suelo. En reposo, `sway` de 7 s. Giroscopio: mismo cálculo con `deviceorientation` (β/γ ±20°).
- `flip`: dos caras con `backface-visibility`, 700 ms `--ease`. Dorso del juego o segunda cara.
- `forge-panel`: borde 1 px degradado oro, fondo `--bg-elev` + radial oro 10 %. Partes: `medal` 68 px (oro animado, anillo discontinuo), título, `ladder` de 3 peldaños (done / cur / bloqueado), `bar.gold` y botón `btn-gold`.
- `card-sheet` (móvil): radio 24, asa 44 × 5, `stat` × 3 (Copias · Mercado · Nivel), barra de acciones fija: 3 iconos 44 px + botón principal flexible.
- `toast` de confirmación (Favorita, Deseo, Top 9, convertir): `--bg-elev-3`, 2,2 s.

**Prioridad de acciones**

- Siempre a mano: Favorita, Deseo y Top 9 (iconos con `aria-pressed`).
- Botón principal según la carta: ultra+ con copias listas → **Fundir**; te falta → **Comprar con polvo**; común con repetidas → **Convertir en polvo**; hiper única → **Poner en mi Top 9**.
- Vender y Convertir viven juntos en el bloque de repetidas; Vender despliega precio en polvo con sugerido. Si no hay repetidas, el bloque no aparece.

**Fundir: el momento (2,3 s)**

- 0–1,1 s: seis copias doradas (`fuse-ghosts`) entran desde fuera y se funden en la carta.
- 0,9–2,2 s: anillo cónico oro que gira y se expande + destello radial `#fff1c2`.
- 1,35 s: sello «★★★ ¡Ascendida!» con rebote; la carta pasa a `fund` (marco oro, tinte `color` 42 %, filigrana `tc-fil`, sello con estrellas) y el panel hace `just` (halo oro 900 ms).
- Reducir movimiento: sin vuelo ni anillo; cambio directo al estado final y toast.

**Variantes**

- **Ultra fundida ★★**: badge «★★ Forjada», escalera con ★ y ★★ hechos, 26/26 → listo para ★★★.
- **Hiper**: marco oro con destello; precio alto en `--price`; fundición en gris «Te faltan 9».
- **Común (Magic)**: sin precio («Sin precio de mercado»), sin fundición, ficha Magic (tipo y texto), atribución Scryfall.
- **Te falta**: carta en gris `grayscale + brightness .5`, chip «Te falta», comprar con polvo (perla), canjear comodín (ghost), deseos y «la tienen nora y teo» → proponer cambio.

**Tokens**

- Superficies `--bg-elev / -2 / -3`, bordes `--border(-soft)`, texto `--text / -dim / -faint`.
- Precio y tendencia `--price`; polvo `--dust`; fundición y medalla: degradado `hiper` y `--elite`. Ningún color nuevo: los oros salen del degradado hiper ya definido.
- Rareza solo en: marco de la carta, punto + nombre (`rarity-pill`) y halo del escenario.
- Radios 10 (botones s) / 14 (tiles) / 20 (diálogo, forge). Movimiento 120 / 220 / 420 ms.

**Accesibilidad**

- Diálogo con `role=dialog`, foco atrapado, Esc cierra; flechas con `aria-label` que nombra la carta vecina.
- Rareza siempre con texto; «Te falta» con texto e icono, no solo gris.
- Objetivos ≥ 44 px en móvil; 40 px en ordenador (botones pequeños con buen espacio).
- Atribuciones 12 px `--text-faint` (5,6:1 sobre `--bg-elev`).

### 4.2 Buscador

Una vuelta, no un rehecho: mismo selector de juego, mismo campo y misma rejilla. Lo nuevo es que al entrar ya hay algo que tocar. En el prototipo pulsa un chip («Charizard») y verás la búsqueda recorrer las expansiones.

**Estado inicial: «¿Qué carta persigues hoy?»**

- `search-hero` (radio 20, `--bg-elev` + 2 radiales violeta/rosa al 7–12 %): título, campo de 56 px con atajo `/`, botón perla y chips «Prueba con».
- A la derecha (ordenador) o arriba (móvil) un **abanico** con las 5 cartas más caras del juego elegido, con su marco y holo en movimiento. Cambia con el juego.
- **Tus objetivos** en grande: `goal-card` con fracción, % en Unbounded 30 px, barra fina y las 3 primeras que faltan (en gris) + «+20». Tocar = lanzar esa búsqueda. Última tarjeta discontinua «Nuevo objetivo».
- Dos listas: **Lo más buscado esta semana** (entre tus amigos, con tu progreso en mono) y **Las más caras** (precio en `--price`, «la tienes / te falta»).

**Resultados**

- Línea resumen «37 cartas con «charizard» · tienes 14» + «Guardar como objetivo» (pasa a badge verde «Objetivo guardado»).
- Filtros compactos: segmento Todas · Las tengo · Me faltan (con contadores), desplegable propio de rareza y orden (precio, rareza, expansión).
- Rejilla: 8 columnas en ordenador (≈126 px, gap 22/16), 3 en móvil. Las que faltan: gris; las tuyas: marca perla `tc-own` arriba a la derecha.
- Entrada escalonada 25 ms por carta (`pairIn` 400 ms).

**Buscando (progresivo)**

- `search-progress`: punto `pulse` azul (`--accent-2` = info), «Buscando en 87 expansiones…», barra y contador mono «42/87».
- Los resultados se pintan en cuanto llegan; el resto de la rejilla son skeletons del tamaño de carta, así no salta el diseño.

**Vacío, cargando y error**

- Vacío: tres cartas vacías en abanico con lupa, «Nada con «xyz»», «¿Querías decir…?» y coincidencias en otros juegos (chips con contador).
- Cargando: skeletons del héroe, objetivos y listas.
- Error: conserva lo encontrado y ofrece «Reintentar» desde la expansión donde se cortó.

**Tokens y medidas**

- Neutro siempre: chips `--bg-elev` / activo perla; info en `--accent-2`; precios `--price`.
- El único color de la pantalla lo ponen las cartas (marcos de rareza) y los puntos de rareza con su nombre.
- Móvil: campo 52 px + botón cuadrado 52, chips 40 px, listas en filas de 60 px; contenido con 100 px abajo para la barra de pestañas.

### 4.3 Cambios

Cada cambio es una mesa: lo que das a un lado, lo que recibes al otro, y el balance en medio. Lo que espera tu respuesta va arriba y con contador en la pestaña. En el prototipo pulsa «Aceptar cambio» en la mesa de iker.

**Orden de la pantalla**

- 1. **Esperan tu respuesta** (eyebrow + `cnt`): mesas completas, resaltadas con borde degradado perla `hl` y chip azul «Te toca».
- 2. **Esperando a tus amigos**: fila compacta (miniaturas 44 px, balance y «Cancelar» en `btn-d`).
- 3. **Historial** plegado con contador; filas de 52 px con badge Aceptado (verde) / Rechazado / Cancelado (neutros).
- «Proponer un cambio» perla arriba a la derecha (ordenador) o flotante sobre la barra de pestañas (móvil).

**Componente `trade-table`**

- Ordenador: rejilla `1fr | 220px | 1fr`, padding `18 22`, radio 20. Cada lado: eyebrow con avatar, abanico (`fan-1/2/3`, cartas 104 px, 260 × 168), lista nombre · rareza · valor en mono.
- Centro: círculo 56 px con ⇄, totales en mono a cada lado y `trade-balance`.
- Móvil (`trade.v`): apilado Das → balance → Recibes; abanicos de 74 px con la lista a la derecha; botones Rechazar (1fr) / Aceptar (1,6fr).
- Pie con acciones separado por `--border-soft`.

**Componente `trade-balance`**

- Pista de 8 px: tramo permitido `--bg-elev-3` (0–2×) y tramo prohibido `--danger` al 28 % (2–3×), con tope rojo de 2 px en el 2×.
- Marcador perla 16 px en «lo que se pide / lo que se da». Texto: «Cambio justo · iker pide 0,9× lo que da» o «Cerca del límite» a partir de 1,6×.
- En el editor de propuesta, pasado 2× el marcador se vuelve `--danger`, el texto `--danger-text` («Pides más del doble de lo que das») y el botón Enviar queda deshabilitado. Regalar (0×) siempre se puede.

**«¡Trato hecho!» (3,1 s)**

- 0–1,15 s: los abanicos cruzan de lado (`dealGive` / `dealGet`, arco con -30 px y giro 4°).
- 0,9 s: rayos cónicos perla (`deal-burst`) + sello «¡Trato hecho!» (Unbounded 26, borde perla, giro -4°).
- 2,6 s: la mesa se desvanece y entra en el historial como «Aceptado · ahora»; toast con la carta recibida; el contador baja.
- Reducir movimiento: sin cruce; sello y toast directos.

**Vacío, cargando, error**

- Vacío: dos huecos de carta discontinuos con ⇄, «Aún no tienes cambios» + nº de repetidas y CTA. Abre la hoja/diálogo «Proponer un cambio» (buscador + amigos con «312 repetidas que te faltan»).
- Cargando: skeletons de mesa (330 px). Error: aviso de que nada se acepta solo + Reintentar.

**Tokens**

- Todo neutro; color solo en marcos de carta y puntos de rareza. Info «Te toca» en `--accent-2`; aceptado `--success`; límite `--danger`.
- Valores en `--f-num`, sin color (no son precios de mercado sino valor del cambio).

### 4.4 Duelos

De lista de estados a estadio: marcador arriba, retos que piden respuesta, duelos en curso y resultados como tarjetas VS. En el prototipo pulsa «Abrir mi sobre» en el reto de nora para ver el cara a cara.

**Orden de la pantalla**

- 1. `duel-scoreboard`: eyebrow «Tus duelos · temporada 4», KPIs en JetBrains Mono 34 px (Victorias · Derrotas en `--text-dim` · Racha con llama · anillo de % ganados) y la medalla **Duelista · Plata** con barra «23/30 victorias para Oro».
- 2. **Te retan** (contador también en pestaña y lateral): tarjetas resaltadas `hl` con el sobre del rival boca abajo en abanico, «¡nora te reta en 151!», estado («ya ha abierto su sobre» / «aún no») y caducidad. Acciones: **Abrir mi sobre** (perla) y Rechazar.
- 3. **En curso**: fila VS con tu mejor carta y la del rival boca abajo + «Aún no ha abierto» con punto `pulse`.
- 4. **Terminados**: rejilla 2 columnas (1 en móvil) de `vs-card`.
- «Retar a un amigo» perla arriba (ordenador) / flotante (móvil).

**Componente `vs-card`**

- Cabecera: badge Victoria (`--success`) / Derrota (`--danger-text`) / Empate (neutro), expansión y fecha, XP en `--dust`.
- Cuerpo `1fr auto 1fr`: carta 70 px + avatar + nombre de la mejor carta con su rareza + puntuación mono 18 px. «VS» Unbounded en `--text-faint`.
- La carta ganadora lleva contorno perla 1,5 px con halo (`winner`); la perdedora queda igual, sin castigo visual.

**Cara a cara (animación)**

- Entrada: avatares deslizan desde los lados (550 ms) y «VS» cae con golpe (`vsPunch`, escala 2,4 → 1, giro -4°).
- Cada 750 ms aparece una pareja (peor → mejor) con GANAS / EMPATE / PIERDES y el marcador sube. La última pareja (las mejores) va resaltada.
- Final: banda perla «¡Ganas el duelo! 1.247 – 584», bonus de la mejor carta ×3, «+60 XP» y progreso de Duelista. «Ver resultado» salta la animación.
- Al cerrar: el reto pasa a Terminados, el marcador suma la victoria y la racha, y sale un toast.
- Reducir movimiento: todas las parejas de golpe, sin deslizamientos.

**Retar a un amigo**

- Diálogo 560 px (ordenador) / hoja (móvil): 4 amigos como opciones grandes con avatar, lista de expansiones como desplegable propio abierto, y botón «Retar a nora en 151» que repite la elección.

**Vacío, cargando, error**

- Vacío: tu avatar VS un hueco discontinuo con «+», texto de cómo funciona y CTA.
- Cargando: skeleton del marcador, de los retos y de las tarjetas. Error: recuerda que los sobres no se abren solos.

**Tokens**

- Medalla Plata con `--silver` (#c9cedb) en degradado; oro solo cuando llegue a Oro (`--elite`). XP en `--dust`.
- GANAS `--success` sobre 14 %; PIERDES `--danger-text` sobre 12 %; EMPATE `--text-dim` sobre `--bg-elev-3`. Siempre con texto, nunca solo color.
