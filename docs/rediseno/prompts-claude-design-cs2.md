# Prompts para Claude Design: cajas tipo CS2 (06-12-2026)

Pegar en una conversación **nueva** de Claude Design (sin la caché de la anterior), en este orden: 0 (contexto) junto
con el 1, y luego el 2 y el 3 en la misma conversación nueva. Si le conectas el repositorio, el bloque 0 le dice dónde
mirar.

Nota sobre el 3D: la API pública de CS2 solo da imágenes 2D ya renderizadas de cada skin (no modelos ni texturas), y los
modelos del juego son de Valve. Por eso el prompt 3 pide una vista «Inspeccionar» 2.5D (inclinar, girar en un
arco, zoom, luz que barre), que sí se puede hacer bien en la web. Un 3D de verdad con la skin puesta no es viable sin
esos archivos.

---

## 0 — Contexto (pegar al principio, con el prompt 1)

```
Contexto del proyecto: TCG Booster, una PWA (Angular 20, móvil primero y también ordenador) para abrir sobres virtuales
de cartas coleccionables (Pokémon, One Piece, Magic, Yu-Gi-Oh!, etc.) entre amigos. Textos en español de España.

Sistema visual «Bóveda nocturna»: tema oscuro, UI neutra en tinta y perla, y el color reservado SOLO a las rarezas.
Tipografías: Unbounded (títulos), Inter (texto), JetBrains Mono (números). Referencia de pantallas y sistema:
https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK

Si tienes el repositorio conectado, respeta lo que ya hay:
- Tokens y clases globales: src/styles.scss (--bg*, --text*, --accent, --tier-*, .btn, .chip, .badge, .eyebrow…).
- Inventario: src/app/features/inventory (resumen arriba con cartas, distintas, valor y repetidas; vistas «Cartas» y
  «Por expansión»; filtros en panel lateral de 268 px en ordenador y hoja desde abajo en móvil).
- Página de una expansión: src/app/features/collection (progreso, probabilidades, rejilla, banner del ×2).
- Apertura de sobres y revelado por rareza: src/app/features/pack-opening.
- Carta con efecto holo/inclinación: src/app/shared/components/holo-card.
- Navegación: móvil con 4 pestañas abajo (Juegos · Inventario · Social · Perfil); ordenador con barra lateral.
Las cajas son un «juego» más: deben encajar en esas pantallas, no ser una app aparte.

Juego nuevo: cajas de armas al estilo Counter-Strike 2 (misma mecánica, diseño propio, sin logos ni interfaz de
Valve). 42 cajas; cada una con ~15 skins y un bote de objetos excepcionales (cuchillos y guantes).
Rarezas y probabilidades por caja:
- Grado militar (azul) 79,92 %
- Restringido (morado) 15,98 %
- Clasificado (rosa) 3,20 %
- Encubierto (rojo) 0,64 %
- Objeto excepcional ★ cuchillo/guante (dorado) 0,26 %
Además, 10 % salen StatTrak™ (contador naranja; equivale al «holo inverso» de las cartas) y cada objeto tiene desgaste:
Recién fabricado, Casi nuevo, Algo desgastado, Bastante desgastado, Deplorable (float 0,00-1,00).
Existe un evento ×2 (segunda oportunidad si no sale nada bueno) que cambia las probabilidades mostradas.
```

---

## 1 — Pantalla de la caja

```
Diseña la PANTALLA DE UNA CAJA (antes de abrirla), en móvil (390 px) y ordenador (1440 px). Debe sentirse hermana de
la página de una expansión que ya existe:
1. Cabecera: imagen grande de la caja con halo suave, nombre, fecha de salida, cuántas has abierto y coste en polvo.
2. Botón principal «Abrir caja» y secundario «Abrir 10» (solo el botón; esa pantalla no hace falta).
3. «Contenido de la caja»: rejilla de skins de mejor a peor. Cada tarjeta: imagen del arma sobre degradado del color
   de su rareza, barra de color abajo, «Arma | Skin», y un check si ya la tienes (gris y apagada si te falta). Al final
   una tarjeta dorada «★ Objeto excepcional» con interrogación (no se enseña qué cuchillo sale).
4. Probabilidades por rareza con lo que te falta de cada una («3 de 5») y, con evento ×2, la probabilidad nueva al
   lado de la normal.
5. Selector de cajas (carrusel o pestañas) para cambiar entre las 42, con su progreso de colección.
Estados: caja sin abrir nunca, colección a medias, colección completa. Entrega HTML/CSS con los tokens del sistema.
```

---

## 2 — La ruleta (animación de apertura)

```
Ahora la ANIMACIÓN DE APERTURA, la «ruleta», lo más importante: tiene que dar emoción como abrir una caja en CS2, pero
con diseño propio.
- Al pulsar «Abrir caja», la caja se abre (tapa, luz que sale) y aparece una tira horizontal de ~60 objetos de la caja
  que pasa por debajo de un marcador central fijo (línea vertical con brillo).
- La tira arranca rápida y frena durante ~6-7 s (ease-out largo, el último segundo muy lento, con suspense: a veces se
  para al borde entre dos objetos y avanza un poquito más).
- Cada objeto: tarjeta con el arma sobre degradado de su rareza y barra de color abajo. Los raros salen poco en la tira
  (como en la probabilidad real) y a veces pasa un «★» dorado cerca del marcador para tentar.
- Tic suave cada vez que un objeto cruza el marcador (marca dónde iría el sonido).
- Al parar: el ganador crece y se separa de la tira, fondo con el color de su rareza, nombre, desgaste (+ float),
  StatTrak si lo es y «¡NUEVO!» si no lo tenías. Botones «Otra caja», «Convertir en polvo» y «Ver en el inventario».
- Revelado distinto por rareza: azul sobrio; morado y rosa con destello; rojo con onda de luz y vibración; dorado ★ a
  pantalla completa con rayos dorados, partículas y una pausa antes de enseñarlo.
- «Saltar» (toca para ir al final) y respeta «reducir movimiento» (salta directa al resultado).
Móvil (390 px, la tira a todo el ancho) y ordenador (1440 px). Prototipo HTML/CSS/JS que se reproduzca con un botón y
con un selector para forzar cada rareza y ver los 5 revelados.
```

---

## 3 — Las armas en el inventario e «Inspeccionar»

```
Por último, cómo se ven las armas en lo que ya existe:
1. INVENTARIO: las skins conviven con las cartas en la misma rejilla y el mismo resumen (cartas → «objetos»). Diseña la
   tarjeta de arma para la rejilla (formato apaisado o con la misma altura que una carta, decide lo que mejor encaje),
   con su rareza, desgaste abreviado (RF, CN, AD, BD, DP), StatTrak y copias. Y la vista «Por expansión» con las
   cajas como si fueran expansiones (progreso de cada caja).
2. INSPECCIONAR (la ficha al tocar un arma): vista grande a pantalla completa para darle vueltas. Solo tenemos la
   imagen 2D de cada skin, así que diseña una inspección 2.5D: arrastrar con el dedo/ratón la inclina e incluso la gira
   en un arco (con perspectiva, sombra en el suelo y reflejo que se mueve), pellizcar/rueda para zoom y moverse por la
   imagen, una luz que barre la superficie, fondo de estudio oscuro con el color de la rareza, y abajo los datos:
   nombre, caja, desgaste con la barra de float (marcando dónde cae), StatTrak, patrón y precio en polvo. En los
   cuchillos ★, una animación de entrada especial (sale girando, como al sacarlo en el juego).
3. Cómo se ve un arma en el resumen tras abrir 10 cajas (lista o rejilla de los 10 resultados).
Móvil y ordenador. Prototipo HTML/CSS/JS con la inspección funcionando con una imagen de ejemplo.
```
