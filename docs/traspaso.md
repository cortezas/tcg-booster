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
- Push a `main` (= despliegue en Vercel): aprobado en general.
- **Supabase producción**: pedir permiso explícito CADA vez antes de aplicar una migración (`npx.cmd supabase db push --remote`).
- Nunca subir secretos. No hacer scraping de TCDB ni publicar escaneos de cartas con copyright.
- No gestionar contraseñas de los compañeros (las pone el usuario).

## Estado (05-12-2026)

- La v2 (rediseño completo) está subida desde el 04-12-2026 y todas las migraciones aplicadas. Se trabaja en `main`
  (la rama `claude/tcg-booster-pwa-9i2avw` sigue a `main`); los worktrees antiguos de `.claude/worktrees/` no tienen
  nada sin subir.
- Qué se ha hecho y qué falta: `docs/pendientes.md` → Estado.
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
- Vercel despliega solo al hacer push a `main` (no hay que tocar nada).
- Supabase CLI enlazada al proyecto `xxxpsyadtaanalfksosb` (segunda cuenta de Supabase, org "cafor").
- Claude in Chrome: la extensión hay que iniciarla con la cuenta nueva de Claude.
