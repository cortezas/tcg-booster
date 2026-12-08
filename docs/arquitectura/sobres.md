# Sobres: configuración y apertura

Detalle sacado de CLAUDE.md (se lee solo cuando hace falta).

### PackConfig

`slots[]`, cada uno con `count`, `weights` (rareza → peso, no hace falta que sumen 100),
`reverseFor` (rarezas que salen como reverse holo en ese slot) y `fallback`.
En los slots de rara y de hit los pesos son **% por sobre** sacados de tasas públicas de cada era
(p. ej. SV: doble 1/6, IR 1/13, SIR 1/32, hiper 1/54). No subirlos "para que salgan más": el ritmo de
completado se mide con `npm run sim:completion` (tablas en `docs/completion-*.md`).
Decisión de producto (01-12-2026): **máximo 3.000 sobres al día** (antes 1.000; 02-12-2026) por persona (ver Economía). Lo que hace que completar
cueste es la cola larga (mitad en ~10-20 sobres, completa en cientos-miles); las comunes siguen el ritmo real.
**Ajuste global** encima del JSON: `TIER_RATE_SCALE` en `pack-opener.ts` (especial ×0,6, hiper ×0,5 —subió a 0,65 el 02-12-2026 y volvió a 0,5 el 05-12-2026—; se renormaliza en
el slot) se aplica al abrir, en la simulación y en `slotProbabilities(slot, cards, tierOf)`. Ej. 151: completar pasa de
~900 a ~1.100 sobres (mediana), especiales de ~500 a ~865 e hiper de ~240 a ~490.
Rarezas inexistentes en la expansión se ignoran y se renormaliza; si no queda ninguna se usa
`fallback` y, en último caso, el color más bajo que tenga la expansión (hasta el 05-12-2026 era «cualquier carta»: en
las 60 expansiones sin comunes, como Yu-Gi-Oh! RA01-RA05, los huecos de comunes sacaban híper a puñados). Para ajustar una expansión concreta, añade una
entrada en `expansions` del JSON.

### Imágenes sin conexión (`public/sw.js`)

**Descargar para jugar sin conexión** (`core/data/offline.service.ts`, botón en la colección de cada expansión): pide
todas las imágenes de la expansión (6 a la vez) para que las guarde el SW; las expansiones descargadas se recuerdan en
localStorage `tb-offline`. Caché de imágenes ampliada a 9000.

El SW registrado es `sw.js`: un listener de fetch propio para las imágenes de cartas y luego
`importScripts('ngsw-worker.js')`. Pide las cartas en modo CORS y las guarda en la caché `tb-card-images-v1`
("primero caché", máx. 4000, se recorta por antigüedad). optcgapi.com no da CORS ni caché: se sirve por
`/op-img/*` (rewrite-proxy en `vercel.json` con caché inmutable; `proxy.conf.json` en `ng serve`) y el SW reescribe
también las URL antiguas de optcgapi guardadas en la BD. Si cambias de dominio de imágenes, añádelo en `sw.js`.

### Hit garantizado, cajas, eventos y numeradas (`core/pack/pack-boost.ts`, `core/economy/events.ts`)

- Probabilidades con el ×2 (05-12-2026): con hora de hits, miércoles flashback o expansión del día (`boostReason` en
  `core/economy/daily.ts`), la expansión enseña «×2 · motivo» y sus probabilidades ya con el doble de hits
  (`boostOdds` en `pack-odds.ts`: segunda oportunidad si el sobre no trae ultra; las rarezas de hit pasan de p a
  p + (1 − h)·p), igual que «Qué puede salir» en la apertura (con «×2» en la cabecera).

- **Hit garantizado (pity)**: tras `PITY_LIMIT` (30) sobres seguidos sin ultra o mejor (todos los juegos, del
  histórico), el siguiente trae uno seguro. Barra bajo el sobre ("Hit garantizado en N sobres").
- **Caja**: opción de 36 sobres seguidos con al menos `BOX_MIN_HITS` (4) hits: los últimos sobres fuerzan hit si hace falta.
  Antes del primer sobre se ve la caja (`booster-box.component.ts`: ilustración de la expansión, tapa que se abre,
  filas de sobres y uno que sube).
- **Expansión del día ×2 hits** (04-12-2026): todo el día, doble de hits en una expansión de las que se olvidan (fuera
  de las 12 más recientes de su juego), de un juego distinto al del sobre del día (`boostGame`/`boostExpansion` en
  `economy/daily.ts`, igual para todos). Banner en la apertura; en la portada sale en el sitio del sobre del día cuando
  ya lo has abierto. Al rasgar, la estela solo sale si hay hit y siempre en perla (sin decir qué es).
- **Eventos** por fecha (iguales para todos, sin servidor): "Hora de hits" el sábado de 20 a 21 y el domingo de 13 a 14
  (`HITS_HOURS`, doble de probabilidad en todo; la portada avisa antes); miércoles "Miércoles flashback" (una expansión antigua por juego con doble de hits,
  `flashbackExpansionId`, marcada en la lista). Aviso en la portada y en el sobre.
- **Horas x2 de hits del admin** (08-12-2026; migración `20261212000000_hit_boosts.sql`, aplicada en producción, tabla `hit_boosts`): en Admin →
  «Horas x2 de hits», activar ya o programar 1-12 h (también «Terminar ya» / «Quitar»). Todos leen las ventanas con
  `HitBoostsService` (al iniciar sesión, cada minuto con la app visible y al volver a ella) y se las pasa a `events.ts`
  (`setBoostWindows`): `activeEvent` devuelve la misma «Hora de hits» (título «¡Horas x2 de hits!», hasta la hora de fin),
  así portada, apertura, probabilidades y «×2» de la expansión van solas. La apertura mira el evento al abrir cada sobre
  (antes, al entrar en la pantalla). Lectura para todos con sesión; escribir solo `is_admin()`. Sin cuenta (demo) no hay.
- Cómo: `PackService.open(..., { forceHit, boost })` → `boostedPack` prueba semillas derivadas (`<seed>~n`) y guarda la
  usada: el sobre sigue siendo reproducible. `boost` = segunda oportunidad si el primero no trae hit (≈ ×2).
- **Numeradas /10**: cada carta ultra o mejor tiene 1/40 de salir numerada (antes 1/25) (`serialsFor`, determinista por semilla);
  se guarda `serial` en el histórico del sobre (`PulledCardRecord.serial`), no en la colección. Rótulo "¡NUMERADA 07/10!".

### Apertura de sobre

- «Qué puede salir» (ordenador, 05-12-2026): junto a cada rareza, las que te faltan (✓ si las tienes todas). Esa columna y
  «Te faltan» salen de tu colección tal y como estaba al enseñar el sobre (`ownedAtSeal`): el sobre se guarda al primer
  gesto de rasgar y antes bajaba el número antes de ver las cartas. Se pone al día con el siguiente sobre.

- **Nunca en negro** (05-12-2026): cada lectura antes de enseñar el sobre tiene tope (`withTimeout`, `core/util/timeout.ts`):
  pity 3 s (y solo los 60 últimos sobres, antes 200 con todas sus cartas), sobres que quedan hoy 3 s (sin respuesta no
  bloquea: el servidor manda), sobre del día 5 s, tienda 10 s. Al abrirlo, si guardar tarda más de 2,5 s las cartas salen
  igual («¡NUEVA!» con la colección cargada) y el guardado sigue; si al final falla, sale el error con «Reintentar».
  Toda petición a Supabase se corta a los 20 s (`fetchWithTimeout` en `supabase-client.ts`) y la carga de la colección
  se reintenta si falló (antes se quedaba con el error hasta recargar la app).

1. `PackService.open()` precalcula el sobre (semilla aleatoria) y precarga imágenes. Para no quedarse en
   "Preparando sobre" con mala cobertura: los dorsos se cargan en segundo plano, los precios (solo para saber qué
   cartas tienen holo inverso) esperan como mucho 2,5 s y a los 5 s se avisa de que la conexión va lenta.
2. Al primer gesto sobre el sobre: se pide el giroscopio y se guarda el sobre (`registerPack`),
   así no se pierde aunque el usuario salga a mitad.
3. `revealOrder` ordena de peor a mejor; las cartas desde `rare` salen boca abajo con carga
   (`CHARGE_MS` en `reveal-item.ts`: rara 500, holo 800, ultra 1200, ilustración 1400, especial 1800, hiper 2200).
   **Firmas por rareza (rediseño v2, fase 7)**: `components/rarity-fx.ts` (capas por rareza y fase, puro y determinista)
   + `app-rarity-fx` (las pinta escaladas a la carta; `layer="back"` detrás y `"front"` delante). Preaviso boca abajo
   (contorno, fuga de luz, brasas, iridiscencia, corona de oro), carga (escáner, barridos, latidos, pinceladas, auroras
   que convergen, grietas de oro), revelado (polvo, trazo verde, destello, prisma, golpe con 16 rayos, se pinta, aurora
   con esquirlas, corona con lluvia de oro y perla) y estela al pasar (líneas del color; chispas desde holo; monedas en
   hiper). Entrada de la cara en `.entry[data-entry]` (pop/golpe/se pinta/sube/corona; el giro lo hace el flipper).
   Aviso de debajo escalonado ("Algo brilla debajo…" / "…mucho debajo…", `omenHint`). Sin confeti de colores: el
   jackpot llueve oro y perla (hiper) o nácar, azul y rosa (especial). Con reducir movimiento: sin carga ni partículas.
   Probador: `/efectos` (la pila real con una carta de cada rareza, y el sobre con cada aviso; no guarda nada).
   **Sobre** (`booster-pack`): al EMPEZAR a rasgar (nunca cerrado: sin spoiler) sale la firma "pack" de la mejor rareza
   (`hintTier`; numerada = su rareza + sello "Nº ··/10" que parpadea; sobre dios = la de hiper más grande y oscureciendo
   la pantalla con `.pack__god-dim`, que va FUERA del sobre porque este se mueve y `fixed` dejaría de ser la pantalla),
   la línea de rasgado se enciende del color y la firma se apaga a los 900 ms de abrirlo. **Sonido** (`feedback.service`):
   rara = nota con eco; ultra = latidos que se aceleran en la carga (con vibración) y golpe al revelar; ilustración =
   pinceladas en la carga y antes del acorde; especial = coro brillante (`choir`); hiper = la fanfarria del jackpot.
   Ojo: no poner `filter` en elementos con `transform-style: preserve-3d` (rompe el flip).
   Safari (iPhone) podía dejar el dorso "pintado" encima de la cara tras el giro (especiales: temblor + jackpot): por eso
   la cara que no toca se oculta con `visibility` a mitad del giro (`.flipper .face--back` / `.face--front`). No quitarlo.
   El sobre (`booster-pack`) imita un envoltorio real: foil del color de la carta de portada (`core/pack/pack-art.ts`:
   `coverCard` elige una SIR/IR de un Pokémon de la expansión, `dominantColor` saca el color con canvas (lee la imagen
   con fetch + createImageBitmap: con <img> Safari reutilizaba la copia sin CORS y salía el color por defecto); las de
   optcgapi van por el proxy `/op-img/`), su ilustración recortada, logo y bordes dentados (máscaras CSS). La chispa sigue
   al dedo, la tira vuela y asoman las cartas (dorsos reales del juego con `<app-card-back>`, no siluetas). `packHint` (sin spoiler: con el sobre
   cerrado NO se muestra nada, solo al rasgar) tiene un fondo por categoría (`PackHint`: ultra plata, illustration nácar,
   special arcoíris, serial numerada —cromo y rejilla—, hyper oro, god cósmico; `.pack__bg`, "Fondos del preaviso" en
   el SCSS) y además pone el aviso detrás del sobre sin decir qué hay: halo, rayos que giran (de colores en "high"), anillo que late, chispas y temblor
   si es muy buena (`.pack__aura`, `.pack__rays`, `.pack__ring`, `.pack__spark`). Al rasgar, si había aviso, explosión corta
   (destello con el color del sobre, rayos disparados y onda; "Explosión al abrir" en el SCSS) que se apaga sola: no
   dejar un halo fijo detrás de las cartas.
   Aspecto "con cuerpo" (bloque final de `booster-pack.component.scss`): la ventana de arte de la carta de portada,
   ampliada (232 %) hasta cubrir todo el cuerpo sin desenfoque y con un degradado oscuro abajo; encuadre por juego
   con `[data-game]` (Yu-Gi-Oh! y Magic tienen el arte más abajo). Abombado del plástico (`.pack__pillow`), canto
   con grosor (`.pack__edge`) y sombra en el suelo. La tira de arriba lleva la misma
   ilustración oscurecida (`.pack__top-art`) para ir a juego, y abajo (`.pack__lower`) van el juego (`gameName`), el
   nombre de la expansión si no hay logo y el pie (tipo de sobre · nº de cartas). Comprobado con capturas de Chrome headless. Reverso del sobre: la misma ilustración en espejo y oscurecida
   (`.pack__art--mirror`, como vista a través del plástico) con la info encima.
   Ojo: el sobre se GUARDA al primer gesto de rasgar (aunque no se termine), para no perder cartas.
   Ordenador: Espacio / Intro rasgan el sobre sin tener el foco (`onDocKey`, `document:keydown`; no con la tecla mantenida
   ni sobre botones/campos) y debajo del aviso sale "o pulsa Espacio" (`.key-hint`, solo con ratón).
   En el revelado, ultra o mejor tiñen el fondo (`.tint`) e ilustración/especial/hiper lanzan partículas.
   **Aperturas (fase 8)**, las decide el tipo de sobre o el modo, nunca un menú:
   - **Rasgar** (normal): la tira se curva (−16° con `--tear`), luz por el corte (`.pack__cutlight`: perla si no hay
     nada; del color del aviso si lo hay), 6 chispas en la punta y, al abrir, las cartas salen en abanico (`fanTiers`,
     ~9° entre cartas; las de ultra o mejor con su borde) y se recogen antes de la pila (`opened` a 1.450 ms).
   - **Abanico** (Perfil → Ajustes → "Elegir el orden", `OpeningPrefsService`, localStorage `tb-open-fan`; no en duelos):
     `fan-reveal`, boca abajo en arco, tocas la que quieras y se ve en grande con su firma; "Revelar el resto".
   - **Sellado** — QUITADO (usuario, 02-12-2026: `sealed` = false en `pack-opening.page.ts`; los premium se rasgan). Era: (premium = carta buena asegurada: tienda con `min` —con Hit, Mega, Dorado, Leyenda— y los sobres con hit
     o dorados del pase): `pack-seal` encima del sobre real; mantener ~1,2 s (o Espacio), se recompone si sueltas, se
     parte en dos y la asegurada (la mejor) sale la primera. `sealedPack` se fija al preparar (el del pase se gasta al
     primer gesto). Jumbo/Potenciado no aseguran nada: rasgar.
   - **Duelo cara a cara**: si el rival ya abrió su sobre (`SocialExtrasService.duelFaceOff`), `duel-reveal` en vez de la
     pila: parejas de peor a mejor (`duel-pairs.ts`), GANAS/PIERDES/EMPATE, marcador y valor; gana la mejor carta (el
     resultado oficial sigue siendo `submit_duel`). Si el rival no ha abierto, apertura normal.
   - **Caja de 36**: no cambia (decisión del usuario).
4. Sonido y vibración: `shared/services/feedback.service.ts` (Web Audio sintetizado, sin archivos; en ultra o mejor
   un "golpe" de hit: bombo, barrido de brillo con eco y acorde en especial/hiper — `impact()`; patrones de
   vibración por tier). Preferencias por dispositivo en localStorage (`tb-feedback`), en Estadísticas → Ajustes;
   con prefers-reduced-motion la vibración empieza apagada.
5. Varios sobres seguidos: se eligen en la expansión (`?sobres=5`, 10 o caja de 36). Los sobres de la tanda salen uno
   tras otro (rasgar y revelar cada uno) y al final un **resumen general** (15 mejores). **No** hay resumen entre sobre y
   sobre (decisión del usuario, 01-12-2026: se probó y no le gustó). El título
   lleva "· sobre N de M". En el móvil el sobre y la primera carta quedan a la misma altura (arriba, sin centrar).
   **Ordenador** (≥1024): a pantalla completa (sin el ancho máximo de `.page`: su `overflow-x: clip` cortaba en un
   rectángulo los efectos de las cartas buenas) con el contenido centrado a 1.200 px; sobre con la cola a la izquierda
   (el mismo sobre en pequeño, `.qpack`) y "Qué puede
   salir" a la derecha (`packOdds`); revelando, la anterior a la izquierda, ficha (rareza, NUEVA, número, precio,
   "Primera copia / Ya la tenías") a la derecha y tira de huecos abajo (`reveal-stack` emite `position`); resumen con
   rejilla de 5 y panel (mejor carta, colección antes → después, valor, repetidas, polvo si las conviertes y XP:
   `summary-stats.ts`). "Ver en el muro" (Social) si salió holo o mejor: las tiradas buenas salen solas en el muro. "Saltar" va al resumen del sobre.
   Los botones del resumen van pegados abajo (`position: sticky`): por eso `.opening` usa `overflow-x: clip` y no
   `hidden` (hidden crea un contenedor de scroll y el sticky deja de funcionar).
6. Revelado (`reveal-stack`): la carta sigue al dedo con inclinación 3D y se lanza con la velocidad del gesto
   (`fling`); si la de debajo es ultra o mejor, su borde brilla y sale "Algo brilla debajo…" (anticipación); al
   revelar ultra o mejor aparece un rótulo grande con la rareza (`hit-banner`) y en especial/hiper tiembla la pila.
   Todo con alternativa sin movimiento (prefers-reduced-motion). Tests en `reveal-stack.component.spec.ts`.
   Mantener pulsado (380 ms quieto) hace que las cartas pasen solas cada 430 ms hasta soltar (`holding`); en el
   ordenador, Espacio / Intro / → pasan la carta (mantener la tecla = seguidas) y Esc salta.
   "Saltar" (`skip`) no va directo al resumen: se para en la siguiente carta NUEVA o buena (ultra o mejor,
   `nextStop`); el botón dice siempre "Saltar" (decir "Ir a la buena" / "Ir al resumen" era spoiler; columna propia en
   `.counter`, no se monta sobre el número). Tras saltar NO se pinta la carta de antes (`skipped`): quedaba encima de la actual (más
   z-index) y tapaba la buena, que se giraba debajo y solo se veía un dorso.
   Jackpot de especial/hiper (rayos, ondas, confeti y sonido de campanas, `showJackpot` + `FeedbackService.jackpot`):
   activado (`JACKPOT_FX` y `jackpotSound`; aprobado por el usuario con la página de prueba).
7. Reverse holo: foil fuera de la ilustración, con barrido lento en reposo y etiqueta "Holo inverso" en el resumen.
8. Estilo por rareza alta (holo-card y miniaturas de la colección): marco animado propio de cada nivel — ultra plata
   pulida, ilustración nácar que gira, especial arcoíris, hiper oro — (`.holo__frame` / `.cell::after`, máscara de
   borde + `@property` para girar el `conic-gradient`); especial e hiper además purpurina que parpadea
   (`.holo__sparkles`) y brillo que respira; hiper un destello que cruza (`.holo__streak`). En reposo el foil de esas
   rarezas se mueve solo. Todo se apaga con prefers-reduced-motion.

**Hits forzados solo donde los hits salen solos** (05-12-2026, `pack-boost.ts`): en Anime y Cómics un sobre trae hit
(ultra o mejor) 1 vez cada 100-7.700 sobres, pero el pity (cada 30) y la caja (4 de 36) los forzaban igual: en 2 días un
usuario sacó con 260 sobres de caja de Anime 3 sobres dios, 18 especiales y 4 híper. Ahora `packHitChance` calcula la
probabilidad natural de cada expansión; el pity solo existe si da ≥2 hits cada 30 sobres (`pityApplies`; si no, no sale la
barra) y la caja asegura `boxMinHits` = como mucho 4 y nunca más de la mitad de los que salen de media en 36 (Pokémon y
One Piece siguen en 4; Anime 0). Además el sobre dios solo puede salir con la semilla del sobre, nunca con las que se
prueban para forzar un hit (`~n`): al buscar un hit en esos juegos ~1 de cada 15 encontrados era un sobre dios.

**Repaso de las 1.203 expansiones** (05-12-2026, probabilidad esperada de cada una contra lo que salió en producción en 7 días):
fuera Magic `tsb` (Time Spiral Timeshifted: 121 cartas "Special" = una híper en cada sobre; en `SKIP` de `ingest-magic.ts`) y
Flesh and Blood `ANQ` (Antiquity Pack, todo Gold/Legendary/Fabled; `NOT_A_SET` de `ingest-auto.ts`); LoL `linea-40` (solo
míticas y normales: el hit era siempre mítica) lleva hit propio Normal 90 / Mítica 10. Lo que queda por encima de lo normal
son sobres premium reales (PRB de One Piece, Mega Packs y Battles of Legend de Yu-Gi-Oh!, Shiny Vault de Pokémon).
One Piece salía según su config (el exceso de doradas era el ×0,65 con ~5.000 sobres al día).

**Pity solo con sobres que cuentan** (05-12-2026): el contador (`pityCount` en `pack-opening.page.ts`) solo suma los sobres
de expansiones con pity; antes 29 sobres de Anime (o de Base Set, sin ultras) hacían que el siguiente de Pokémon trajera
hit seguro. Cualquier hit lo pone a 0.
