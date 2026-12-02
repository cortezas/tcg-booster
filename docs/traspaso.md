# Traspaso: cómo seguir con TCG Booster desde otra cuenta de Claude

Léelo entero antes de tocar nada. `CLAUDE.md` es el índice (detalle en `docs/arquitectura/`) y aquí abajo está el estado.

## Primer mensaje para la sesión nueva

> Lee `CLAUDE.md`, `docs/traspaso.md` y `docs/pendientes.md`. Seguimos con el rediseño v2 (`docs/prompt-claude-code-rediseno-v2.md`): fases 1 a 3 hechas en local, toca la fase 4 (Social). Guarda en tu memoria las reglas de trabajo de `docs/traspaso.md`.

## Reglas de trabajo (lo que el usuario ha pedido)

- Responder en **español** (de España), cercano y sin rollos.
- Antes de cada commit: `npm.cmd run build` y `npm.cmd run test:ci` (Windows: `npm.cmd` / `npx.cmd`).
- Apuntar cada cambio notable en el archivo de su zona en `docs/arquitectura/` (CLAUDE.md solo para reglas generales).
- Probar en **móvil y en ordenador**, en **modo demo** (`/?demo=1`): un sobre se guarda al primer gesto de rasgar, nunca
  probar aperturas en la cuenta real.
- Navegador: el usuario prefiere **Claude in Chrome** (su Chrome) en vez del panel integrado.
- Rediseño v2: **paso a paso**, enseñando cada fase en local/demo. **Un commit local por fase**. **No se sube nada hasta
  el finde** (subida conjunta).
- Push a `main` (= despliegue en Vercel): aprobado en general, pero el rediseño se sube junto el finde.
- **Supabase producción**: pedir permiso explícito CADA vez antes de aplicar una migración (`npx.cmd supabase db push --remote`).
- Nunca subir secretos. No hacer scraping de TCDB ni publicar escaneos de cartas con copyright.
- No gestionar contraseñas de los compañeros (las pone el usuario).

## Estado (02-12-2026)

- Worktree `.claude/worktrees/rediseno-v2-fase-4-social-ddc6a4`, rama `claude/rediseno-v2-fase-4-social-ddc6a4`, SIN subir.
  Rediseño fase 12 (`docs/rediseno/IMPLEMENTACION.md`): fases 0-6 hechas (piezas, ficha, buscador, Cambios, Duelos y repaso final).
- Siguiente: diseños nuevos en Claude Design del **Mercadillo** y del **perfil del amigo** (`/social/:username`, para
  proponer cambios con filtros y sin scroll infinito). Prompt listo en `docs/prompt-claude-design-fase-13.md`.
- Subida prevista: jueves noche o viernes. Ese día, con permiso, aplicar en producción (`db push --include-all`):
  `shop_golden`, `shop_premium_qty`, `season_elite`, `golden_stars`, `social_realtime`, `market_price`. Ya aplicada sola:
  `20261202001000_social_speed.sql` (ranking rápido; la app de ahora la usa).
- Sin probar con cuenta real: Social → Cambios y Duelos (en demo no hay Social; se ven en `/piezas`).
- CLAUDE.md es solo índice: el detalle está en `docs/arquitectura/*.md`. Una sesión nueva por fase (gasta menos).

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
