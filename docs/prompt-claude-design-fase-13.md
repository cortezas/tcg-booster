# Prompt para Claude Design — continuación (fase 13: Mercadillo y perfil del amigo)

Es para pegarlo en la MISMA conversación de Claude Design donde se hizo el rediseño de la fase 12 (ficha, buscador,
Cambios y Duelos): ya conoce la app y el sistema «Bóveda nocturna». Copia todo lo que hay debajo de la línea.

Adjunta además, si puedes:
- Capturas actuales del Mercadillo (Social → Mercadillo) y del perfil de un amigo (`/social/<usuario>`), móvil y ordenador.
- 2 o 3 capturas de lo ya implementado de la fase 12 (ficha, Cambios, Duelos) para que vea cómo ha quedado.

---

# Ya está implementado lo de la fase 12 — siguientes 2 pantallas

Hola de nuevo. Ya hemos llevado a la app todo lo que diseñaste. Te cuento cómo ha quedado y luego te pido las dos
pantallas que faltan, que son de las que más usa la gente.

## 1. Lo que ya está hecho (para que lo tengas en cuenta y reutilices piezas)

- **Piezas compartidas**: abanico de cartas (`card-spread`, también boca abajo), anillo de progreso, medallas
  (oro/plata/apagada), barra fina `meter`, píldora de rareza con su color, KPIs grandes en JetBrains Mono, badges
  `ok/ko`, contador `cnt`, etiqueta de resultado GANAS / PIERDES / EMPATE y skeletons. Hay una página interna con todas
  las piezas y datos de prueba.
- **Ficha de carta**: vitrina con la carta grande (holo, girar, ampliar) sobre un fondo sutil del color de su rareza, la
  información a la derecha en el ordenador y en una hoja que sube en el móvil; acciones agrupadas; precio de mercado;
  **fundir** con niveles ★ / ★★ / ★★★, barra de copias y animación del sello; estado «Te falta» con comprar con polvo.
  Desde la ficha se **pone a la venta** una repetida (precio en polvo, con uno sugerido).
- **Doradas «Bóveda»**: la carta fundida lleva marco dorado con barrido de luz, remaches y sello con estrellas; ahora se
  ve igual en la rejilla de la colección y en el inventario, con más halo cuantas más estrellas.
- **Buscador**: estado inicial con sugerencias y objetivos en grande, resultados con filtros compactos, contador y
  progreso «Buscando en N expansiones…».
- **Social → Cambios**: cada cambio es una mesa (lo que das · balance · lo que recibes), «Esperan tu respuesta» arriba,
  «Esperando a tus amigos» e historial plegado; «¡Trato hecho!» con los abanicos que se cruzan.
- **Social → Duelos**: marcador (victorias, derrotas, racha, % ganados), medalla Duelista con progreso, retos con el sobre
  del rival boca abajo, en curso y terminados como tarjetas VS con la mejor carta de cada uno, hoja «Retar a un amigo»
  (amigo + juego + expansión). El **cara a cara** saca las parejas solas de peor a mejor, el marcador sube y acaba en una
  banda con el resultado, XP, Revancha y Seguir.
- **Repaso final**: contraste, foco y teclado (hojas con foco atrapado y Esc), reducir movimiento en todo lo animado y
  las animaciones holo se pausan fuera de pantalla para que las rejillas largas vayan fluidas en el móvil.
- Además: Social carga mucho más rápido (las consultas del ranking tardan ahora entre 5 y 120 ms).

Todo sigue con las mismas reglas: interfaz neutra, color solo para las rarezas (y el oro del polvo/élite), Angular +
SCSS sin librerías, móvil 390 y ordenador 1440 con el carril lateral de 240 px.

## 2. Mercadillo (Social → Mercadillo) — IMPORTANTE, se usa mucho

**Cómo funciona hoy** (todo existe ya):
- Cualquiera pone a la venta una **repetida** desde la ficha de la carta, por un precio en **polvo** (se sugiere la mitad
  de lo que costaría fabricarla). La copia sale de su colección al ponerla en venta y vuelve si la retira.
- Los demás la **compran** con un toque si tienen polvo suficiente; la compra es atómica (si dos compran a la vez, solo
  uno se la lleva) y al vendedor le llega un aviso push.
- Cada anuncio tiene: carta (imagen, nombre, rareza, holo inverso o no), expansión, juego, vendedor, precio y fecha.
- Tus propios anuncios salen mezclados con un botón «Retirar».

**Cómo se ve hoy**: un título, una frase («Para vender una, ábrela en tu colección y toca Vender. Tienes X de polvo») y
una **lista plana** de filas: miniatura, nombre, rareza, «expansión · vendedor» y un botón con el precio. Sin filtros,
sin orden, sin distinguir lo que te falta de lo que ya tienes, y mis anuncios perdidos entre los demás.

**Lo que quiero**: que parezca un **mercado de verdad**, que den ganas de mirar y comprar.
- **Cabecera** con tu polvo bien visible y acceso a **«Mis anuncios»** (lo que tengo en venta, cuánto suma, retirar
  o cambiar el precio) y a **«Vender una repetida»** (hoja para elegir una repetida de tu colección y ponerle precio,
  con el sugerido y el precio de mercado en € como referencia). Hoy solo se vende desde la ficha.
- **Escaparate**: las cartas como **cartas** (rejilla con su efecto holo y su rareza), no filas. Cada una con precio en
  polvo, vendedor (avatar) y una marca clara de **«Te falta»** (lo más importante para decidir) o «La tienes ×N».
- **Filtros y orden**: juego, expansión, rareza, «Solo las que me faltan», holo inverso; ordenar por recientes, precio
  (sube/baja), rareza y «chollos» (precio en polvo bajo para su rareza o su precio en €). Buscador por nombre.
- Arriba, opcional: una fila destacada («Te faltan y están a la venta», «Chollos», «Recién puestas»). Propón lo mejor.
- **Comprar**: confirmación corta (carta, precio, polvo que te queda) y un momento de «¡Comprada!» (la carta vuela a
  tu colección). Si no te llega el polvo: el botón lo dice («Te faltan 350 de polvo») en vez de quedarse gris sin más.
- **Ficha de un anuncio** al tocar la carta: puede reutilizar la ficha de carta con la barra de compra abajo.
- Estados: cargando (skeletons de carta), vacío («Nadie vende nada ahora mismo · Pon tú la primera»), sin resultados
  con los filtros, error con Reintentar, y «ya la ha comprado otro» si llegas tarde.
- Ejemplo: «iker vende Mew ex (ultra, 151) por 1.200 de polvo · Te falta».

## 3. Perfil de un amigo (`/social/<usuario>`) — hoy es muy flojo

Se usa sobre todo para **proponer cambios** (y para retar a un duelo y cotillear su colección).

**Lo que tiene hoy**, todo en una columna larguísima: avatar y nombre; chips de juego; puntos (total, expansiones
completas, juegos); botón «Retar a un duelo» que despliega un desplegable de expansión; su **Top 9**; «Para cambiar» con
dos chips («Te puede dar N» / «Le puedes dar N») y debajo **todas** las cartas en una rejilla sin fin (pueden ser
cientos), donde tocas para marcar y aparece una barra «Das X · Recibes Y · Proponer cambio» (con aviso si está
desequilibrado); y al final la lista de **sus expansiones** con su progreso. Sin filtros, sin buscar, sin orden: para
encontrar una carta hay que hacer scroll eterno.

**Lo que quiero**:
- **Cabecera del amigo** compacta: avatar, nombre, nivel del pase/medallas, puntos, y acciones principales
  **Proponer cambio** y **Retar a un duelo** (la hoja de duelo ya existe; reutilízala).
- **Modo cambio** pensado como el flujo principal: dos lados (Te puede dar / Le puedes dar) con **filtros** (expansión,
  rareza, nombre) y **orden** (rareza, valor, expansión), agrupado por expansión o paginado — nunca una rejilla
  infinita. La selección debe verse siempre: una **bandeja/mesa** que se va llenando con lo que das y lo que recibes y
  el **balance de cambio justo** (lo que pides no puede valer más del doble de lo que das; regalar sí se puede). Reutiliza
  la mesa de intercambio de Cambios para que el flujo sea el mismo antes y después de proponer.
- En el ordenador: aprovechar el ancho (por ejemplo, lista de cartas a la izquierda y la mesa fija a la derecha).
  En el móvil: la mesa como barra/hoja abajo que se expande.
- **Su colección** en otra pestaña o sección: Top 9 como vitrina, sus expansiones con progreso (y comparar con la tuya:
  «tú 80 % · nora 45 %»), sus mejores tiradas recientes.
- Si ya hay un cambio pendiente con ese amigo, mostrarlo arriba («Esperando su respuesta» / «Te ha propuesto…»).
- Estados: cargando, «no existe ese usuario», «no tiene repetidas que te falten», error.
- Ejemplo: perfil de «nora» → te puede dar 37 cartas (6 de Escarlata y Púrpura 151), le puedes dar 12.

## 4. Qué necesito que me entregues

1. Las 2 pantallas en **móvil (390) y ordenador (1440)** con sus estados, como prototipos HTML/CSS navegables (que se
   vean comprar, «Mis anuncios», vender una repetida, filtrar y la mesa de cambio llenándose).
2. Una nota corta por pantalla: componentes nuevos (partes y variantes), medidas, tokens y qué piezas de la fase 12
   reutiliza.
3. Las mismas reglas: interfaz neutra, color solo para las rarezas, nombres de usuario de ejemplo (nora, iker, teo,
   lucia) y textos en español de España.
