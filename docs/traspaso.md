# Traspaso: cómo seguir con TCG Booster desde otra cuenta de Claude

Léelo entero antes de tocar nada. `CLAUDE.md` tiene la arquitectura y `docs/pendientes.md` el estado del rediseño.

## Primer mensaje para la sesión nueva

> Lee `CLAUDE.md`, `docs/traspaso.md` y `docs/pendientes.md`. Seguimos con el rediseño v2 (`docs/prompt-claude-code-rediseno-v2.md`): fases 1 a 3 hechas en local, toca la fase 4 (Social). Guarda en tu memoria las reglas de trabajo de `docs/traspaso.md`.

## Reglas de trabajo (lo que el usuario ha pedido)

- Responder en **español** (de España), cercano y sin rollos.
- Antes de cada commit: `npm.cmd run build` y `npm.cmd run test:ci` (Windows: `npm.cmd` / `npx.cmd`).
- Actualizar `CLAUDE.md` con cada cambio que lo merezca.
- Probar en **móvil y en ordenador**, en **modo demo** (`/?demo=1`): un sobre se guarda al primer gesto de rasgar, nunca
  probar aperturas en la cuenta real.
- Navegador: el usuario prefiere **Claude in Chrome** (su Chrome) en vez del panel integrado.
- Rediseño v2: **paso a paso**, enseñando cada fase en local/demo. **Un commit local por fase**. **No se sube nada hasta
  el finde** (subida conjunta).
- Push a `main` (= despliegue en Vercel): aprobado en general, pero el rediseño se sube junto el finde.
- **Supabase producción**: pedir permiso explícito CADA vez antes de aplicar una migración (`npx.cmd supabase db push --remote`).
- Nunca subir secretos. No hacer scraping de TCDB ni publicar escaneos de cartas con copyright.
- No gestionar contraseñas de los compañeros (las pone el usuario).

## Estado (01-12-2026)

- Rama local `claude/tcg-booster-pwa-9i2avw`, ~10 commits por delante de `origin/main` SIN subir (fases 1-3 + estilos).
- Hecho en producción: hotfix de 1.000 sobres/día y bajada de rates top (migración `20261201000000_daily_pack_limit.sql`).
- Pendiente para la subida del finde (ver `docs/pendientes.md`):
  1. Quitar el límite de 1.000/día (migración nueva que borre el trigger + quitar `limits.ts` y su UI).
  2. Aplicar `20261201010000_shop_golden.sql` (con permiso del usuario).
  3. `git push origin HEAD:main`.
- Fases del rediseño que faltan: 4 Social · 5 Expansión · 6 Apertura · 7 Efectos por rareza · 8 Aperturas (la caja de 36
  se queda como está ahora, solo hereda estilos) · 9 Tienda (precios NUESTROS: Jumbo 2.500 … Leyenda 60.000) · 10 Pase ·
  11 Perfil. Las fundidas con estrellas van en una migración nueva.
- Sin probar: "Ofrecer en un cambio" desde el inventario (necesita cuenta real).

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
