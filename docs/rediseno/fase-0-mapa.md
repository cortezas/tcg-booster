# Fase 0 — Mapa del diseño contra el código (02-12-2026)

Diseño: `docs/rediseno/IMPLEMENTACION.md` + `referencia/`. Aquí: qué ya existe, qué hay que crear y qué datos faltan.

## Piezas compartidas

| Pieza del diseño | Ya existe | Qué falta |
| --- | --- | --- |
| Carta con marco por rareza, holo, holo inverso | `shared/components/holo-card` (marcos animados ultra/ilus/esp/hiper, `reverse`, `touchTilt`, `highRes`) | Variante `falta` (gris + chip «Te falta» con texto), marca `la tengo`, contador `×N` |
| Fundida ★/★★/★★★ | holo-card `[golden]="stars"` (tinte, marco, filigrana, sello) | Nada en la carta; las animaciones de fundir son nuevas |
| Dorso / otra cara | `card-back` + `Card.imageBack` | — |
| Abanico de cartas | `card-fan` (3 cartas, para la portada) | Ampliar a 1/2/3/5 cartas y tamaños por ancho |
| Inclinación + giroscopio | `TiltService` (permiso iOS) + `touchTilt` de holo-card | Directiva de escenario (puntero ±9°/±12°, `sway` en reposo, holo/brillo que siguen al punto) |
| Hoja móvil / diálogo | Hojas sueltas en inventario, tienda y social (cada una la suya) | Hoja de **dos alturas** con asa (ficha); foco atrapado común |
| Chips, botones, desplegable, skeleton, badges | Globales (`.chip`, `.btn`, `<app-dropdown>`, `.skeleton`, `.sk-text`, `.badge`) | Segmento con contador (hay copias por página: sacarlo a una clase global) |
| Toast | Solo el aviso de nivel (`.lvl-toast`) | `ToastService` + un contenedor en `app.ts` (2,2 s) |
| Medalla, anillo de progreso, KPI, pastilla de rareza | Hexágonos de logros y anillo del pase en Perfil; `.rarity` con punto en la ficha | Sacar `medal`, `progress-ring`, `rarity-pill` y `kpi` a componentes/clases compartidas |
| Balance del cambio | `core/social/trade-balance.ts` (regla 2×, valor = `CRAFT_COST`) + barra en el perfil del amigo | Componente visual `trade-balance` (pista 0–3×, tope en 2×) |

## Ficha de carta (`features/collection/components/card-detail.component.ts`, 970 líneas)

Se usa en colección, inventario y resumen de apertura (y su spec). Ya tiene: girar, ampliar, favorita, Top 9, vender
(precio sugerido `CRAFT_COST/2`), fundir por niveles 10/16/26, normal/holo inverso, precios (Cardmarket Pokémon y
Magic, TCGplayer resto), ficha técnica y atribuciones por juego. La compra con polvo, los comodines y los deseos están en
`craft-sheet.component.ts` (solo desde un hueco de la colección).

Falta:
- Rehacer la plantilla entera: diálogo 600 | 1fr en ordenador y hoja de dos alturas en el móvil.
- **Anterior/siguiente**: hoy la ficha no conoce la lista. Hay que pasarle la lista de origen desde colección,
  inventario y buscador (input `list` + índice), con ← → y deslizar.
- Unir la variante «te falta» (comprar con polvo / comodín / deseo) dentro de la ficha, en lugar de `craft-sheet`
  aparte. El buscador abriría la ficha en vez de llevar a la colección.
- «Convertir» las repetidas de UNA carta: hoy solo existe convertir por expansión (`dust_duplicates`). Hay que ver si
  esa función admite una sola carta o hace falta pasarle un filtro.
- **«La tienen nora y teo» → proponer cambio**: no hay consulta. Mínimo: `collections` con `card_id = X` y
  `count > 1` de tus amigos (RLS ya deja leerlas), sin migración. Solo con cuenta.

## Buscador (`features/search/search.page.ts`, 268 líneas)

Ya tiene: selector de juego, campo, búsqueda en todas las expansiones (6 a la vez, con contador N/M), objetivos en
localStorage y «Guardar como objetivo».

Falta:
- Resultados en streaming (hoy espera a terminar), skeletons del resto y error que conserva lo encontrado con
  Reintentar.
- Segmento Todas / Las tengo / Me faltan, rareza y orden (precio / rareza / expansión). El precio exige cargar los
  archivos `prices/` de las expansiones con resultados.
- Tarjetas de objetivo con las 3 primeras que faltan: hay que guardar sus ids en el objetivo, o recalcularlas al entrar.
- «¿Querías decir…?» y coincidencias en otros juegos: buscar en otros juegos = descargar sus expansiones. Propongo
  hacerlo solo en los juegos ya cargados.

## Cambios (`features/social/trades-inbox.component.ts` + pestaña Cambios)

Ya tiene: lista de cambios, aceptar, rechazar y cancelar, contador «te toca», balance 2× en el editor (perfil del
amigo) y hoja «Proponer un cambio» para elegir amigo.

Falta: `trade-table`, animación «¡Trato hecho!», historial plegado, vacío y toast.

## Duelos (pestaña Duelos de `social.page`)

Ya tiene: lista de retos y estados, abrir mi sobre, rechazar, `duel-reveal` (cara a cara con parejas de peor a mejor)
y la hoja para retar.

Falta: marcador, tarjetas VS, sección «en curso», diálogo de reto con amigo + expansión en una sola pantalla (hoy va al
perfil del amigo) y toast.

## Datos que el diseño pide y no existen

| Dato del diseño | Situación | Propuesta |
| --- | --- | --- |
| «Lo más buscado esta semana entre tus amigos» | Las búsquedas no se guardan en ningún sitio | **(b) ocultar.** Alternativa sin servidor: «Tus búsquedas recientes» en el dispositivo |
| «Las 5 más caras del juego» (abanico y lista) | Hay precios por expansión, pero ningún índice global | Que `prices-*.ts` genere `prices/top.json` por juego (top 20). Sin precios (One Piece, fútbol, NBA, LoL…): sin abanico, se oculta |
| Valor por carta en Cambios (en €) | El cambio se mide en polvo (`CRAFT_COST`), no en € | Enseñar el valor en polvo, que es lo que usa la regla del 2× |
| «La tienen nora y teo» | Sin consulta | Consulta de cliente a `collections` (ver ficha) |
| Desglose de puntuación del duelo | `submit_duel` = mejor `pull_score`×100 + suma; las cartas de los dos sobres se pueden leer | Calcularlo en el cliente con la misma fórmula (ya lo hace `duel-pairs.ts` en parte) |
| Duelista «Plata 23/30 para Oro» | La medalla tiene 8 niveles (1, 5, 20, 50, 100…), no 30 | Usar los niveles reales: «23/50 para Platino», etc. |
| Victorias, derrotas y racha | `duels()` trae los 60 últimos | Contar sobre esos 60, o una función SQL `duel_record()` (migración) para el total exacto |
| «Caduca en 23 h» | Los duelos no caducan (sin columna) | **(b) ocultar** |
| «+60 XP» por duelo | El pase da 100 XP por victoria (`XP.duelWin`) | Usar el valor real |
| «temporada 4» | La temporada es «Bóveda Estelar» (`SEASON`) | Usar `SEASON.name` |

## Nombres

Los prototipos llevaban nombres de usuario reales (de las capturas). Se han cambiado por inventados (nora, iker, teo,
lucia) antes de guardarlos en el repo, que es público.

## Decisiones (02-12-2026)

El usuario prefiere el aspecto del diseño aunque la pieza ya exista (p. ej. la fundida): se rehace como en el lienzo.
