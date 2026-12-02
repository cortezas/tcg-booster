# Prompt para Claude Design — rediseño v2, fase 12

Copia todo lo de debajo de la línea en Claude Design (en el mismo proyecto del rediseño v2, para que use el sistema
"Bóveda nocturna" que ya tiene). Adjunta las capturas actuales de las 4 pantallas (ficha de carta, buscador, Social →
Cambios y Social → Duelos), en móvil y en ordenador.

---

Seguimos con el rediseño v2 de **TCG Booster** (PWA para abrir sobres virtuales de juegos de cartas y coleccionarlas).
Usa el mismo sistema de diseño de las pantallas que ya hicimos ("Bóveda nocturna": UI neutra en tinta y perla, el
color reservado a las rarezas; Unbounded para títulos, Inter para texto, JetBrains Mono para números; tokens
`--bg*`, `--text*`, `--accent` perla, `--accent-2` foco, `--dust` #F7D774 para el polvo, `--elite` #F2C14E y
`--tier-*` por rareza: común, poco común, rara, holo, ultra (rosa), ilustración (naranja), especial (arcoíris),
hiper (oro)). Textos en español. Tema oscuro. Mobile-first (390 px) y ordenador (≥1024 px, con el carril lateral fijo
de 240 px que ya existe). Accesible: contraste ≥4,5:1, objetivos táctiles ≥44 px, todo con alternativa para
"reducir movimiento".

Necesito 4 pantallas, cada una en móvil y en ordenador, con sus estados (cargando con skeletons, vacío y error):

## 1. Ficha de carta en grande (la más importante: ahora es muy cutre)

Se abre al tocar cualquier carta (colección, inventario, perfil, buscador). Hoy es una hoja con la carta y una lista de
botones uno debajo de otro. Quiero que sea **la vitrina de la carta**: que dé ganas de tenerla.

Qué tiene que contener (todo existe ya en la app):
- La carta grande con su efecto holográfico por rareza (se inclina con el dedo/ratón o el giroscopio), botón para
  girarla (dorso, o la otra cara en cartas de doble cara) y "Ampliar" a pantalla completa.
- Nombre, expansión (con su logo) y número, rareza (con su color), juego.
- Versiones: Normal / Holo inverso (si la tienes) y cuántas copias de cada una.
- Fundida (cartas doradas por niveles): ★ Fundida (10 copias), ★★ Forjada (+16), ★★★ Ascendida (+26). Barra de
  progreso hacia el siguiente nivel y botón "Fundir N para ★★". Debe verse como un logro, no como un botón más.
- Precio de mercado (Cardmarket €; el del holo inverso aparte) y valor de tus copias.
- Ficha técnica cuando existe (Pokémon: PS, tipo, debilidad, ataques; Magic: tipo y texto; ilustrador). Plegable.
- Acciones: Favorita, Deseo, Top 9 (vitrina del perfil), Vender en el mercadillo (solo repetidas, precio en polvo),
  Convertir en polvo, comprar con polvo / canjear comodín (si no la tienes: estado "Te falta" con su precio).
- Atribuciones obligatorias según la fuente (Scryfall, Riot, Wikimedia: autor y licencia) — discretas pero visibles.
- Navegar a la carta anterior/siguiente de la lista (deslizar en móvil, flechas en ordenador).

Ordenador: carta grande a la izquierda y la información en una columna a la derecha (no una hoja estrecha centrada).
Móvil: la carta arriba ocupando casi todo el ancho; la información en una hoja que se puede subir.

## 2. Buscador de cartas (`/buscar`): una vuelta, sin rehacerlo

Hoy: selector de juego + campo de texto, y al buscar sale una rejilla con las cartas moviéndose (holo) y marca de
las que tienes. También "Guardar como objetivo" ("Todos los «charizard»") y la lista de objetivos guardados con su %.
Problema: **al entrar está vacío** y no engancha.
- Estado inicial llamativo: por ejemplo, búsquedas populares / tendencias de esa semana, las cartas más caras del
  juego, "tus objetivos" con su progreso en grande, o un abanico de cartas destacadas del juego elegido. Propón tú.
- Resultados: mantener las cartas animadas; filtros compactos (rareza, "las tengo / me faltan"), contador y orden.
- Objetivos guardados con más presencia (tarjeta con barra y las 3 primeras cartas que faltan).

## 3. Social → Cambios: más llamativo

Hoy es una lista de cambios (propuestos por ti / recibidos) con botones Aceptar / Rechazar / Cancelar.
Funciona así: en el perfil de un amigo tocas repetidas suyas y tuyas → "Proponer cambio". Solo repetidas; un
balance de "cambio justo" (lo que pides no puede valer más del doble de lo que das; regalar sí se puede).
- Cada cambio como una "mesa de intercambio": lo que das ↔ lo que recibes, con las cartas en abanico, su rareza
  y valor, y la barra del balance.
- Estados: esperando tu respuesta (destacado arriba, con contador), esperando al amigo, aceptado, rechazado, cancelado
  (historial plegado).
- Animación de "trato hecho" al aceptar (las cartas cruzan de lado).
- Vacío: invitar a proponer un cambio (botón "Proponer un cambio" que abre la hoja para elegir amigo).

## 4. Social → Duelos: más llamativo

Hoy es una lista de duelos (retos pendientes, en curso y terminados). Funciona así: retas a un amigo en una expansión,
cada uno abre un sobre, gana la mejor carta (puntuación = mejor carta ×100 + suma). Si el rival ya abrió, la apertura
es "cara a cara" (parejas de cartas de peor a mejor con GANAS / PIERDES / EMPATE).
- Cabecera tipo marcador: tus victorias / derrotas / racha y la medalla "Duelista".
- Retos que esperan tu respuesta muy visibles ("¡Te reta Raúl en 151!", Aceptar = abrir tu sobre / Rechazar).
- Duelos terminados como tarjetas "VS": los dos avatares, la mejor carta de cada uno, el resultado y el marcador.
- "Retar a un amigo" como acción principal (abre la hoja para elegir amigo y expansión).
- Vacío y cargando.

Entrega: las 4 pantallas en móvil y ordenador, con estados, y una nota corta de componentes nuevos (para
implementarlos en Angular con los tokens existentes, sin librerías nuevas).
