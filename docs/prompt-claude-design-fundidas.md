# Prompt para Claude Design: cartas fundidas (versión mejorada con estrellas)

> Pásale este texto junto con el proyecto (`tcg-booster`). Todo lo que nombra existe en el repo.

---

Eres diseñador/a de producto y de efectos visuales para un juego de coleccionar cartas. Te paso el proyecto **TCG Booster**,
una PWA (Angular 20, signals, componentes standalone, SCSS, tema oscuro "Bóveda nocturna"). En ella se abren sobres
virtuales de muchos TCG (Pokémon, One Piece, Magic, Riftbound/LoL…) y se coleccionan las cartas. Lee primero
`CLAUDE.md`, que tiene las convenciones, los tokens de diseño y la arquitectura.

## Qué hay ahora

- **Fundir copias**: con 10 copias de una carta buena (ultra o mejor) se funden en su versión "dorada". Se gastan 9 y la
  carta queda marcada para siempre. Datos: tabla `golden_cards` y función `fuse_golden` (migración
  `supabase/migrations/20261201010000_shop_golden.sql`); en local, `meta.golden` en Dexie. `GOLDEN_COPIES = 10` está en
  `core/collection/collection.repository.ts`.
- **Cómo se ve**: `shared/components/holo-card/holo-card.component.{ts,html,scss}` tiene la entrada `golden` y
  `goldStyle` (`gold | noir | chrome | smoke`). Las capas son `.holo__gold-tint`, `.holo__gold-frame` (con esquinas `.gc`),
  `.holo__gold-seal` (una estrella), `.holo__smoke` y `.holo__sparkles`. Mira el bloque "Versión dorada" y
  "Diseños alternativos" al final del SCSS.
- **Dónde sale**:
  - En la colección: `.cell.golden` + `.cell__gold` en `features/collection/collection.page.{html,scss}`.
  - En la ficha de carta: `features/collection/components/card-detail.component.ts`, con la barra "Dorada N/10", el
    botón "Fundir" y el destello `.fuse-flash`.
- **Página de pruebas** `/doradas` (`features/golden-preview/golden-preview.page.ts`): enseña una carta en cada diseño,
  uno al lado del otro. Ábrela con `?demo=1`.
- **Rarezas**: cada una ya tiene su marco animado (ultra plata, ilustración nácar, especial arcoíris, hiper oro) en el
  mismo componente. La versión fundida tiene que quedar por encima de todo eso y verse claramente distinta.

## Qué quiero

1. **Que se vea profesional**, al nivel de un juego de cartas digital de verdad (piensa en las variantes "foil",
   "gilded", "prismatic" o "ascended" de juegos como Marvel Snap, Hearthstone o TCG Pocket, pero con un estilo propio
   y sin copiar sus assets).
   Ahora mismo las 4 propuestas (oro, blanco y negro, cromada, humo) funcionan pero se ven caseras. Mejora:
   - el marco;
   - el tratamiento de la ilustración;
   - el sello o emblema;
   - las partículas;
   - la animación en reposo;
   - el momento de fundir: una animación de "ascensión" más épica que el destello actual.
2. **Un sistema escalable de estrellas (niveles)**. En vez de una sola dorada, que una carta pueda subir de nivel:
   - ★, ★★, ★★★… (propón cuántos: 3 o 5).
   - Cada nivel cuesta más copias (propón la escala, por ejemplo 10 / 25 / 50, o fundir sobre la fundida).
   - Cada nivel se tiene que distinguir a simple vista, también en miniatura en la rejilla de la colección (≈110 px de
     ancho), no solo en grande.
   - El diseño tiene que crecer con el nivel. Por ejemplo: ★ marco metálico; ★★ además ilustración tratada y emblema;
     ★★★ además partículas o fondo vivo. Que no sean 5 diseños sueltos, sino un mismo lenguaje que va a más.
   - Opcional: que el "acabado" (oro, cromo, obsidiana/negro, humo…) sea un eje aparte del nivel, para poder combinarlos
     (acabado × estrellas), o propón algo mejor.
3. **Datos**: propón el cambio para guardar el nivel. Por ejemplo, `golden_cards.stars smallint` y `fuse_golden` que
   sube de nivel, con la misma regla de gastar copias normales primero y dejar siempre la carta en la colección.
   Indica qué cambia en la migración, en el repositorio local y en el de Supabase, y en `CollectionService`. La
   migración nueva va en un archivo aparte; no edites las ya aplicadas.

## Requisitos técnicos (importantes)

- **Solo CSS/SVG propios**, sin imágenes con copyright. Pueden ser texturas o SVG creados por ti dentro del repo.
- **Móvil primero**: tiene que ir fluido en un iPhone. Evita muchas capas con `filter: blur` animado; mejor
  `transform`/`opacity`. Pon una alternativa con `prefers-reduced-motion`.
- **Safari**: no pongas `filter` en elementos con `transform-style: preserve-3d`, porque rompe el giro de la carta (está
  en `CLAUDE.md`, en "Apertura de sobre").
- La versión fundida **sustituye** al marco de rareza (`hasFrame` ya lo hace), pero la rareza tiene que seguir
  notándose (por ejemplo, el color del emblema).
- **Accesibilidad**: los adornos con `aria-hidden`, y la etiqueta de la carta tiene que decir el nivel
  ("versión fundida, 2 estrellas").
- Mantén la API del componente simple, algo como `[golden]="stars"` y `[goldStyle]`, y que `/doradas` enseñe todos los
  niveles y acabados en una cuadrícula para compararlos.
- Textos de la interfaz en español.
- **Antes de dar nada por terminado**: `npm run build` y `npm run test:ci` tienen que pasar, y tienes que comprobarlo en
  móvil (375 px) y en ordenador.

## Entregables

1. Una explicación corta del sistema visual: qué cambia en cada nivel y en cada acabado, y por qué.
2. El código en `holo-card`, la celda de la colección, la ficha (barra de progreso al siguiente nivel, botón y animación
   de fundir) y la página `/doradas`.
3. La migración y los cambios de datos para las estrellas.
4. La actualización de `CLAUDE.md` (sección "Cartas doradas").
