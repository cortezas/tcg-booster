# Prompt para Claude Design — rediseño v2, fase 12

Es para una conversación NUEVA de Claude Design: el prompt lleva todo el contexto (producto, sistema de diseño,
estructura de la app y contenido de cada pantalla). Copia todo lo que hay debajo de la línea.

Adjunta además, si puedes:
- Capturas actuales de las 4 pantallas (móvil y ordenador): ficha de carta, buscador, Social → Cambios y Duelos.
- 2 o 3 capturas de pantallas ya rediseñadas (Inventario, Perfil y la portada de Juegos), para que vea el estilo.
- Opcional: el diseño de referencia del rediseño v2 (https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK).

---

# Rediseño de 4 pantallas de TCG Booster

Hola. Necesito que diseñes 4 pantallas de una app que ya existe y que ya tiene casi todo rediseñado. Estas 4 son las
que se han quedado atrás y se notan pobres al lado del resto. Te doy todo el contexto porque empiezas desde cero.

## 1. Qué es la app

**TCG Booster** es una PWA (web instalable en el móvil) para **abrir sobres virtuales de juegos de cartas coleccionables y
completar colecciones**, sin dinero real. La usa un grupo de amigos (decenas de personas, en España) que abre cientos o
miles de sobres al día, compite en rankings y se cambia cartas.

- Juegos: Pokémon, Magic, One Piece, Yu-Gi-Oh!, Lorcana, Star Wars Unlimited, Dragon Ball, Digimon, Riftbound, fútbol y
  NBA (cromos propios con fotos libres), League of Legends (skins) y unos 18 más. Imágenes reales de las cartas.
- Bucle principal: entras a una expansión → abres sobres (animación de rasgar y revelado carta a carta con efectos
  según la rareza) → las cartas van a tu colección → completas expansiones, subes en el ranking, ganas medallas.
- Economía: el **polvo** (moneda interna) sale de convertir cartas repetidas; con él compras cartas que faltan, sobres
  especiales en la tienda o el Pase Élite. Hay un **pase de temporada** con 50 niveles.
- Social: muro con las mejores tiradas de tus amigos (en tiempo real), ranking, **cambios** de cartas repetidas entre
  amigos, **duelos** de sobres y un mercadillo (vender repetidas por polvo).
- Idioma: **todo en español** (de España, tono cercano: "Te falta", "¡Te reta Raúl!", "Abrir sobre").

## 2. Plataforma y forma de la app

- **Móvil primero** (diseña a 390 × 844). Abajo hay una barra de 4 pestañas (Juegos · Inventario · Social · Perfil);
  en las pantallas principales hay una barra arriba con el botón de menú, el nombre de la sección y el polvo que tienes.
- **Ordenador** (diseña a 1440 × 900): carril lateral FIJO de 240 px a la izquierda con las secciones agrupadas (Jugar:
  Juegos, Inventario, Buscar cartas · Comunidad: Social, Cambios, Duelos, Mercadillo · Progreso: Pase, Tienda, Perfil ·
  Más: Ajustes) y el usuario abajo. El contenido ocupa el resto (máx. ~1200 px centrado, o todo el ancho si la pantalla
  lo pide). Sin barra de arriba en el ordenador.
- Se implementa en **Angular + SCSS**, sin librerías de UI ni de animación: todo lo que diseñes tiene que poder hacerse
  con HTML y CSS (gradientes, máscaras, `transform`, `@property`, `conic-gradient`, `backdrop-filter`) y algo de JS.
  Nada de vídeos ni Lottie. Las animaciones deben ir fluidas en un móvil normal.

## 3. Sistema de diseño ("Bóveda nocturna") — úsalo tal cual

Idea: **la interfaz es neutra (tinta oscura + perla) y el color se reserva a las rarezas de las cartas**. Así, cuando
algo tiene color, significa algo. Tema oscuro siempre.

**Colores**
```
Fondos:   --bg #0a0c12 · --bg-elev #12151e · --bg-elev-2 #1a1e2a · --bg-elev-3 #232838
Bordes:   --border #2c3245 · --border-soft #1f2433
Texto:    --text #eef0f6 · --text-dim #a3aabd · --text-faint #8b92a8 (mínimo legible)
Acción:   --accent #f4f1ea (perla: botón principal, con texto #0a0c12) · --accent-2 #5bc8f5 (foco, enlaces, info)
Estados:  --success #4cc38a · --danger #ff7a7a · --danger-text #ff9c9c · --price #6fd6a3 (precios en € y subidas)
Especial: --dust #f7d774 (polvo y progreso del pase) · --elite #f2c14e (Élite, oro) · --silver #c9cedb (2.º puesto)
```

**Rarezas** (de peor a mejor; cada carta tiene una). Es el ÚNICO color fuerte de la app:
```
común         #9aa3b5  gris
poco común    #4cc38a  verde
rara          #5b9bff  azul
holo          #a77bff  violeta
ultra         #f06fc8  rosa
ilustración   #ff8a5b  naranja (claro #ffd3b8)
especial      arcoíris: conic-gradient(#5bc8f5, #a77bff, #f06fc8, #f2c14e, #4cc38a) / nácar #e9e4ff
hiper         oro: linear-gradient(100deg, #b8860b, #f2c14e 35%, #fff1c2 50%, #f2c14e 65%, #b8860b)
```
Las cartas buenas tienen un **marco animado** propio: ultra plata pulida, ilustración nácar que gira, especial arcoíris
con purpurina, hiper oro con un destello que cruza. Además existe el **holo inverso** (versión brillante de una carta
normal) y las cartas **fundidas** (ver la ficha de carta).

**Tipografía** (autoalojadas)
- Títulos: **Unbounded** (600-700), grande y con poco interlineado.
- Texto: **Inter**. Mínimo 16 px en campos de texto (iPhone hace zoom si no).
- Números (precios, contadores, porcentajes): **JetBrains Mono**.
- "Eyebrow": texto pequeño en mayúsculas con espaciado, encima de los títulos.

**Forma**: radios 10 / 14 / 20 px; las cartas con proporción real 63 × 88 y esquinas redondeadas pequeñas.
Sombras suaves con un filo de luz arriba (`inset 0 1px 0 rgb(255 255 255 / .05)`). Movimiento: 120 / 220 / 420 ms,
`cubic-bezier(.2,.8,.2,1)`.

**Componentes que ya existen** (reutilízalos con este aspecto):
- Botones: principal perla (relleno), secundario "ghost" (borde), peligro (rojo).
- Chips (filtros, píldoras redondas; el activo en perla) y badges ("¡NUEVA!", "Completa", contadores).
- Desplegables propios (nunca el `<select>` del sistema).
- Barras de progreso finas; anillo de progreso.
- Hojas que suben desde abajo en el móvil (con asa) y diálogos centrados en el ordenador.
- Skeletons (bloques oscuros con un brillo que pasa) mientras cargan los datos.
- Avatares redondos con la inicial; el del usuario lleva un anillo dorado con el progreso del pase.
- Icono de polvo: un destello de 4 puntas en `--dust`.

**Accesibilidad**: texto ≥ 4,5:1 sobre cualquier fondo, objetivos táctiles ≥ 44 px, foco visible, y todo lo animado
con alternativa para "reducir movimiento". Los colores de rareza nunca van solos: siempre con el nombre de la rareza.

## 4. Las 4 pantallas

Para cada una: **móvil y ordenador**, y sus estados (**cargando** con skeletons, **vacío** y **error**). Usa datos
realistas de ejemplo (nombres de cartas de Pokémon y Magic, usuarios como "raul", "dani", "marta", "sergio").

### 4.1 Ficha de carta (LA MÁS IMPORTANTE)

Se abre al tocar cualquier carta en la colección, el inventario, el perfil o el buscador. Hoy es una hoja con la carta y
una lista larga de botones uno debajo de otro: parece un formulario. Tiene que ser **la vitrina de la carta**: que dé
ganas de tenerla, de fundirla y de enseñarla.

Contenido (todo existe ya):
- **La carta grande** con su efecto holográfico según la rareza (se inclina al mover el dedo o el ratón, o con el
  giroscopio). Botón para **girarla** (dorso del juego, o la otra cara si es de doble cara) y **Ampliar** a pantalla
  completa.
- **Nombre**, expansión (logo + nombre), número ("025/165"), **rareza** con su color, juego. Si es nueva: "¡NUEVA!".
- **Tus copias**: Normal ×3 · Holo inverso ×1 (selector Normal / Holo inverso si existen las dos versiones).
- **Precio de mercado** (Cardmarket, en €; el del holo inverso aparte) y el valor de tus copias.
- **Fundir** (cartas ultra o mejor). Niveles: ★ **Fundida** (con 10 copias), ★★ **Forjada** (16 más), ★★★
  **Ascendida** (26 más). La fundida se ve dorada (tinte, marco de filigrana, sello con estrellas). En la ficha: insignia
  del nivel actual, barra "12/16 copias para ★★" y el botón "Fundir 16 para ★★". Tiene que sentirse como un logro, no
  como un botón más. Diseña también el momento de fundir (animación corta).
- **Ficha técnica** cuando la hay, plegable: Pokémon (PS, tipo, fase, debilidad, retirada, ataques con daño),
  Magic (tipo y texto), y siempre el ilustrador.
- **Acciones**: Favorita (corazón), Deseo (para que tus amigos sepan que la buscas), **Top 9** (ponerla en la vitrina
  de tu perfil), **Vender** en el mercadillo (solo repetidas; precio en polvo con uno sugerido), **Convertir en polvo**
  las repetidas.
- Si **no la tienes**: carta atenuada con "Te falta", precio para **comprarla con polvo** o **canjear un comodín** del
  pase, y "Añadir a deseos".
- **Atribuciones** obligatorias según la fuente (p. ej. "Datos de Scryfall", "Foto: autor · licencia CC BY-SA
  (Wikimedia Commons)", aviso legal de Riot en las skins). Discretas pero visibles.
- **Anterior / siguiente** de la lista de donde vienes (deslizar en el móvil; flechas y teclado en el ordenador).

Diseño esperado:
- Ordenador: carta grande a la izquierda (sobre un fondo que tome el color de su rareza, muy sutil) y la información
  en una columna a la derecha. No una hoja estrecha centrada.
- Móvil: la carta arriba ocupando casi todo el ancho; la información en una hoja que se puede subir, con las acciones
  principales siempre a mano (no 8 botones apilados: agrupa y prioriza).
- Variantes a enseñar: carta común sin precio; hiper con precio alto; ultra fundida ★★; carta que te falta.

### 4.2 Buscador de cartas (`/buscar`) — una vuelta, sin rehacerlo

Busca por nombre en TODAS las expansiones de un juego y marca las que tienes. Hoy: selector de juego + campo de texto
y, al buscar, una rejilla de cartas (con su efecto holo moviéndose) con la marca de "la tengo". También permite
**guardar una búsqueda como objetivo** ("Todos los «Charizard»: 14 de 37") y ver la lista de objetivos con su %.

Problema: **al entrar está vacío** y no engancha. Quiero:
- Un **estado inicial llamativo**. Ideas (elige o combina): abanico de cartas destacadas del juego elegido, "lo más
  buscado", las cartas más caras del juego, tus objetivos en grande con su progreso, sugerencias rápidas en chips
  ("Charizard", "Pikachu", "Mewtwo"…). Propón tú lo que mejor funcione.
- Resultados: mantener las cartas animadas; filtros compactos (rareza, "Las tengo / Me faltan"), contador ("37
  cartas · tienes 14") y orden (precio, rareza, expansión). Mientras busca en todas las expansiones, una barra
  "Buscando en 87 expansiones… 42/87" con los resultados apareciendo.
- **Objetivos** con más presencia: tarjeta con barra, % y las 3 primeras cartas que te faltan.
- Vacío ("Nada con «xyz»") y cargando.

### 4.3 Social → Cambios — más llamativo

Cómo funciona: en el perfil de un amigo eliges cartas repetidas suyas y tuyas y le propones el cambio. Solo se cambian
**repetidas** (quien da se queda al menos con una copia). Hay un **balance de cambio justo**: lo que pides no puede valer
más del doble de lo que das (regalar sí se puede); la barra lo avisa y bloquea el botón si te pasas. El amigo acepta o
rechaza; tú puedes cancelar el tuyo mientras espera.

Hoy es una lista plana con botones Aceptar / Rechazar / Cancelar. Quiero:
- Cada cambio como una **mesa de intercambio**: lo que das ↔ lo que recibes, con las cartas en abanico, su rareza y
  valor, el avatar de cada uno y la barra del balance.
- Orden y estados: **esperando tu respuesta** (arriba, destacado, con contador también en la pestaña), esperando al
  amigo, y el historial (aceptado, rechazado, cancelado) plegado.
- Momento de **"¡Trato hecho!"** al aceptar (las cartas cruzan de lado).
- Vacío: invitar a "Proponer un cambio" (abre una hoja para elegir amigo).
- Ejemplo: "dani te ofrece Pikachu ex (ultra) + 2 comunes por tu Mew ex (ultra)".

### 4.4 Social → Duelos — más llamativo

Cómo funciona: retas a un amigo en una expansión; cada uno abre **un sobre**; gana quien saque la mejor carta
(puntuación: la mejor carta pesa mucho y luego la suma de todas). Si cuando abres tú el rival ya abrió, ves el duelo
**cara a cara**: las cartas por parejas de peor a mejor con GANAS / PIERDES / EMPATE y un marcador. Las victorias dan
XP del pase y la medalla "Duelista".

Hoy es una lista de duelos con su estado. Quiero:
- Cabecera tipo **marcador**: victorias / derrotas / racha y tu medalla de Duelista.
- **Retos que esperan tu respuesta** muy visibles ("¡marta te reta en 151!" → "Abrir mi sobre" / "Rechazar").
- Duelos **en curso** (esperando al rival) y **terminados** como tarjetas "VS": los dos avatares, la mejor carta de
  cada uno, quién ganó y la puntuación.
- "Retar a un amigo" como acción principal (abre una hoja para elegir amigo y expansión).
- Vacío y cargando.

## 5. Qué necesito que me entregues

1. Las 4 pantallas en **móvil (390) y ordenador (1440)**, con los estados de cada una, como prototipos HTML/CSS
   navegables (que se vean las animaciones clave: inclinar la carta, fundir, "trato hecho", el VS).
2. Una nota corta por pantalla con: componentes nuevos (nombre, partes, variantes), medidas y espaciados, y qué
   tokens usa cada cosa. Nada de colores nuevos fuera de los tokens salvo que lo justifiques.
3. Respeta la regla de oro: **interfaz neutra, color solo para las rarezas** (y el oro del polvo/élite).
