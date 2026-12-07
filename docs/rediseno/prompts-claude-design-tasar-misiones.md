# Prompts para Claude Design: Tasar cartas y Misiones (07-12-2026)

Dos encargos independientes: pegar cada uno en una conversación **nueva** de Claude Design, siempre con el bloque 0
(contexto) delante. Si le conectas el repositorio, el bloque 0 le dice dónde mirar.

- **A — Tasar cartas**: la carta en una funda rígida tasada (estilo PSA, diseño propio) que se gira en 3D con el reflejo
  del metacrilato. Lo más importante es que el 3D se vea de verdad (bloque A1).
- **B — Misiones**: pantalla nueva en la barra lateral con retos de colección de todos los juegos.

Lo que se decida aquí no está construido: la mecánica (precios, notas, tiempos) es una propuesta y se cierra con el
usuario antes de programarla.

---

## 0 — Contexto (pegar al principio de cada conversación)

```
Contexto del proyecto: TCG Booster, una PWA (Angular 20, móvil primero y también ordenador) para abrir sobres virtuales
y coleccionar entre amigos. Textos de la interfaz en español de España.

Juegos: cartas reales de Pokémon, One Piece, Magic, Yu-Gi-Oh!, Riftbound, Star Wars Unlimited, Lorcana, Gundam,
Digimon, Dragon Ball Fusion World, League of Legends (skins), WWE, Cómics (Marvel y DC), Anime, y en pruebas cajas de
armas tipo Counter-Strike 2, Vinilos (discos por género musical) y Videojuegos (carátulas en una caja 3D de su consola).
Cada juego tiene expansiones; cada carta tiene una rareza y un «tier» de color (común, poco común, rara, ultra,
ilustración, especial, híper). Existen cartas doradas (fundir 10 copias, con 1-3 estrellas), holo inverso, cartas
numeradas /10, polvo (la moneda: se gana convirtiendo repetidas y se gasta en la tienda, fabricar cartas, el pase…),
pase de temporada, logros con medallas, Social (muro, ranking, cambios, duelos y mercadillo).

Sistema visual «Bóveda nocturna»: tema oscuro, UI neutra en tinta y perla, y el color reservado SOLO a las rarezas.
Tipografías: Unbounded (títulos), Inter (texto), JetBrains Mono (números). Referencia de pantallas y sistema:
https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK

Si tienes el repositorio conectado, respeta lo que ya hay:
- Tokens y clases globales: src/styles.scss (--bg*, --text*, --accent, --tier-*, --tier-fill, .btn, .chip, .badge,
  .eyebrow, .display, .num, .skeleton, .empty-state).
- Ficha de carta (la carta se gira arrastrando 360° y con el botón «Girar»; panel de datos a la derecha en ordenador y
  hoja desde abajo en móvil): src/app/features/collection/components/card-detail.component.*
- Carta con efecto holo, brillo por rareza e inclinación: src/app/shared/components/holo-card
- Caja 3D de videojuego (cubo CSS con preserve-3d, lomo, trasera): src/app/shared/components/game-card
- Inventario: src/app/features/inventory · Perfil y logros: src/app/features/stats · Pase: src/app/features/season
- Navegación: móvil con pestañas abajo y menú lateral desplegable; ordenador con barra lateral de 240 px por grupos
  (Jugar: Juegos, Inventario, Buscar cartas, Contratos · Progreso: Pase de temporada, Tienda, Perfil · Más: Ajustes).
Debe sentirse parte de la app, no una app aparte. Todo se dibuja en HTML/CSS (sin WebGL ni modelos 3D): el 3D es CSS
3D (perspective, preserve-3d, varias caras) más capas de brillo.
```

---

## A1 — La carta tasada en 3D (lo principal)

```
Diseña la CARTA TASADA: una carta metida en una funda rígida de metacrilato sellada, como las de las casas de tasación
de cartas (PSA, Beckett, CGC), pero con DISEÑO PROPIO de la app (sin logos, nombres ni colores de esas marcas). La marca
de la tasación es de la app: «Bóveda · Tasación» o similar (propón nombre y sello).

La pieza (proporción real de una funda: ~3,1 × 5,4 pulgadas; la carta 63×88 mm dentro):
1. Etiqueta arriba, dentro del metacrilato: nombre de la carta, expansión y número, año, juego, y a la derecha la NOTA
   grande (1-10) con su palabra («GEMA 10», «IMPECABLE 9», «CASI NUEVA 8»…). Número de certificado en mono y un
   código tipo QR/barras. La etiqueta de un 10 es especial (propón: borde dorado, holograma, otro color).
2. La carta en su hueco, con un marco interior que la sujeta y un poco de aire alrededor.
3. El metacrilato: bordes biselados gruesos que se ven al girar (el canto tiene grosor, no es un plano), esquinas
   redondeadas, y un REFLEJO DE CRISTAL que se mueve al inclinar/girar (una franja de luz diagonal, más un brillo suave
   en los biseles). Que se note que hay una capa de plástico por encima de la carta, separada de ella (paralaje: al
   girar, la carta y la etiqueta se mueven un poco distinto que el reflejo de la superficie).
4. La trasera: el dorso de la carta a través del plástico, un holograma de autenticidad y la marca grabada.

Comportamiento (hay que enseñarlo en el prototipo, interactivo):
- Se gira arrastrando con el dedo o el ratón en los dos ejes, 360°, con inercia, y vuelve sola a la cara más cercana
  (como la ficha de carta actual). Botón «Girar» para darle la vuelta.
- En reposo, un balanceo muy suave para que el reflejo se mueva solo.
- Con el giroscopio del móvil, el reflejo sigue la inclinación.
- La carta de dentro conserva su efecto holo de rareza (debajo del reflejo del plástico).
Entrega: la funda en grande (ficha de carta, móvil 390 px y ordenador 1440 px) y una miniatura para rejillas
(inventario, mercadillo, muro) con la nota en un chip. Explica cómo está construida en capas (qué elemento es cada
cara del canto, qué capa da el reflejo) para poder llevarla a CSS 3D.

Opcional, si da tiempo: la misma idea para las cajas de Videojuegos (caja sellada dentro de una vitrina acrílica con
nota, como las tasaciones de juegos precintados) y los Vinilos.
```

## A2 — Mandar a tasar y el momento de la nota

```
Diseña el FLUJO DE TASAR, en móvil y ordenador:
1. En la ficha de una carta que tienes: botón «Tasar» (junto a Fundir / Convertir). Hoja con: la carta, precio en polvo
   (depende del valor de la carta), cuánto tarda (p. ej. 1 hora; «Exprés» al momento por el doble), qué notas pueden
   salir con su probabilidad (10 rarísimo) y qué cambia con la nota (vale más en el mercadillo, sale en el muro).
   Aviso: la copia tasada queda sellada (no se puede convertir ni fundir; se puede vender o cambiar).
2. «En tasación»: la carta en una bandeja con cuenta atrás. Una lista «Mis tasaciones» (en curso y listas).
3. LA REVELACIÓN DE LA NOTA (el momento clave, que emocione): la funda llega, se ve la etiqueta tapada, y la nota se
   descubre con tensión (un 10 con su celebración propia, como los efectos de rareza de la app; un 4 con algo digno, no
   humillante). Después, «Ver en mi vitrina» y «Compartir en el muro».
4. Dónde se ven luego: inventario (filtro «Tasadas» y orden por nota), vitrina del perfil, mercadillo (la nota en el
   anuncio) y el muro («Ana ha sacado un 10 en Charizard»).
```

---

## B — Pantalla Misiones

```
Diseña una pantalla NUEVA llamada «Misiones», con su entrada en la barra lateral (grupo Progreso, entre Pase de
temporada y Tienda; en móvil, en el menú desplegable). Es el sitio de los retos de colección de TODOS los juegos: el
objetivo es tener muchísimas misiones (cientos), generadas a partir del catálogo, que den ganas de abrir sobres con
cabeza y no a lo loco.

Tipos de misión (propón más):
- Cruzadas entre expansiones o juegos: «Toda la discografía de Queen» (Vinilos), «Zelda en todas las consolas»
  (Videojuegos), «Los 151 primeros Pokémon en cualquier expansión», «Luffy en 10 cartas distintas» (One Piece),
  «Un personaje en tres juegos distintos» (Spider-Man en Cómics y en Anime…).
- Por rareza o acabado: «10 cartas de ilustración de un mismo juego», «5 doradas de 3 estrellas», «un set de holo
  inverso completo».
- Por juego: «Completa una expansión de cada era», «Todas las comunes de una expansión».
- Temporales: misiones de la semana y del evento en curso (Navidad).
Cada misión: título, juego (icono), progreso (7/12) con las cartas que faltan en miniatura (grises), premio (polvo,
sobres con hit, dorsos, títulos, medalla) y «Reclamar» cuando está completa. Al tocarla: detalle con todas las cartas
que cuentan (tengo / me falta) y atajos a la expansión o a comprar la que falta con polvo.

La pantalla:
1. Cabecera con el progreso total (misiones completadas, premios por reclamar) y la racha de misiones.
2. Filtros por juego y por tipo; pestañas «En curso» (las más cercanas a completarse primero), «Para reclamar»,
   «Completadas».
3. Destacadas arriba: las 3 que estás a punto de terminar.
4. Estados: vacía (juego sin misiones), cargando (skeleton), todo completado.
Entrega en móvil (390 px) y ordenador (1440 px, con la barra lateral de 240 px), más el detalle de una misión y el
momento de reclamar el premio.
```
