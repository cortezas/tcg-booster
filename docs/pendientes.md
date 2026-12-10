# Peticiones y pendientes

Lista de lo que ha pedido la gente (y el usuario) con su estado. Actualizar al terminar cada cosa.

## Estado (05-12-2026)

- **v2 subida el 04-12-2026** (rediseño, tienda, doradas, pase T2, WWE, Cómics y Anime públicos). Todas las migraciones
  hasta `20261205000000_economy_hardening.sql` están aplicadas en producción y `supabase/card-values.sql` también
  (regenerado y aplicado el 05-12). Límite: 5.000 sobres al día.
- **05-12-2026** (subido): Anime y Cómics sin lluvia de especiales/híper/sobres dios (hit forzado sin sobre dios, pity y
  caja solo donde los hits salen solos), híper de vuelta a ×0,5, repaso de las 1.203 expansiones (fuera Magic
  Timeshifted y FAB Antiquity Pack, LoL línea 40), endurecimiento del servidor (premios del pase, retos, duelos,
  importación), Mercadillo con la carta real del catálogo, inventario fluido con muchas doradas (cartas quietas en las
  rejillas), llamadas de Social y colección sin ida y vuelta al login, expansiones sin comunes que sacaban híper en los
  huecos de comunes (polvo infinito con la tienda) y reflejo holo/inverso sin el recuadro.
- **06-12-2026** (subido y aplicado ese día con OK del usuario): arreglo de la base de datos saturada con varios en
  Social (ver `docs/arquitectura/social.md` → Base de datos saturada). `20261207000000_social_snapshots.sql` aplicada y
  `main` = `be16d96` (solo ese commit; lo de CS2 y contratos sigue en local). Actualización gorda prevista para el
  viernes 11-12-2026.
- **06-12-2026**: el dorso del pase se guarda en la cuenta (`20261209000000_profile_card_back.sql`, aplicada y en `main`).
- **06-12-2026**: expansiones nuevas OP-18 (One Piece), Magnificent Maestros y Glorious Victors (Yu-Gi-Oh!) y Forbidden
  Door (Weiss Schwarz). `supabase/card-values.sql` aplicado en producción
  el 06-12-2026 (45 filas nuevas). Falta subirlas a `main` (pide OK; ya se ven en `admin`). Firmas de Riftbound RAD: 3 de 15 imágenes ya cargan.
  Star Wars: Unlimited Icons 2027 Edition añadida después (sus 15 filas de `card-values.sql` aplicadas el 06-12-2026). Próximas a
  vigilar: viernes 11-12 Digimon Ignition of X, Dragon Ball FW Reach the God, Union Arena My Hero Academia; 18-12
  Weiss Persona 30th, Godzilla BS5; 2027: OP-19, EB06, ME07, Lorcana Into the Inkdark…
- **06-12-2026**: prototipo de **Videojuegos** (solo admin, en `admin`): 6 expansiones temáticas de Steam y 13 de consolas
  (Wikidata/Wikipedia) de 40 juegos, 6 ediciones y caja 3D de su consola con logo oficial; ver `docs/arquitectura/juegos.md` → Videojuegos. Valores de polvo aplicados en producción (07-12-2026).
  Los 28 logos de consola ya están en `public/platforms` (los 13 últimos bajados el 07-12-2026). Ideas pendientes:
  carátulas de más resolución (las de Wikipedia van a ~250 px), Vita solo tiene 5 juegos. No va a `main` hasta que lo diga el usuario.
  **07-12-2026**: menos carátulas repetidas (60 juegos y 84 cartas por expansión, ediciones por fama:
  `scripts/videojuegos-editions.ts`) y al girar la ficha se ve la caja por detrás (vinilos: la contraportada).
  `supabase/card-values.sql` regenerado y aplicado en producción con OK del usuario (solo cambian filas de videojuegos).
  Después: 100 juegos por expansión (124 cartas; PS4/5 y Xbox One/Series se quedan en 65-77) y vinilos por género
  (10 géneros, 841 discos, 1.081 vinilos; antes uno por artista). `card-values.sql` regenerado: **falta aplicarlo en
  producción** (pedir permiso). Los vinilos antiguos que tenga alguien (solo admin) se quedan sin ficha.
  Rama local `claude/admin-local` (admin + main).
- **06-12-2026**: prototipo de **Vinilos** (solo admin, en `admin`): 34 artistas, canción al revelar, disco en todas las
  pantallas; ver `docs/arquitectura/juegos.md` → Vinilos. Ideas pendientes: ediciones reales con Discogs, sobre con
  diseño propio (ahora la foto del artista). No va a `main` hasta que lo diga el usuario.
- Siguiente gordo (aparcado por el usuario el 05-12): abrir los sobres en el servidor (ver `docs/arquitectura/economia.md`
  → Auditoría de trampas → Pendiente).

## Lo siguiente (el usuario, 07-12-2026)

Todo lo de `admin` se acumula para **presentarlo el jueves 10-12-2026** (el usuario, 08-12); no va a `main` antes.

1. [ ] **Evento de Navidad** (decidido el 07-12; **aparcado por el usuario el 08-12**: «ya vamos tarde»; las horas de hits navideñas ya están hechas). Fases:
   - [x] Horas de hits navideñas (`HOLIDAY_HITS` en `core/economy/events.ts`, mandan sobre las del fin de semana):
         Nochebuena 20-24, Navidad 12-14, Nochevieja 22-24, Año Nuevo 0-2, Reyes 10-13. Solo cliente.
   - [ ] Temporada 3 invernal desde el 18-12 (la 2 acaba el 17-12): dorsos, títulos y carta del nivel 100 navideños,
         premios en `season.ts` y regenerar `season_rewards` (migración, con permiso).
   - [ ] Calendario de adviento (8-12 → 6-01, un regalo al día; los días pasados se pueden recoger mientras dure):
         polvo, sobres con hit, comodines, dorsos y título navideños, premio grande el 24, 25, 31 y 6. Tabla
         `advent_claims` + función `advent_claim` que valida fecha y premio en el servidor (migración, con permiso).
   - [ ] Sobre navideño gratis al día: cartas de todos los juegos con un hit asegurado.
   - [ ] Cartas navideñas reales: Magic «Happy Holidays» de Wizards (Scryfall), Pokémon de invierno del catálogo
         (Delibird, Stantler, Snover…), Lorcana «Winterspell»; expansión limitada hasta Reyes. El usuario (07-12):
         pueden ser de cualquier juego de cartas, aunque no esté en la app.
   - [ ] Ambiente: nieve en la portada, aviso del evento.
2. [ ] **Tasar cartas** (estilo PSA, diseño propio): fases 1 (funda 3D) y 2 (tasar, Mis tasaciones, revelado) hechas;
   detalle en `docs/arquitectura/economia.md`. Migración `20261210000000_grading.sql` aplicada en
   producción el 07-12-2026. Fase 3 hecha (migración `20261211000000_grading_social.sql` aplicada y `notify`
   desplegada el 07-12). La base está lista, pero **la app de la tasación solo está en `admin`** (falta subirla a
   `main` con OK). Filtros «Tasadas» del muro y del mercadillo siempre visibles (08-12). Medallas de tasación hechas (08-12).
3. [~] **Misiones** (fase 4, 08-12-2026, en `admin`): pantalla `/misiones` con cientos de misiones generadas del
   catálogo; detalle en `docs/arquitectura/economia.md`. Migración `20261213000000_missions.sql` aplicada en producción
   el 08-12-2026. Ampliadas el 08-12 (paginador, ficha sin salir, techos altos según las colecciones reales, arcoíris,
   x4, eras, copias…), «Reclamar todas», trofeos Misionero/Cazarrecompensas/Gran premio y sin tope diario
   (`20261214000000_missions_no_daily_cap.sql`, aplicada). Premios que no son polvo (sobres, títulos y dorsos) y más plantillas el 08-12 (`20261215000000_mission_rewards.sql`,
   aplicada). Solo en `admin`. Falta: subir a `main` (con OK), y más plantillas que piden datos nuevos (151 primeros con
   nº de Pokédex, discografías, equipos/bandas, tipo/color, evento de Navidad, sociales).
   - [x] Horas x2 de hits del admin (08-12-2026, en producción: `main` y migración `hit_boosts` aplicada).
4. [ ] «Tu año en TCG Booster» (resumen estilo Wrapped), si da tiempo.
   - [x] Premio por completar una expansión (08-12-2026, en `admin`): sus cartas a mitad de precio. Aplicados en
     producción `20261216000000_complete_discount.sql` y `supabase/card-values.sql` (comprobado el 08-12).
   - [x] Vinilos (08-12-2026): 7 géneros nuevos (1.435 discos, 1.843 vinilos), 27 canciones recuperadas (quedan 45
     discos sin canción en iTunes) y «Escúchalo en» Spotify/YouTube/Apple Music. Sus valores van en el mismo
     `card-values.sql`. **Aplicados** en producción la migración y `card-values.sql` el 08-12-2026 (con OK).
   - [x] Lego («Bloques»): prueba técnica en `/bloques` (sin enlace): three.js + LDraw, 3 sets que se montan paso a
     paso, y modo «Montarlo yo» (pieza en 3D en la mano, girarla hasta su sentido, cronómetro, récord, se guarda a
     medias) (08-12-2026). Prompt para Claude Design en `docs/rediseno/prompts-claude-design-bloques.md`.
   - [x] Diseño de Claude Design (`docs/rediseno/bloques-handoff.md`) aplicado a Montarlo yo y Ver montaje (08-12-2026).
   - [x] LEGO como colección (08-12-2026, solo admin): bolsas en el «Sobre de LEGO», ficha con «Tus bolsas x/y»,
     `/montar/<set>` bloqueado hasta tener todas, misiones por set y **Vitrina** en el menú lateral. Las bolsas se ven
     como bolsas (rejilla, sobre, revelado). Ver `docs/arquitectura/juegos.md` → LEGO.
   - [x] `supabase/card-values.sql` con los valores de LEGO **aplicado** en producción el 08-12-2026 (con OK).
   - [x] 16 sets en 3 expansiones (Star Wars, Ciudad, Espacio clásico), AT-ST UCS de 1.065 piezas, rareza «Mítica» y
     placa de LEGO en Juegos (08-12-2026).
   - [x] `card-values.sql` con las 3 expansiones de LEGO **aplicado** en producción el 08-12-2026 (con OK).
   - [x] Sobres con placa de tacos por tema, sets listos para montar (expansión, Juegos y al acabar un sobre), sin «Ver
     montaje» y con siluetas hasta montarlo (08-12-2026).
   - [x] 166 sets más del LDraw OMR (08-12-2026): 11 expansiones y 182 sets (Star Wars en clásico, nuevas eras y
     coleccionista, Arquitectura, Skylines, Castillo, Piratas, Harry Potter, El Señor de los Anillos), modelos en
     `.mpd.gz` y fotos estáticas. No hay Piratas del Caribe ni One Piece en el OMR; Dragon Wagon (6056) se quedó fuera
     (le falta una pieza en la biblioteca).
   - [x] `card-values.sql` con las 11 expansiones de LEGO **aplicado** en producción el 08-12-2026 (con OK).
   - [ ] Quedan en el OMR: Town 260, Technic 184, Creator 148, Space 128, Racers 84, City 71, Train 68, BrickHeadz 76…
     (mismo proceso; ver `docs/arquitectura/juegos.md` → LEGO).
   - [ ] Del diseño falta: revelado propio de bolsas (rasgar cada bolsa y que caigan las piezas), inventario de
     bolsas, minifiguras y «Compartir en el muro».
   - [x] Trofeos y misiones de montaje, y montajes guardados en la cuenta (08-12-2026).
   - [x] `20261217000000_lego_builds.sql` **aplicada** en producción el 08-12-2026 (con OK) con `db query --file`
     (como las 20261210…16, que también se aplicaron así y por eso `migration list` las da como pendientes aunque
     están en producción: comprobado el 08-12). Es idempotente; un `db push` futuro la repite sin problema. Va en la presentación del jueves.
   - [ ] Hacer públicos (quitar `adminOnly`) LEGO, vinilos, videojuegos y CS2 si van a salir el jueves.

## Polvo en los cambios (10-12-2026, rama `claude/trade-dust`, DESPUÉS de la presentación)

- [x] `20261222000000_trade_dust.sql` aplicada en producción el 10-12 a las 20:40 (con `db query -f`, como las de la v3: el historial de migraciones no las tiene apuntadas, NO usar `db push`).
- [x] Subido a `admin` y `main` el 10-12 junto a la v3.
- [ ] Probar un cambio con polvo de verdad entre dos cuentas.
- Después, si se quiere: tope de precio 2× el sugerido y caducidad de 3 días en el Mercadillo, aviso de «una carta que
  te falta está a la venta» y misiones de mercadillo (ver `docs/arquitectura/social.md` → Polvo en los cambios).

## Subida de la versión 3 a `main` (jueves 10-12-2026)

Preparada el 09-12-2026 por la noche:
- `main` ya está fusionada en `admin` (los 3 hotfix de `main` ya estaban; sin cambios), así que la subida es un
  avance directo, sin conflictos: comprobar con `git merge-base --is-ancestor origin/main origin/admin` (sale 0).
- Abierto a todos en `admin`: CS2, Vinilos, Videojuegos, LEGO y Cine (`adminOnly` quitado en `games.ts`), la Vitrina
  (menú y ruta) y `/montar/:set`. Siguen solo para el admin: Fútbol, NBA, NBA Topps y los prototipos `/piezas`,
  `/armas`, `/efectos` y `/tasacion` (vista previa de la funda; la tasación de verdad ya era para todos).
- Migraciones: todas aplicadas en producción (comprobado el 09-12: tablas y funciones hasta `gamble_cheaper`).
- Presentación: https://claude.ai/artifact/UNTgmSdFCwAp44pWEP9Q8D (33 diapositivas, cerrada).

Pasos el jueves (con el OK del usuario):
1. [ ] Bloqueo corto (~1 h): el usuario dirá por la tarde la hora de la presentación (p. ej. «empieza a las 8» →
   bloquear desde las 7). `LAUNCH_FROM` = ahora, `LAUNCH_AT` = hora de la presentación, en
   `shared/components/launch-gate/launch-gate.component.ts` (como en la v2), commit en `admin`. Nada sube a `main`
   antes de eso.
2. [ ] `git fetch && git merge-base --is-ancestor origin/main origin/admin && git push origin origin/admin:main`.
3. [ ] Esperar el despliegue de Vercel y probar en producción: portada con los 5 juegos, Gambling (tirada gratis),
   Vitrina, un sobre de cine en una cuenta de pruebas.

## QA del 09-12-2026 (antes del jueves)

- [x] **Aplicada** en producción el 09-12-2026 (con OK, `db query --file`): `20261220000000_gamble.sql` (ruleta
  «Gambling»: tabla `gamble_spins`, `gamble_spin`, `gamble_summary`, `gamble_feed`). La ruleta está en `admin`;
  a `main` cuando lo diga el usuario. Probabilidades pendientes de que el usuario las confirme.
- [x] **Aplicada** en producción el 09-12-2026 (con OK): `20261221000000_gamble_cheaper.sql` (ruleta más barata,
  1.500/6.000, y sin niveles del pase: pasan a +50/+200 sobres de hoy).

- [x] **Aplicada** en producción el 09-12-2026 (con OK): `20261219000000_lego_no_trade.sql` (LEGO fuera de cambios y mercadillo en el servidor; en la app ya está).

- [x] Arreglado en cliente: tira de sets de LEGO montada sobre las pestañas en el móvil, «Cine · Cine»/«LEGO · LEGO»
  en la cabecera, texto suelto de la caja de CS2 en el ordenador, guard en `/vitrina`, `/montar/:set`, `/armas`,
  `/tasacion`, `/piezas` y `/efectos` (`testGuard`: admin o demo de pruebas), montajes de LEGO que pasaban a otra
  cuenta del mismo dispositivo, aviso de contrato rechazado («Revisa la conexión» para todo) y fuga de listener en Contratos.
- [x] **Aplicada** en producción el 09-12-2026 (con OK, `db query --file`): `20261218000000_economy_qa.sql`. `mission_claim` decide los sobres de premio por el id
  (`mission_bonus`, copia de `missionBonus`) en vez de fiarse del cliente (se podían pedir 3 sobres dorados por
  llamada con ids inventados) y `grade_card` rechaza LEGO y cine.
- [ ] Sabido y aparcado: las cartas las guarda el cliente desde el principio (`add_cards`), así que `trade_up`,
  `craft_card` y `grade_card` se fían de la rareza que manda. Cerrarlo de verdad = abrir los sobres en el servidor
  (proyecto grande). El polvo de misiones sigue sin tope diario (decisión del 08-12); un tramposo con la consola podría
  pedir 3000 por id inventado.

5. [ ] Tocadiscos y estantería (pinchar tus vinilos, cajas de videojuegos en una estantería 3D).

## Prioridades (el usuario, 03-12-2026) — por este orden

1. [x] **Economía del polvo** (subida el 04-12-2026 y repasada el 05-12; hecho en local el 03-12-2026: valor por dificultad en su expansión y colores
   corregidos, fabricar más caro y tienda con precio por expansión, ver `docs/arquitectura/economia.md`; falta aplicar
   `card_values` y `shop_by_expansion` al subir) (lo más importante: que el polvo sea el centro de la app y se use mucho):
   - Medir en producción cómo se usa hoy (convertir repetidas, comprar en el mercadillo, tienda, fabricar, cambios).
   - Auditar las rarezas por expansión: hay expansiones con 3-4 rarezas rosas o 2-3 naranjas y ninguna blanca o dorada;
     reajustar el tier de cada rareza donde haga falta.
   - Valor de cada carta según lo difícil que es sacarla **en su expansión** (no un precio fijo por tier: una God Rare de
     Dragon Ball 1/23.083 no puede valer lo mismo que una dorada 1/800). Decidir si se tocan las probabilidades o los
     precios (propuesta antes de tocar nada).
   - Después: precio de los sobres de la tienda y polvo por convertir repetidas, en cliente y SQL a la vez.
2. [x] **Pase de temporada nuevo** (03-12-2026): temporada 2 «Bóveda Abisal», 100 niveles, del 04-12 al 17-12 (se sube el 04-12), Pase Élite a 20.000, premio en
   todos los niveles de las dos columnas, 6 dorsos nuevos. La 1 se cierra al empezar la 2 (lo recogido se conserva:
   comodines, sobres, dorsos y títulos). Ver `docs/arquitectura/economia.md` → Pase de temporada. Si el lanzamiento se
   retrasa, mover `start` de la 2 y `end` de la 1 en `SEASONS` (`season.ts`) al día de la subida.
3. [ ] **Dorsos, marcos y títulos** para el perfil (tablas nuevas + "Para tu perfil" en la tienda), si no es muy largo.
4. [ ] **Repetir una expansión ("loop")**: al completarla, volver a empezarla para conseguir más copias (y más doradas),
   con algo que lo premie. Idea del usuario, por diseñar.
5. [ ] Filtro **Colecciones** en el muro (opcional): la fecha de completar se puede sacar del `firstObtainedAt` más
   reciente de las cartas de esa expansión.
6. Luego, las ideas de "Peticiones de la gente".

Descartado o cerrado (03-12-2026): comentarios en el muro (no se hacen); "Compartir en el muro" se queda como está;
las pruebas con cuentas reales van bien; el móvil de verdad lo prueba el usuario; el aviso de "sin límite" no aplica
(el límite está en 3.000 al día).

## Peticiones de la gente (30-11-2026)

- [x] **Inventario: miedo a convertir las buenas en polvo** (08-12-2026, en `main` = `0767db3`): desglose por rareza
  de lo seleccionado con × por rareza, aviso de hits y «Todas las repetidas (sin hits)».

- [x] **Sobres extra desde Admin** (06-12-2026, aplicado y subido ese día: `main` = `73114d0`): +500 / +1.000 sobres
  de hoy a quien quieras. Ver `docs/arquitectura/economia.md`.
- [ ] **Contratos**: hechos al estilo de CS2 (06-12-2026, en local): repetidas de una rareza → una de la siguiente
  (`/contratos`, armas y cartas). Ver `docs/arquitectura/economia.md` → Contratos.
  - [x] Con cuenta: `20261208000000_cs2_contracts_case_limit.sql` aplicada (06-12-2026). Se firman en la rama `admin`.
  - [x] Rediseño de Claude Design hecho en 4 partes (sello, «Puede salir», firma en su componente, estados) y repetidas
    a lo ancho con fotos en «Puede salir» (06-12-2026, en local).
- [x] **Versión mejorada de una carta tocha**: fundir 10 copias en su versión dorada con diseño propio (marco de oro,
      sello, tinte). Subido.
- [ ] **Expansión de F1**.
- [ ] **Expansiones de FIFA** (estilo FUT: jugadores con medias, sobres tipo FIFA).
- [x] **Sobres pagados con polvo** (20 cartas, probabilidades aumentadas, carta de rareza máxima asegurada): en la tienda
      (Jumbo, Potenciado, con Hit, Mega, Dorado, Leyenda). Subido.
- [x] ~~**Abrir varios sobres de golpe "como en Pokémon"**~~ (descartado por el usuario el 08-12-2026: se perdería el rasgado): abrir 10 a la vez y solo pasar las cartas, sin rasgar sobre a sobre.
- [x] **Tienda de sobres especiales por polvo** (mega sobres, jumbo como en FIFA): pantalla nueva `/tienda`, móvil y
      ordenador. Subido.
- [x] ~~**Mercadillo: filtro de favoritas/deseos**~~ (descartado el 08-12-2026) para saber si alguien ha subido una carta que te interesa.
- [x] ~~**Mercadillo: buscador** por nombre de carta.~~ (descartado el 08-12-2026)
- [ ] **Sonidos de hit a elegir** (varios presets para cuando sale una buena).
- [ ] **Álbumes y colecciones propias** en tu perfil (agrupar cartas a tu gusto).
- [ ] **Recompensa al completar una expansión**: p. ej. 50 % de descuento al comprar con polvo cartas de esa expansión.

## Pedido por el usuario

- [x] Tienda de sobres como pantalla nueva (móvil y ordenador). Subido.
- [x] Canjear 10 copias de una tocha por una dorada con arte propio. Subido.
- [x] Más fondos en el preaviso al rasgar, uno por categoría (ultra, ilustración, especial, numerada, hiper, sobre
      dios). Subido.
- [x] Menú lateral desplegable en el móvil (escalable). Subido.
- [x] Diseño de la versión fundida: rediseño v2 (Bóveda, con estrellas). Subido.
- [x] **Subir tienda + doradas + menú + fondos** (subido con la v2 el 04-12-2026; migraciones aplicadas):
  - [x] Revisar en demo (móvil y ordenador) con el hotfix ya dentro: tienda, abrir sobres de la tienda, fundir, menú, fondos.
  - [x] Comprobar que los sobres de tienda respetan el límite de 3.000 al día (cuentan como uno más).
  - [x] Build + tests y commit (sin `now()`, `.claude/`, `.tmp-claude/` ni `Claude outputs/`).
  - [x] Aplicar `20261201010000_shop_golden.sql` en Supabase (con tu OK) y push a main.
  - [x] Aplicar después `20261202010000_shop_premium_qty.sql` (premium + compra de varios).
  - [ ] Probar con una cuenta real: comprar, abrir y fundir.
  - Diseño de la dorada: se sube con `gold`; las estrellas y el diseño final llegan con el rediseño (`FundidaCard`).
- [ ] Cajas de CS2 (Counter-Strike) con animación nueva de ruleta y abrir 10 (para la actualización del 11-12-2026).
  - [x] Parte 1 (06-12, en local): datos de las 42 cajas reales, motor (1 objeto, StatTrak, float, ×2 propio), polvo y
    `?demo=pruebas`. Ver `docs/arquitectura/juegos.md` → Cajas de armas. Falta aplicar `card-values.sql` al subir.
  - [x] Parte 2 (06-12, en local): tokens, `app-caja-art`, `app-skin-card`, `app-arma-tile`, proxy `/cs2-img/`, `/armas`.
  - [x] Parte 3 (06-12, en local): página de la caja `/cs2/:caja` (móvil y ordenador).
  - [x] Parte 4 (06-12, en local): ruleta y revelado por rareza (`app-caja-ruleta`), probador en `/armas`.
  - [x] Parte 5 (06-12, en local): abrir 10 con «Abrir todas» y resumen ×10 (`app-caja-resumen`).
  - [x] Parte 6 inventario con armas + inspección 2.5D; armas enteras en mercadillo, cambios y duelos.
  - [ ] Al publicar CS2 (quitar `adminOnly`): probar Social con armas con una cuenta real (cambios, duelos, mercadillo).
  - [x] Economía (06-12, en local): polvo de los ★ por grupo (5.000 → 1.175 ✦), límite propio de 300 cajas al día,
    comprar y vender armas desde la caja y contratos.
  - [x] Aplicados el 06-12-2026 con OK del usuario: `supabase/card-values.sql` regenerado (valores nuevos de CS2) y
    `20261208000000_cs2_contracts_case_limit.sql` (límite de 300 cajas y contratos). El código sigue fuera de `main`:
    se prueba en la rama `admin` (https://tcg-booster-git-admin-cortezas-projects.vercel.app, protegida con Vercel).
  Prompts de Claude Design en `docs/rediseno/prompts-claude-design-cs2.md` (caja, ruleta, inventario + inspeccionar).
  El usuario quiere ver las armas/cuchillos «en 3D» en el inventario dándoles vueltas: solo hay imágenes 2D (API
  pública), así que inspección 2.5D (inclinar, girar en arco, zoom, luz que barre).
  Investigado el 06-12-2026: el 3D de verdad existe en visores de tiendas (CS.MONEY 3d.cs.money, Skin.Land, LIS-SKINS,
  csmarketcap/steamanalyst con enlace de inspección) y en Skinshotter (skinshotter.com, Babylon.js + WebGPU, gratis,
  sin código abierto ni API pública). Sacar modelos propios exige extraer los archivos del juego (ValveResourceFormat →
  glTF) y son de Valve: no. Opción barata: botón «Ver en 3D» que abre un visor externo. Imágenes 2D: CSGO-API
  (ByMykel) `public/api/en/skins.json`, PNG transparente ~512×384 del CDN de Steam.
- [x] **Hotfix 01-12-2026** (subido): máximo 1.000 sobres al día por persona, especial ×0,6, hiper ×0,5, sobre dios
      1/4000, numeradas 1/40. Migración aplicada.
- [x] **Rediseño completo v2** (subido el 04-12-2026) (`docs/prompt-claude-code-rediseno-v2.md` + prototipos en `docs/diseno-v2/`): estilos
      visuales y todas las pantallas. **Excepción**: la caja de 36 se abre como ahora (sin «todos de golpe»).
      En local, un commit por fase (nada subido):
  - [x] Fase 1 · Navegación (4 pestañas, barra de arriba, menú lateral por grupos, carril de 240 px).
  - [x] Fase 2 · Portada de Juegos (recompensa diaria, Seguir, Mis juegos, Todos los juegos con fotos y filtros).
  - [x] Fase 3 · Inventario (filtros, orden, vista por expansión, selección para polvo y cambios). Falta probar
        "Ofrecer en un cambio" con una cuenta real.
  - [x] Fase 4 · Social (muro con tiradas, fundidas, cambios y retos; ranking semana/temporada/siempre/sobre del día con
        podio y subidas; cambios y duelos con estado; 3 columnas en el ordenador). Pendiente de decidir:
        - **Comentarios** en el muro: no hay tabla (pedirían migración nueva). De momento solo Fuego y Envidia
          (las reacciones antiguas 😱 y 👏 siguen en la BD pero ya no se ven).
        - Filtro **Colecciones** (expansión completada): no hay fecha de cuándo se completó; sin datos.
        - **Fundidas con estrellas** en el muro: llegan con la migración de estrellas (fase de fundidas).
        - `social_best_pulls`: resuelto con la caché `social_snapshot` (60 s) del 06-12-2026.
        - "Añadir amigo" del diseño: las cuentas las crea el admin; en su lugar va el botón de Mercadillo.
  - [x] 5 · Expansión (sobre `SobreArt`, progreso, probabilidades reales por sobre, pestañas con contador, 1/5/10 →
        apertura con la tanda elegida, barra fija en el móvil y panel de 340 px en el ordenador). Al quitar el límite de
        1.000/día, el aviso pasa a "Ábrelos sin límite." (ahora dice "gratis" y "Te quedan N hoy" con ≤100).
  - [x] 6 · Apertura (tandas de 5/10 seguidas con resumen general al final, sin resumen entre sobres: lo pidió el
        usuario; "· sobre N de M"; ordenador a pantalla
        completa con cola, qué puede salir, anterior, ficha, tira y panel del resumen). La caja de 36 sigue igual.
  - [x] 7 · Efectos por rareza (firmas en la pila y en el sobre al rasgar, sonido por firma; probador `/efectos`). Medido
        en el ordenador sin tirones; falta medir en un móvil de verdad (CPU ×4) y que el usuario lo vea en `/efectos`.
  - [x] 8 · Aperturas (rasgar mejorada, abanico en Ajustes, sellado para premium, duelo cara a cara; la caja igual).
        Probado en demo/probador; el duelo cara a cara falta verlo con dos cuentas reales. El sobre del día aún no es
        premium (no asegura holo): pendiente de decidir en la fase de la tienda/recompensa diaria.
  - [x] 9 · Tienda (oferta del día, sobres premium por expansión a 1.500, especiales, hoja de compra con cantidad y
        descuento, "Comprar y abrir N" seguidos y sellados). Al subir: aplicar también `20261202010000_shop_premium_qty.sql`
        (después de `shop_golden`). Falta "Para tu perfil" (dorsos, marcos y títulos a la venta: tablas nuevas, preguntar).
        Precio del premium (1.500) a confirmar con el usuario.
  - [x] 10 · Pase (cabecera con nivel/XP/+XP hoy, Pase Élite con polvo a 4.000 que incluye lo alcanzado, recompensas en
        línea vertical en el móvil y carril de 10 niveles en el ordenador con "Recoger todo", retos de hoy —nuevos, dan
        XP solos— y de la semana, aviso de nivel nuevo). Al subir: aplicar `20261202020000_season_elite.sql` (con tu OK).
        Premios de sobres = los "sobres premium con hit / dorados" de siempre (ya se abren sellados). Los premios no
        llenan los 50 niveles en las dos columnas (los de la temporada en curso; cambiarlos movería lo ya recogido).
        A confirmar con el usuario: precio del Élite (4.000) y la XP de los retos diarios (50-120 cada uno).
  - [x] 11 · Perfil (ficha de jugador con anillo del pase, título, puesto, medallas, racha y polvo; Mi vitrina de 9 con
        las fundidas y "Editar" para quitar; cifras; retos de la semana; logros en hexágonos con "N de M" que despliega
        todos; por juego y por rareza; ajustes, cerrar sesión y borrar colección. Ordenador: 2 columnas, la ficha fija).
        `/ajustes` abre el perfil en sus ajustes. Quitados de la página: "Mejores cartas" y "Sobres por expansión" (no
        están en el diseño; la vitrina y el inventario los sustituyen) y la tira de 7 días de la racha.
        El puesto es por cartas distintas entre todos los jugadores (falta verlo con cuenta real).
  - [x] Repaso 02-12-2026 (pedido por el usuario): iconos de juego y de logros; inventario con el efecto holo de cada
        carta, filtros en desplegables y "Todo el juego · X de Y · %"; fundidas con estrellas (★/★★/★★★); sobre real en el
        panel de la expansión según 1/5/10/caja; rasgado como el diseño; **quitados los sobres sellados** (los premium se
        rasgan); sin spoiler de color al rasgar ni en el abanico (la firma sale al abrirlo); Ajustes es su propia página
        (`/ajustes`) y el perfil ya no los lleva; el carril marca Cambios/Duelos/Mercadillo; logo de la app en el carril;
        muro desde ilustración (sin las ultra); **Social en tiempo real** (Supabase Realtime, con límite de una recarga
        cada 4-8 s y solo con la pestaña visible); logros con 8 medallas (hasta mítica: 500.000 sobres); hiper ×0,65;
        skeletons en portada, perfil (vitrina) y pase. Prompt de Claude Design para ficha de carta, buscador, Cambios y
        Duelos: `docs/prompt-claude-design-fase-12.md`.
  - [x] Pantalla de lanzamiento (03-12-2026): bloquea la app el 04-12 de 12:00 a 22:00, hasta la presentación (los admin
        entran); se cambia la hora en `LAUNCH_AT` (`launch-gate.component.ts`).
  - [x] Subida (hecha el 04-12-2026, a las 10:30; plan original: 12:00, cuando empieza el bloqueo; antes de subir no hay bloqueo y la versión vieja
        sigue): 1) migraciones de abajo, 2) `supabase/card-values.sql`, 3) push de la rama a `main` (Vercel despliega),
        4) opcional: `cardsight-image`. Después, mirar como admin Cambios y Duelos con cuenta real antes de las 22:00.
  - [x] (Todas aplicadas) Al subir (04-12-2026), migraciones EN ESTE ORDEN y pidiendo permiso cada vez:
        `20261201010000_shop_golden.sql` → `20261202010000_shop_premium_qty.sql` → `20261202020000_season_elite.sql` →
        `20261202030000_golden_stars.sql` → `20261202040000_social_realtime.sql` → `20261203000000_market_price.sql` →
        `20261203010000_card_values.sql` → `20261203020000_shop_by_expansion.sql` y después `supabase/card-values.sql`
        (datos de `card_values` y `shop_values`; regenerarlo antes con
        `npm run economy:values`) (si alguna tabla ya está en la
        publicación `supabase_realtime`, falla: quitar esa línea).
  - [x] Fase 12 (subida con la v2): ficha de carta, buscador, Social → Cambios y Duelos.

## Para después de las fases del rediseño (repaso final)

Lo que se ha dejado a propósito mientras se hacen las fases; repasar antes de la subida del finde.

- [x] **Reiniciar el pase de temporada con la actualización** (el usuario, 02-12-2026; hecho el 03-12, temporada 2): temporada nueva (`SEASON` con id
      nuevo, p. ej. `s2`, fechas y nombre) que empiece al subir el rediseño, con premios en TODOS los niveles y en las dos
      columnas (como el diseño: sobres premium, polvo, dorsos, marcos, títulos, caja premium a elegir, "fundir gratis"…),
      premio grande cada 5. Así no se mueve lo ya recogido de la temporada 1. Decidir qué pasa con lo de la S1 (comodines y
      sobres sin gastar se conservan: van por temporada en `season_uses`/`season_claims`).
- [x] **Evaluar la economía del polvo** (hecho 03-12 → 05-12: valor por dificultad, tienda por expansión, topes, auditoría; el usuario, 02-12-2026) y ajustar las pantallas: cuánto polvo entra (convertir
      repetidas, premios del pase, mercadillo, prueba de la demo) frente a lo que cuesta todo (cartas `CRAFT_COST`, tienda
      `SHOP_PACKS` y premium 1.500, Pase Élite 4.000, oferta del día). Hacer números con jugadores reales (los que abren
      600-3.000 sobres al día) y cambiar precios en cliente Y SQL a la vez (`dust_value`, `craft_cost`, `shop_price`,
      `season_elite_price`). Revisar los textos de "Cómo conseguir polvo" (tienda) y de precios en las pantallas.

- [x] **Expansión: el sobre del panel tiene que ser el sobre real** (`booster-pack`, con la ilustración de la carta de
      portada, logo y bordes dentados, como al entrar en la apertura), no el `SobreArt` genérico. Pedido por el usuario
      (01-12-2026). `SobreArt` queda para listas pequeñas (tienda, juegos) si encaja.
- [x] (No aplica: el límite está en 3.000) Expansión: al quitar el límite de 1.000/día, el aviso pasa a "Los sobres de las expansiones son gratis. Ábrelos sin
      límite." y se quita "Te quedan N hoy" y los 5/10 desactivados.
- [x] ~~Social: comentarios en el muro~~ (descartado 03-12-2026); filtro "Colecciones" (no hay fecha de expansión
      completada). Fundidas con estrellas en el muro: hecho (falta aplicar la migración).
- [x] Social: `social_best_pulls` lenta → resuelto con la caché `social_snapshot` (06-12-2026). Queda un índice
      duplicado (`pack_openings_user_opened_idx`) que se podría borrar con una migración.
- [x] Social: comprobar con cuentas reales aceptar/rechazar cambios y duelos desde el muro y la columna derecha.
- [x] Inventario: probar "Ofrecer en un cambio" con una cuenta real (va bien, 03-12-2026).
- [x] Apertura (ordenador): la cola de la izquierda ya es el sobre real en pequeño (`.qpack`).
- [x] Expansión: igual que la cola, cambiar el `SobreArt` del panel por el sobre real.
- [x] "Compartir en el muro" es "Ver en el muro" (se queda así, 03-12-2026) (las tiradas buenas ya salen solas): decidir si
      hace falta compartir a mano otras.
- [x] **Fase 10 (Pase)**: aviso "¡Has subido al nivel N!" rehecho: tarjeta flotante (abajo en el móvil, arriba a la
      derecha en el ordenador) con insignia, premios por recoger, "Recoger" y cerrar; se va sola a los 9 s.
- [x] (Lo prueba el usuario) Probar todo en un móvil de verdad (las pruebas de móvil han sido con marcos de 390 px en Chrome).

## Otros pendientes conocidos

- [ ] Probar avisos push y lo online con cuentas reales.
- [ ] Volver a bajar las imágenes de las Signature de Riftbound Radiant cuando TCGplayer las publique.
