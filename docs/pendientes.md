# Peticiones y pendientes

Lista de lo que ha pedido la gente (y el usuario) con su estado. Actualizar al terminar cada cosa.

## Peticiones de la gente (30-11-2026)

- [ ] **Contratos (tragaperras)**: eliges una rareza y metes repetidas tuyas para subir la probabilidad de esa rareza en un sobre.
- [x] **Versión mejorada de una carta tocha**: fundir 10 copias en su versión dorada con diseño propio (marco de oro,
      sello, tinte). *Hecho en local, falta subir.*
- [ ] **Expansión de F1**.
- [ ] **Expansiones de FIFA** (estilo FUT: jugadores con medias, sobres tipo FIFA).
- [x] **Sobres pagados con polvo** (20 cartas, probabilidades aumentadas, carta de rareza máxima asegurada): en la tienda
      (Jumbo, Potenciado, con Hit, Mega, Dorado, Leyenda). *Hecho en local, falta subir.*
- [ ] **Abrir varios sobres de golpe "como en Pokémon"**: abrir 10 a la vez y solo pasar las cartas, sin rasgar sobre a sobre.
- [x] **Tienda de sobres especiales por polvo** (mega sobres, jumbo como en FIFA): pantalla nueva `/tienda`, móvil y
      ordenador. *Hecho en local, falta subir.*
- [ ] **Mercadillo: filtro de favoritas/deseos** para saber si alguien ha subido una carta que te interesa.
- [ ] **Mercadillo: buscador** por nombre de carta.
- [ ] **Sonidos de hit a elegir** (varios presets para cuando sale una buena).
- [ ] **Álbumes y colecciones propias** en tu perfil (agrupar cartas a tu gusto).
- [ ] **Recompensa al completar una expansión**: p. ej. 50 % de descuento al comprar con polvo cartas de esa expansión.

## Pedido por el usuario

- [x] Tienda de sobres como pantalla nueva (móvil y ordenador). *Local.*
- [x] Canjear 10 copias de una tocha por una dorada con arte propio. *Local.*
- [x] Más fondos en el preaviso al rasgar, uno por categoría (ultra, ilustración, especial, numerada, hiper, sobre
      dios). *Local.*
- [x] Menú lateral desplegable en el móvil (escalable). *Local.*
- [~] Diseño de la versión fundida: lo resuelve el rediseño v2 (`FundidaCard.dc.html`, con estrellas).
- [ ] **Subir tienda + doradas + menú + fondos** (lo de arriba marcado *Local*):
  - [ ] Revisar en demo (móvil y ordenador) con el hotfix ya dentro: tienda, abrir sobres de la tienda, fundir, menú, fondos.
  - [ ] Comprobar que los sobres de tienda respetan el límite de 3.000 al día (cuentan como uno más).
  - [ ] Build + tests y commit (sin `now()`, `.claude/`, `.tmp-claude/` ni `Claude outputs/`).
  - [ ] Aplicar `20261201010000_shop_golden.sql` en Supabase (con tu OK) y push a main.
  - [ ] Aplicar después `20261202010000_shop_premium_qty.sql` (premium + compra de varios).
  - [ ] Probar con una cuenta real: comprar, abrir y fundir.
  - Diseño de la dorada: se sube con `gold`; las estrellas y el diseño final llegan con el rediseño (`FundidaCard`).
- [ ] Cajas de CS2 (Counter-Strike) con animación nueva de ruleta (previsto para el finde).
- [x] **Hotfix 01-12-2026** (subido): máximo 1.000 sobres al día por persona, especial ×0,6, hiper ×0,5, sobre dios
      1/4000, numeradas 1/40. Migración aplicada.
- [ ] **Rediseño completo v2** (`docs/prompt-claude-code-rediseno-v2.md` + prototipos en `docs/diseno-v2/`): estilos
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
        - `social_best_pulls` tarda >8 s (timeout): convendría reescribirla o indexarla (migración, con permiso).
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
  - [ ] Al subir (el finde), migraciones EN ESTE ORDEN y pidiendo permiso cada vez:
        `20261201010000_shop_golden.sql` → `20261202010000_shop_premium_qty.sql` → `20261202020000_season_elite.sql` →
        `20261202030000_golden_stars.sql` → `20261202040000_social_realtime.sql` → `20261203000000_market_price.sql` (si alguna tabla ya está en la
        publicación `supabase_realtime`, falla: quitar esa línea).
  - [ ] Fase 12 (cuando llegue el diseño): ficha de carta, buscador, Social → Cambios y Duelos.

## Para después de las fases del rediseño (repaso final)

Lo que se ha dejado a propósito mientras se hacen las fases; repasar antes de la subida del finde.

- [ ] **Reiniciar el pase de temporada con la actualización** (el usuario, 02-12-2026): temporada nueva (`SEASON` con id
      nuevo, p. ej. `s2`, fechas y nombre) que empiece al subir el rediseño, con premios en TODOS los niveles y en las dos
      columnas (como el diseño: sobres premium, polvo, dorsos, marcos, títulos, caja premium a elegir, "fundir gratis"…),
      premio grande cada 5. Así no se mueve lo ya recogido de la temporada 1. Decidir qué pasa con lo de la S1 (comodines y
      sobres sin gastar se conservan: van por temporada en `season_uses`/`season_claims`).
- [ ] **Evaluar la economía del polvo** (el usuario, 02-12-2026) y ajustar las pantallas: cuánto polvo entra (convertir
      repetidas, premios del pase, mercadillo, prueba de la demo) frente a lo que cuesta todo (cartas `CRAFT_COST`, tienda
      `SHOP_PACKS` y premium 1.500, Pase Élite 4.000, oferta del día). Hacer números con jugadores reales (los que abren
      600-3.000 sobres al día) y cambiar precios en cliente Y SQL a la vez (`dust_value`, `craft_cost`, `shop_price`,
      `season_elite_price`). Revisar los textos de "Cómo conseguir polvo" (tienda) y de precios en las pantallas.

- [x] **Expansión: el sobre del panel tiene que ser el sobre real** (`booster-pack`, con la ilustración de la carta de
      portada, logo y bordes dentados, como al entrar en la apertura), no el `SobreArt` genérico. Pedido por el usuario
      (01-12-2026). `SobreArt` queda para listas pequeñas (tienda, juegos) si encaja.
- [ ] Expansión: al quitar el límite de 1.000/día, el aviso pasa a "Los sobres de las expansiones son gratis. Ábrelos sin
      límite." y se quita "Te quedan N hoy" y los 5/10 desactivados.
- [ ] Social: comentarios en el muro (tabla nueva, pedir permiso); filtro "Colecciones" (no hay fecha de expansión
      completada). Fundidas con estrellas en el muro: hecho (falta aplicar la migración).
- [ ] Social: reescribir o indexar `social_best_pulls` (>8 s, la corta el servidor). Migración con permiso.
- [ ] Social: comprobar con cuentas reales aceptar/rechazar cambios y duelos desde el muro y la columna derecha.
- [ ] Inventario: probar "Ofrecer en un cambio" con una cuenta real.
- [x] Apertura (ordenador): la cola de la izquierda ya es el sobre real en pequeño (`.qpack`).
- [x] Expansión: igual que la cola, cambiar el `SobreArt` del panel por el sobre real.
- [ ] "Compartir en el muro" es "Ver en el muro" (las tiradas buenas ya salen solas): decidir si
      hace falta compartir a mano otras.
- [x] **Fase 10 (Pase)**: aviso "¡Has subido al nivel N!" rehecho: tarjeta flotante (abajo en el móvil, arriba a la
      derecha en el ordenador) con insignia, premios por recoger, "Recoger" y cerrar; se va sola a los 9 s.
- [ ] Probar todo en un móvil de verdad (las pruebas de móvil han sido con marcos de 390 px en Chrome).

## Otros pendientes conocidos

- [ ] Probar avisos push y lo online con cuentas reales.
- [ ] Volver a bajar las imágenes de las Signature de Riftbound Radiant cuando TCGplayer las publique.
