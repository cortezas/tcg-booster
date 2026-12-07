# Traspaso: cómo seguir con TCG Booster desde otra cuenta de Claude

Léelo entero antes de tocar nada. `CLAUDE.md` es el índice (detalle en `docs/arquitectura/`) y aquí abajo está el estado.

## Primer mensaje para la sesión nueva

> Lee `CLAUDE.md`, `docs/traspaso.md` y `docs/pendientes.md` (empieza por «Estado»). Guarda en tu memoria las reglas de trabajo de `docs/traspaso.md`.

## Reglas de trabajo (lo que el usuario ha pedido)

- Responder en **español** (de España), cercano y sin rollos.
- Antes de cada commit: `npm.cmd run build` y `npm.cmd run test:ci` (Windows: `npm.cmd` / `npx.cmd`).
- Apuntar cada cambio notable en el archivo de su zona en `docs/arquitectura/` (CLAUDE.md solo para reglas generales).
- Probar en **móvil y en ordenador**, en **modo demo** (`/?demo=1`): un sobre se guarda al primer gesto de rasgar, nunca
  probar aperturas en la cuenta real.
- Navegador: el usuario prefiere **Claude in Chrome** (su Chrome) en vez del panel integrado.
- El usuario suele trabajar desde el **móvil (Remote Control)**: mandarle capturas de lo que se cambia (SendUserFile) y
  la PWA de pruebas instalada en el iPhone es la de la rama `admin`.
- **Ramas**: se trabaja en local en `claude/tcg-booster-pwa-9i2avw` y se sube con `git push origin HEAD:admin` (versión
  de pruebas: tcg-booster-git-admin-cortezas-projects.vercel.app; subir ahí está aprobado). **A `main` (producción) NO
  se sube nada sin que el usuario lo diga**: CS2, Contratos, Vinilos y Videojuegos esperan a la actualización gorda
  prevista para el **viernes 11-12-2026**. Los hotfix que el usuario pida sí van a `main`.
- **Supabase producción**: pedir permiso explícito CADA vez antes de aplicar nada: migraciones
  (`npx.cmd supabase db push --remote`) y también `supabase/card-values.sql`
  (`npx.cmd supabase db query --remote --yes --file supabase/card-values.sql`).
- Nunca subir secretos. No hacer scraping de TCDB ni publicar escaneos de cartas con copyright.
- No gestionar contraseñas de los compañeros (las pone el usuario). Cuentas nuevas de servicios (Discogs…): las crea él.
- APIs externas: sin datos del usuario ni del proyecto en las peticiones (User-Agent genérico); respetar los límites
  (Wikimedia corta con 429: esperar y reintentar, nunca disfrazarse de navegador).
- No subir a git: `.claude/`, `.tmp-claude/`, `Claude outputs/`, `now()`, `nul`, `scripts/_chk.ts`.
- Después de añadir archivos en `public/` o `src/assets/` hay que reiniciar `ng serve` (no los ve).

## Estado (07-12-2026)

- `main` = producción (v2 + hotfix sueltos). `admin` va **47 commits por delante**: CS2 (cajas de armas, inspección),
  Contratos, Vinilos (34 artistas, canción al revelar), Videojuegos (19 expansiones, cajas 3D de consola), expansiones
  nuevas (OP-18, Maestros, Glorious Victors, Forbidden Door, SWU Icons) y arreglos de móvil. Todo eso sale el 11-12 si
  el usuario lo aprueba; las migraciones y valores que necesitan ya están aplicados en producción.
- Lo último hecho (06/07-12): **Videojuegos** (solo admin, `adminOnly` en `games.ts`): 6 expansiones de Steam
  (`scripts/ingest-videojuegos.ts`) y 13 de consolas (`scripts/ingest-videojuegos-consolas.ts`, Wikidata + Wikipedia),
  nombres de expansión en inglés, 6 ediciones por juego (rarezas), `app-game-card` con caja 3D de su consola y logo
  oficial (`core/data/platforms.ts`, `public/platforms/`). Valores de polvo aplicados. Detalle:
  `docs/arquitectura/juegos.md` → Videojuegos.
- Qué se ha hecho y qué falta en general: `docs/pendientes.md` → Estado.
- Sin probar con cuenta real lo del 05-12: Social (ranking, perfil del amigo, Mercadillo) y reclamar un premio del pase con
  el `season_claim` nuevo.

## Diseño (Claude Design)

El lienzo original ("TCG Booster — Rediseño y sistema de diseño") es de la cuenta antigua. Copia completa en
`docs/diseno-canvas/project/` (un `.dc.html` por pantalla + `canvas.json` con títulos y orden) y los prototipos usados en
`docs/diseno-v2/`. Se pueden abrir en el navegador como referencia (algunos necesitan el runtime de Claude Design para
verse interactivos; el HTML y los estilos se leen igual). Para editarlo en Claude Design con la cuenta nueva, hay que
crear un lienzo nuevo y pegarle estos archivos, o compartir el antiguo desde la cuenta antigua.

## Lo que ya está configurado en este ordenador (no depende de la cuenta de Claude)

- `git` y `gh` con acceso a github.com/cortezas/tcg-booster.
- Vercel despliega solo: `main` → producción, `admin` → versión de pruebas (no hay que tocar nada).
- Supabase CLI enlazada al proyecto `xxxpsyadtaanalfksosb` (segunda cuenta de Supabase, org "cafor").
- Claude in Chrome: la extensión hay que iniciarla con la cuenta nueva de Claude.
