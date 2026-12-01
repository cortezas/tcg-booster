# Prompt para Claude Code: rediseño v2 (navegación, Juegos, Inventario, Social, Expansión, Apertura, efectos por rareza, aperturas nuevas, Tienda, Pase y Perfil)

Pega esto en tu sesión de Claude Code dentro de `tcg-booster`.

---

Vamos a aplicar el rediseño v2 de TCG Booster. Está en el lienzo de diseño (https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK). Tienes una copia de cada pantalla en `docs/diseno-v2/*.dc.html`. Son plantillas HTML con estilos en línea y un `<script>` con los datos de ejemplo. Léelas para sacar las medidas, los colores, los textos y el comportamiento. **No las copies tal cual**: tradúcelas a nuestros componentes Angular, tokens y clases globales.

## Reglas

- Sigue `CLAUDE.md` en todo: Angular 20 standalone, OnPush, signals y control flow nuevo. SCSS mobile-first con los tokens de `src/styles.scss`. Usa `data-tier` / `--tier` en vez de repetir colores por rareza. Fuentes autoalojadas. UI en español y sin emojis.
- Los colores de las plantillas ya son los de "Bóveda nocturna". Cada hex se corresponde con un token:

  | Hex | Token |
  | --- | --- |
  | `#0A0C12` | `--bg` |
  | `#12151E` / `#1A1E2A` / `#232838` | `--bg-elev*` |
  | `#2C3245` | borde |
  | `#EEF0F6` / `#A3AABD` / `#7D849A` | `--text*` |
  | `#F4F1EA` | `--accent` (perla) |
  | `#5BC8F5` | `--accent-2` (foco) |
  | Tiers | `--tier-*` |

  No metas hex sueltos si ya hay un token. Si falta uno (por ejemplo el amarillo del polvo, `#F7D774`, o el dorado de Élite, `#F2C14E`), añádelo como token con nombre.
- Accesibilidad:
  - Foco visible.
  - `aria-current` en la navegación, `role="tablist"`/`tab` en las pestañas y `aria-pressed` en los chips de filtro.
  - Diálogos con `aria-modal` y cierre con Esc.
  - Áreas táctiles de al menos 44 px.
  - `prefers-reduced-motion` desactiva animaciones y transiciones.
- Hay trabajo sin commitear en el repo. No lo pises: revisa `git status` antes de empezar. Si algo choca con lo que ya está a medias, para y pregúntame.
- **Haz una fase cada vez y un commit por fase.** `npm run build` y `npm run test:ci` tienen que pasar antes de cada commit. Al acabar cada fase, dime qué has hecho y qué no has podido hacer.
- Cambios de base de datos: siempre en una **migración nueva** en `supabase/migrations`, con RLS y `grant … to authenticated`. Nunca edites migraciones ya aplicadas.

## Cambio de reglas del juego (importante, afecta a varias fases)

1. **Los sobres de las expansiones son gratis**, pero **con el límite de 1.000 al día por persona** (hotfix del 01-12-2026, `core/economy/limits.ts` + trigger en SQL). Mientras dure el rediseño **se mantiene** (las pantallas y colas nuevas lo respetan) y **se quita en el último paso, al subir el rediseño** (previsto el finde): entonces se borra `limits.ts`, el aviso y el trigger (migración nueva que quite `pack_openings_daily_limit`). Quita cualquier otro coste de la apertura normal. El "sobre del día" actual pasa a ser la recompensa diaria premium (punto 2); si algo depende de él (ranking "Hoy", retos, pase…), avísame antes de romperlo.
2. **Sobres premium.** Son los únicos que cuestan polvo, y cada uno lleva **al menos una holo o mejor asegurada**. Se consiguen de tres formas:
   - **Tienda**, pagando polvo.
   - **Pase de temporada**, como premios de nivel.
   - **Recompensa diaria**: un sobre premium al día que mantiene la racha.

   Implementa el "premium" como una variante del sobre de una expansión: mismas cartas, pero con el hueco de holo asegurado. Así reutilizas `pack.service` y `pack-boost`.
3. Abrir varios sobres seguidos (1, 5 o 10) es una cola: se abre uno, se ve su resumen y el botón principal dice "Abrir el siguiente (2 de 5)".

## Fase 1: Navegación

Referencias: `MenuMovil`, `JuegosMovil`, rail de `JuegosEscritorio`.

- **Móvil, barra inferior de 4 pestañas: Juegos · Inventario · Social · Perfil.** El menú sale del botón hamburguesa **arriba a la izquierda de cada pantalla principal**, ya no de "Menú" en la barra.
- **Menú lateral** superpuesto desde la izquierda (304 px), con fondo oscurecido y Esc o tocar fuera para cerrar:
  - Arriba, la cabecera con avatar y anillo, polvo y racha.
  - Grupos:
    - **Jugar**: Juegos, Inventario, Buscar cartas
    - **Comunidad**: Social, Cambios, Duelos
    - **Progreso**: Pase de temporada, Tienda, Perfil
    - **Más**: Ajustes, Admin (solo admin), Cerrar sesión
  - Cada ítem puede llevar un contador (Social, Cambios) o una etiqueta (Pase "Nivel").
- **Escritorio (≥1024 px)**: carril lateral de 240 px con los mismos grupos y contadores, y el usuario abajo.
- Sigue siendo `navItems` en `app.ts`. Añade `group`, `badge` y `primary` donde haga falta, para que una sección nueva se añada en un solo sitio.
- Las rutas que todavía no existan (Inventario, Cambios, Duelos, Ajustes) pueden apuntar de momento a una página vacía con `.empty-state`. Las fases siguientes las rellenan.
- El carril y la barra se ocultan en la apertura (`/…/open`), como ahora.

## Fase 2: Juegos (portada)

Referencias: `JuegosMovil`, `JuegosEscritorio`.

1. Banner **"Recompensa diaria · Sobre premium listo"** con la racha y un botón Abrir / Recoger y abrir. Si ya se recogió, muestra cuándo sale el siguiente.
2. **Seguir**: carrusel en móvil y 4 columnas en escritorio con las últimas expansiones abiertas, con porcentaje y barra.
3. **Mis juegos**: tarjetas grandes con abanico de 3 cartas, color del juego, metadatos y progreso.
4. **Todos los juegos**: chips de categoría que filtran (Todos / TCG / Deportes / Videojuegos / Lucha) y rejilla (3 columnas en móvil, 7 en escritorio). En escritorio, además, un buscador con atajo `/`.

## Fase 3: Inventario (nueva)

Referencias: `InventarioMovil`, `InventarioSeleccion`, `InventarioEscritorio`.

- **Cartas fundidas**: ya existe la versión de 1 nivel (`golden_cards`, `fuse_golden`, `holo-card [golden]`). El diseño
  `FundidaCard.dc.html` y `docs/prompt-claude-design-fundidas.md` la amplían a estrellas: hazlo con una migración nueva
  (p. ej. `golden_cards.stars`), sin editar `*_shop_golden.sql`.
- Todas las cartas del usuario de todos los juegos, **sin entrar en cada expansión**. Ruta `/inventario`.
- **Resumen arriba**: cartas totales · distintas · valor en € · repetidas.
- **Filtros**:
  - Móvil: chips rápidos (Repetidas, Fundidas, Nuevas de los últimos 7 días, Favoritas) y un selector de juego.
  - Escritorio: panel lateral de 268 px con juego, rareza y estado (checkbox + contador), rango de precio y fila de filtros activos que se pueden quitar.
- **Orden**: más valiosas por defecto.
- **Rejilla**: 3 columnas en móvil, 6 en escritorio. Cada carta muestra ×N, punto de NUEVA, precio y la versión fundida si la tiene (usa el componente de carta fundida).
- **Modo selección**:
  - Se entra con el botón "Seleccionar". Hay "Todas las repetidas".
  - Barra inferior con "Convertir en polvo · +N" y "Ofrecer en un cambio".
  - **Siempre se queda 1 copia** y las fundidas no se pueden seleccionar (salen atenuadas).
  - El polvo por carta sale de la tabla que ya usáis para convertir repetidas.
- Lista virtualizada o paginada: puede haber miles de cartas.

## Fase 4: Social

Referencias: `SocialMovil`, `SocialRanking`, `SocialEscritorio`.

- **Móvil**: pestañas Muro · Ranking · Cambios · Duelos, con contador.
  - **Muro**: fila de amigos con estado en línea, luego el feed:
    - Tirada: carta destacada con rareza y precio.
    - Fundida: carta y nivel de estrellas.
    - Propuesta de cambio: te pide / te da, con botones.
    - Reto de duelo.
    - Cada entrada lleva reacciones Fuego / Envidia / Comentarios (iconos SVG, sin emojis).
  - **Ranking**: periodo (semana / temporada / siempre), podio de 3 y lista con cuánto sube o baja cada uno. Tu fila va resaltada.
  - **Cambios y Duelos**: lista con estado (Pendiente / Enviado / Completado / Victoria) y botón para crear uno nuevo.
- **Escritorio, 3 columnas**:
  - Izquierda: amigos con estado.
  - Centro: feed con filtros Todo / Tiradas / Fundidas / Colecciones.
  - Derecha: ranking semanal top 5, cambio pendiente con Aceptar / Contraoferta y duelos.
- Usa lo que ya haya en `features/social`. Si Cambios o Duelos no existen todavía en backend, deja la interfaz con datos vacíos y apúntalo en `docs/pendientes.md`. No inventes tablas sin preguntarme.

## Fase 5: Dentro de una expansión

Referencias: `ExpansionMovil`, `ExpansionEscritorio`.

- **Móvil**:
  - Cabecera con volver, nombre de la expansión y polvo.
  - Bloque superior con el sobre (componente `SobreArt`, ver fase 6), anillo de progreso (142/197 · te faltan 55) y probabilidades por rareza (más el enlace "Ver todas las probabilidades").
  - Pestañas **Todas / Tengo / Faltan / Repetidas** con contador. Rejilla de 4 columnas. **Las que no tienes salen en gris** (grayscale + bajo brillo, nombre "???").
  - **Barra fija abajo**: "¿Cuántos sobres?" 1 / 5 / 10, y el botón "Abrir sobre" / "Abrir 5 sobres". **Sin precio**, con el texto "Los sobres de las expansiones son gratis. Ábrelos sin límite." (el límite de 1.000 se quita al subir el rediseño).
- **Escritorio**: panel izquierdo de 340 px (sobre grande, progreso, probabilidades, cantidad y botón). A la derecha, pestañas, contadores por rareza (fila que hace wrap) y rejilla de 7 columnas.
- Al abrir se va a la apertura (fase 6) con el número de sobres elegido.

## Fase 6: Apertura de sobre

Referencias: `Apertura` (móvil, ya existe), `AperturaEscritorio`, `ExpansionAbriendo`, `AperturaRevelando`, `AperturaResumen`.

- **Móvil**: la apertura actual se queda como está (rasgar, revelar, resumen). Añade:
  - "· sobre 2 de 5" junto al nombre cuando hay cola.
  - En el resumen, "Resumen del sobre 2 de 5" y el botón "Abrir el siguiente (3 de 5)".
  - Cerrar vuelve a la expansión.
- **Escritorio: pantalla completa propia**, no un marco de móvil. Tres momentos:
  1. **Sobre**:
     - Sobre grande en el centro, flotando, con la línea discontinua para rasgar ("o arrastra por la línea de arriba · Espacio").
     - A la izquierda, la **cola** de sobres que quedan. A la derecha, "Qué puede salir" (probabilidades y cuántas te faltan).
     - Arriba, Cerrar, nombre · sobre N de M, y los 10 puntos de progreso.
  2. **Revelando**:
     - Etiqueta de rareza (y NUEVA) encima. Carta grande (300 px) en el centro, con halo del color del tier.
     - La anterior pequeña a la izquierda. A la derecha, nombre, número, precio y "Primera copia / Ya tenías N".
     - Las de rara o mejor salen **boca abajo** con el dorso brillando y se revelan al pulsar.
     - Debajo, "Siguiente carta" y una **tira de 10 huecos** que se va llenando. Arriba a la derecha, "Saltar".
  3. **Resumen**:
     - "N cartas nuevas" y las 10 cartas en una rejilla de 5 con NUEVA y rareza.
     - Panel derecho: mejor carta, colección antes → después, valor del sobre, repetidas, polvo si las conviertes y XP del pase.
     - Botones: "Abrir el siguiente (2 de 5)" / "Compartir en el muro" / "Volver a la expansión".
- Respeta lo que ya funciona: Espacio / Intro abre, botón Saltar, giro de carta y arreglos de iPhone. Es un cambio de layout de escritorio, no de lógica.
- Crea un componente compartido **`SobreArt`** (sobre con color, abreviatura, nombre y nº de cartas, variante `premium` con la pastilla PREMIUM, variante `flat` sin halo) y úsalo en Expansión, Tienda, Juegos y Apertura. Puedes partir de `booster-pack.component` si encaja.

## Fase 7: Efectos de apertura por rareza

Cada rareza tiene **una firma propia** en sus cinco momentos: sobre, preaviso, carga, revelado y estela. Referencias:

- `docs/diseno-v2/EfectosRareza.dc.html`: la tabla con las 8 rarezas × 5 momentos.
- `docs/diseno-v2/RarezaFX.dc.html`: el componente. El `<style>` tiene los keyframes `fk-*` y `renderVals` dice qué capas lleva cada rareza en cada fase.
- `docs/diseno-v2/ProbadorEfectos.dc.html`: la secuencia completa encadenada.

Léelos como especificación y tradúcelos a nuestros componentes.

### Lo que hay ahora (para no romperlo)

- `reveal-item.ts`: `CHARGE_MS`, `startsFaceDown`, `isBigHit` y `JACKPOT_FX`.
- `reveal-stack.component.*`:
  - Tinte de fondo, brillo boca abajo y carga (pulso / temblor / temblor + crecer).
  - Ráfaga de 12 rayos y partículas.
  - Rótulo, jackpot con confeti de todos los colores y temblor de la pila.
  - `is-next-hit` con «Algo brilla debajo…».
- `booster-pack.component.*`: aura del sobre según `PackHint` (`ultra | illustration | special | serial | hyper | god`), con fondos al rasgar.
- `shared/services/feedback.service.ts`: sonido y vibración por rareza.

Mantén tal cual la lógica de la pila: tocar, mantener pulsado, Saltar, el giro y los arreglos de iPhone. **Lo que cambia es el aspecto y los tiempos.**

### Las firmas

| Rareza | Firma | Sobre | Preaviso (boca abajo) | Carga | Revelado | Estela |
| --- | --- | --- | --- | --- | --- | --- |
| Común | Polvo | — | — (boca arriba) | — | Rebote suave y 6 motas grises que suben | Rastro gris muy tenue |
| Poco común | Trazo | — | — (boca arriba) | — | Línea verde que recorre el borde una vez (SVG `stroke-dashoffset`) y 5 motas | Línea verde fina |
| Rara | Destello | — | Contorno azul que respira | **500 ms**: escáner de luz que sube por el dorso | Giro en Y; línea de luz horizontal que se abre y 2 brillos de 4 puntas en esquinas opuestas | 2 líneas azules |
| Holo | Prisma | — | Reflejo cónico que gira sobre el dorso (`mix-blend-mode: screen`) y fuga de luz | **800 ms**: dos barridos diagonales | Barrido diagonal azul→violeta→rosa sobre la cara y 4 haces que se abren detrás | Cinta de 3 colores y chispas |
| Ultra | Latido | Aura magenta que respira, ondas lentas y la línea de rasgado encendida | Fuga de luz fuerte por los bordes y halo | **1.200 ms**: latidos que se aceleran (6 ondas) | Entrada de golpe (escala 1,3 → 0,96 → 1 con brillo), 16 rayos, onda de color y onda blanca, rótulo | 3 líneas y chispas |
| Ilustración | Lienzo | Brasas que suben por los lados del sobre | Brasas que suben del dorso | **1.400 ms**: 3 pinceladas cruzan el dorso | La carta **se pinta** de izquierda a derecha (`clip-path` + sepia que se va), foco de galería desde arriba, brasas, rótulo | Rastro de brasas hacia arriba |
| Especial | Aurora | 3 auroras borrosas (nácar, azul, rosa) y destellos | Dorso iridiscente: reflejo y barrido nácar | **1.800 ms**: oscurece alrededor y las auroras **convergen** en la carta, temblor | Destello blanco, auroras alrededor, 18 esquirlas de nácar en rombo, onda, rótulo | 4 líneas iridiscentes |
| Hiper | Corona | Rayos de oro girando, el sobre tiembla y cae polvo de oro | **Corona** dibujada en el dorso (sin logo) y fuga de oro | **2.200 ms**: oscuridad, el dorso **se agrieta** con líneas de oro y latidos | Destello, corona que estalla y crece, rayos, ondas oro y blanca, **lluvia de oro y perla** (rectángulos que caen girando), rótulo | Líneas de oro y monedas |

Colores: siempre `--tier-*`. Especial usa nácar (`#E9E4FF`) con reflejos azul (`#9EE3FF`) y rosa (`#F7C6E8`); añádelos como tokens (`--tier-special-aurora-*`). Hiper usa oro (`--tier-hyper`) y perla (`--accent`).

### Cambios concretos

1. **`CHARGE_MS`** pasa a ser: `rare 500, holo 800, ultra 1200, illustration 1400, special 1800, hyper 2200` (común y poco común siguen a 0).
2. **Revelado**:
   - Sustituye la ráfaga genérica de 12 rayos por la capa de cada rareza.
   - **Quita el confeti de todos los colores** (`hue` aleatorio). En hiper pasa a ser la lluvia de oro y perla; en especial, esquirlas de nácar.
   - El rótulo se queda solo de ultra en adelante. Usa el estilo nuevo: pastilla oscura con borde y halo del color del tier, Unbounded, espaciado `.14em`, entrada en diagonal.
3. **Animación de entrada de la cara** por rareza, en el `.flipper` o en un envoltorio:

   | Rareza | Entrada |
   | --- | --- |
   | Común y poco común | pop |
   | Rara y holo | giro con rebote |
   | Ultra | slam |
   | Ilustración | se pinta |
   | Especial | sube desde el desenfoque |
   | Hiper | corona (de 0,5 a 1,12 y a 1) |

4. **Preaviso en la pila** (`is-current.is-down` e `is-next-hit`): cada rareza con su capa, sin decir cuál es. El texto de debajo pasa a ser escalonado, nunca con el nombre:
   - Ultra o ilustración: «Algo brilla debajo…».
   - Especial o hiper: «Algo brilla mucho debajo…».
5. **Carga**:

   | Rareza | Carga |
   | --- | --- |
   | Rara y holo | pulso |
   | Ultra | latido acelerado |
   | Ilustración | temblor y pinceladas |
   | Especial | temblor fuerte, oscurecer y auroras que convergen |
   | Hiper | temblor fuerte, oscurecer y grietas (SVG con `pathLength="100"` y `stroke-dashoffset`) |

6. **Sobre** (`booster-pack`): cambia el aura de cada `PackHint` por la de la tabla.
   - `serial`: la de su rareza más un sello «Nº ··/10» que parpadea al rasgar.
   - `god`: la de hiper, amplificada (más rayos y oscurece el resto de la pantalla).
7. **Estela**: al pasar la carta (`data-leaving`), deja 1–4 líneas del color del tier que se estiran y se desvanecen. De holo en adelante añade chispas; en hiper, monedas.
8. **Sonido y vibración** (`feedback.service`): que acompañen a cada firma.
   - Rara: nota con eco.
   - Ultra: golpe grave sincronizado con el último latido.
   - Ilustración: un barrido tipo pincelada antes del acorde.
   - Especial: acorde brillante tipo coro.
   - Hiper: la fanfarria actual.
   - Mantén `JACKPOT_FX`.
9. **Rendimiento**: partículas con `transform` y `opacity` solamente, sin canvas. Solo se crean en la carta actual y se quitan al acabar. Comprueba en móvil (Chrome DevTools, CPU ×4) que no baja de 50 fps en el revelado de hiper.
10. **Reducir movimiento**: sin partículas, temblores, ondas, barridos ni carga animada. Solo el halo fijo del color, la carta y el rótulo. La carga dura 0.

### Cómo hacerlo

- Crea un archivo de estilos propio para los efectos (por ejemplo `pack-opening/components/rarity-fx.scss`) con las capas y keyframes, usando `data-tier` y `data-phase`. Así no sigues engordando `reveal-stack.component.scss`, que ya va por 700 líneas.
- Las posiciones «aleatorias» de las partículas, fijas y generadas una vez como ahora: nada de `Math.random` en cada render.
- Actualiza los tests de `reveal-stack` que dependan de `CHARGE_MS` o de los textos.
- Esta fase va en dos commits: uno para la pila (preaviso, carga, revelado y estela) y otro para el sobre y el sonido.

## Fase 8: Aperturas (rasgar y caja mejoradas, y tres nuevas)

Referencias en `docs/diseno-v2/`:

- `AperturasGuia.dc.html`: cuándo se usa cada una.
- `AperturaRasgar`, `AperturaCaja`, `AperturaAbanico`, `AperturaSellado` y `AperturaDuelo`: los prototipos.

Toca `booster-pack.component.*`, `booster-box.component.ts` y `pack-opening.page.*`. Las cinco acaban en la pila de revelado de la fase 7, salvo la caja (que resume) y el duelo (que compara).

Cada apertura la decide el tipo de sobre o el modo, **no un menú**:

| Apertura | Cuándo |
| --- | --- |
| Rasgar | Sobre normal |
| Caja | Caja de 36 |
| Abanico | Opción en Ajustes |
| Sellado | Sobres premium |
| Duelo | Al aceptar un duelo |

1. **Rasgar (mejorada)**. Mantén el gesto actual de arrastrar por la tira, que ya funciona.
   - La parte rasgada de la tira se curva hacia arriba (gira con `--tear`) con **borde dentado** (`clip-path` en zigzag). Al completar, sale volando en diagonal.
   - **Luz por el corte**: una franja que crece con `--tear`. Es tenue y perla si `hint === 'none'`; si no, va del color del escalón y con más halo. Es el preaviso del sobre: no dice qué rareza es.
   - Chispa en la punta del corte que sigue al dedo, con 6 partículas.
   - Al abrir, el envoltorio cae hacia abajo y **las 10 cartas salen en abanico** (arco de unos 9° entre cartas). Luego se recogen en la pila; las buenas, con el borde del color de su escalón.
2. **Caja de 36: NO SE TOCA** (decisión del usuario, 01-12-2026). La caja se queda como está ahora (36 sobres seguidos,
   rasgando uno a uno, con `booster-box.component.ts`); nada de «Abrirlos todos de golpe» ni la rejilla de 6×6. Solo
   puede heredar los estilos visuales nuevos (colores, tipografía, tokens). Ignora el resto de este punto y
   `AperturaCaja.dc.html`. Además hay un límite de 1.000 sobres al día (`economy/limits.ts`): respétalo en todas las
   aperturas y colas nuevas.

   ~~Propuesta original (descartada)~~:
   - Al tocarla se levanta la tapa (`rotateX`) y se ven los 36 sobres por arriba. Los que llevan especial o hiper ya brillan dentro.
   - Dos botones: **«Abrirlos todos de golpe»** y «Uno a uno, rasgando» (el flujo actual).
   - Con «todos de golpe»:
     - Rejilla de 6×6 que se abre sola, unos 90 ms por sobre. Cada sobre se convierte en su mejor carta, y las de ultra o más se quedan encendidas.
     - Barra con «N/36 sobres · N cartas buenas».
     - Después, **«Lo mejor de la caja»**: solo las de ultra o más, de menos a más, en grande y con rayos del color del tier.
     - Al final, un resumen de cartas, nuevas, colección antes → después, repetidas y XP.
   - Respeta `BOX_MIN_HITS` y lo que haya de pity.
3. **Abanico (nueva)**. Opción en Ajustes: «Elegir el orden».
   - Tras rasgar, las 10 cartas quedan boca abajo en abanico y el usuario toca la que quiera.
   - La carta tocada sube, se gira en grande con su efecto de rareza y queda boca arriba en el abanico.
   - Las de ultra o más laten por el borde con su color; las de rara y holo tienen un borde algo más claro. No se dice cuál es cuál.
   - Botón «Revelar el resto».
   - Accesible: cada carta es un `button` con etiqueta.
4. **Sobre premium sellado (nueva)**. Para todos los sobres premium: tienda, pase y recompensa diaria.
   - Sello de lacre dorado en el centro del sobre, con un anillo de progreso alrededor.
   - Se **mantiene pulsado** unos 1,2 s (con Espacio / Intro en teclado). El sello tiembla cada vez más rápido y se agrieta.
   - Si se suelta antes, el progreso vuelve atrás.
   - Al completar, el sobre se **parte en dos mitades** que se separan y sale una onda dorada.
   - **La carta asegurada (holo o más) sale primero, sola y en grande**. Luego las otras 9 en la pila normal.
   - Con «reducir movimiento», basta con pulsar una vez.
5. **Duelo cara a cara (nueva)**. Al aceptar un duelo de sobres.
   - Pantalla partida: el rival arriba y tú abajo, con avatar, expansión y valor acumulado.
   - Se abren los dos sobres a la vez y las cartas salen **por parejas**. En cada pareja, una pastilla en el centro dice «GANAS», «PIERDES» o «EMPATE», y la carta ganadora late.
   - Marcador de parejas ganadas.
   - **El ganador del duelo sigue siendo el de la mejor carta**, como ahora. El marcador es solo espectáculo.
   - Al final: «Revancha» y «Ver duelos».

Haz esta fase en un commit por apertura.

## Fase 9: Tienda

Referencias: `TiendaMovil`, `TiendaCompra`, `TiendaEscritorio`.

- **Oferta destacada**: caja de 10 sobres premium con precio rebajado y cuenta atrás.
- **"Sobres premium · 1 holo o más asegurada en cada uno"**: chips por juego y rejilla (2 columnas en móvil, 6 en escritorio) con el sobre `premium`, el juego, cuántas te faltan y el precio en polvo.
- **Hoja de compra** (móvil: hoja inferior; escritorio: diálogo):
  - Contenido: sobre, cuántas te faltan, cantidad − / +, total con descuento (5+ y 10+), y cuánto te quedará.
  - Botones: "Comprar y abrir" (lleva a la apertura con la cola) o "Guardar en el inventario".
  - Si no llega el polvo, el botón pone "Te falta polvo" y queda deshabilitado.
- **Para tu perfil**: dorsos de carta, marcos de avatar y títulos.
- **Escritorio**: tarjeta "Cómo conseguir polvo" junto a la oferta.
- **No hay dinero real**: todo es polvo. Nota al pie: "Los sobres de las expansiones son gratis…".
- **Precios**: los de ejemplo del diseño (premium 250–350, caja 2.400) son **demasiado baratos** para nuestra economía (se ganan
  ~50-70 de polvo por sobre y hay gente con 200.000+). Parte de lo que ya hay en `core/economy/shop.ts` (Jumbo 2.500 … Leyenda
  60.000, duplicado en SQL `shop_price`) y mantén el descuento por cantidad (−6 % con 5, −10 % con 10). La tienda actual
  (`features/shop`, tipos Jumbo/Potenciado/con Hit/Mega/Dorado/Leyenda) se rediseña con este aspecto, no se tira: el sobre
  premium = un tipo más de esa lista.

## Fase 10: Pase de temporada

Referencias: `PaseMovil`, `PaseRetos`, `PaseEscritorio`.

- **Cabecera**: insignia de nivel, "Temporada N · nombre", días que quedan, barra de XP (640 / 1.000) y "+XP hoy".
- **Pase Élite**: se desbloquea con polvo e incluye lo ya alcanzado. Va en una tarjeta en móvil y en un botón en la cabecera de escritorio.
- **Recompensas**:
  - Móvil: línea vertical de niveles, columna Gratis a la izquierda y Élite a la derecha.
  - Escritorio: carril horizontal con flechas y "Recoger todo".
  - Estados de cada premio:
    - Recogido: atenuado.
    - **Listo para recoger**: borde amarillo que brilla y se recoge al tocar.
    - Bloqueado: atenuado.
    - Élite sin pase: candado.
  - Cada 5 niveles, premio grande.
  - **Los premios de sobres son sobres premium.**
- **Retos**: hoy y esta semana, con progreso, valor y XP. Los hechos van atenuados con barra verde.
- Contador de "por recoger" en la pestaña Recompensas y en el menú (etiqueta "Nivel").

## Fase 11: Perfil (antes Estadísticas)

Referencias: `PerfilMovil`, `PerfilEscritorio`. Si ya está hecho, solo comprueba que encaja con la navegación nueva.

- **Ruta**: `/perfil`, con redirección desde `/stats`.
- **Tarjeta de jugador**: nivel, título, posición, medallas, racha, polvo y barra del pase.
- **Mi vitrina**: 9 cartas, con fundidas.
- **Bloques**: KPIs, retos, logros, por juego y por rareza.
- **Ajustes**: idioma, interruptores y cerrar sesión / borrar colección.
- **Escritorio**: 2 columnas.

## Al terminar

Actualiza `CLAUDE.md` (navegación, Inventario, reglas de sobres gratis/premium, `SobreArt` y las firmas de cada rareza) y `docs/pendientes.md` con lo que quede. Dame un resumen corto por fase.
