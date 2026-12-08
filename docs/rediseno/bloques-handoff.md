# Bloques · TCG Booster: traspaso de diseño a desarrollo

> **Cómo se ha adaptado a la app (08-12-2026):** los tokens del diseño se mapean a los de «Bóveda nocturna» que ya
> existen (`--ink-*` → `--bg*`, `--pearl*` → `--text*`/`--accent`, `--line-*` → `--border*`, rarezas → `--tier-*`);
> solo se añaden `--fit`, `--fit-fill` y `--line-dash` en `src/styles.scss`. Fuentes autoalojadas (no Google Fonts).
> La barra de pestañas es la de la app, no la del diseño. En la app se llama **LEGO**. Hecho: **Montarlo yo** y
> **Ver montaje** (`/montar/<set>`), ficha bloqueada, la bolsa cerrada (rejilla, sobre y revelado) y la **Vitrina**
> (`/vitrina`, página propia del menú lateral). Falta: revelado con piezas cayendo, inventario de bolsas y minifiguras.

Diseño completo en Claude Design: https://claude.ai/artifact/AQvCUJnYUvgyWF2438mZyo
(23 pantallas + 1 componente. Los archivos fuente `.dc.html` van en la carpeta `diseno/` de este paquete: valores exactos de espaciados, tamaños y textos.)

Proyecto: **TCG Booster**, PWA en **Angular 20**, móvil primero (390 px) y también ordenador (≥1280 px). Textos en español de España. Sistema visual **«Bóveda nocturna»**. La colección se llama **«Bloques»**: nunca usar la marca ni el logo de LEGO.

Base técnica ya probada en `/bloques` (08-12-2026): el set se pinta en 3D con **three.js** a partir de modelos **LDraw** (piezas abiertas, CC BY 2.0) y se monta paso a paso como su manual; las piezas de cada paso caen desde arriba.

> Nota: en el diseño el 3D está dibujado con un componente isométrico en SVG (`diseno/Iso.dc.html`) solo para enseñar siluetas, pieza en la mano y giro. **En la app va el `<canvas>` de three.js.** No portar `Iso.dc.html`.

---

## 1. Tokens

### Color (UI neutra en tinta y perla; el color es solo para rarezas)

```css
:root {
  /* Tinta */
  --ink-0: #07080B;   /* fondo de página / revelado */
  --ink-1: #0E1015;   /* fondo de app */
  --ink-2: #161920;   /* superficie (tarjetas, bandeja, hojas) */
  --ink-3: #1F232C;   /* elevada (tarjeta de pieza) */
  --line-1: #22262F;  /* separadores suaves */
  --line-2: #2B303B;  /* bordes */
  --line-3: #3A3F4B;  /* borde de botón secundario */
  --line-dash: #4A505D; /* huecos / "te falta" (borde discontinuo) */

  /* Perla (texto) */
  --pearl: #ECE8E1;    /* texto principal y botón primario */
  --pearl-2: #B9B6B0;  /* texto secundario */
  --pearl-3: #A3A6AE;  /* etiquetas */
  --pearl-4: #8E9099;  /* deshabilitado / marcas */

  /* Funcional (solo Montar): silueta activa y marca de "sentido correcto" */
  --fit: #FFD84A;
  --fit-fill: rgba(255,216,74,0.16);

  /* Rarezas (lo único con color) */
  --r-comun: #9BA3AE;
  --r-poco-comun: #3DD68C;
  --r-rara: #4C9BFF;      /* texto sobre oscuro: #8EC0FF; sobre perla: #2F7FE8 */
  --r-holo: #A77BFF;      /* texto sobre oscuro: #C9B3FF */
  --r-ultra: #FF8A3D;
  --r-ilustracion: #FF6FB1;
  --r-especial: #F4F1EA;
  --r-hiper: #E8C15A;
}
```

- Contraste: todo el texto cumple ≥4,5:1 sobre `--ink-1`/`--ink-2` (`--pearl-3` ≈ 7:1, `--pearl-4` ≈ 5,5:1).
- Chip de rareza: borde y punto del color de la rareza; texto en la variante clara (`#8EC0FF`, `#7BE6B0`, `#C9B3FF`…). Sobre fondo perla, la variante oscura.
- `--fit` está cerca de híper (`#E8C15A`): si confunde, separarlo más (pendiente de decidir).

### Tipografía

| Uso | Fuente | Tamaños usados |
|---|---|---|
| Títulos, nombres de set, cifras grandes de celebración | **Unbounded** 700/800, `letter-spacing: -0.01em` | 40 (¡Montado!), 36 (ficha ordenador), 26–28 (h1), 22, 19, 15–17 (cabeceras), 14 |
| Texto, botones | **Inter** 400/500/600/700 | 15 (botones), 14, 13 (secundario), 12 (etiquetas), 11 (tab bar) |
| Números (piezas, pasos, tiempos, ×N, 2/4) | **JetBrains Mono** 500/700, `font-variant-numeric: tabular-nums` | 22 (récord), 15–17 (cronómetro), 13, 12 |

Google Fonts: `family=Unbounded:wght@500;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700`

### Forma y medidas

- Radios: 999 (chips), 22–28 (paneles y escenario), 16–20 (tarjetas), 14 (botones), 12 (botón de icono pequeño), 8 (pips de bolsa).
- Botones: **mínimo 44 px** de alto. Primario 48–56 px.
- Foco: `outline: 2px solid var(--pearl); outline-offset: 3px` en botones, enlaces e inputs.
- Sombras: solo en elementos que flotan (pieza en la mano, panel de giro, sello, carta). Nada de degradados de relleno salvo el foco radial del escenario.
- Fondo del escenario 3D: `radial-gradient(ellipse 70% 55% at 50% 55%, #1A1E27 0%, #0E1015 75%)`.

---

## 2. Componentes

| Componente | Especificación |
|---|---|
| **Botón primario** | fondo `--pearl`, texto `--ink-1` 700, 48–56 px, radio 14–16 |
| **Botón secundario** | fondo `--ink-2`, borde 1 px `--line-3`, texto `--pearl` 600 |
| **Botón de icono** | 44×44, radio 14, fondo `--ink-2`, borde `--line-2`; siempre con `aria-label` |
| **Botón deshabilitado/bloqueado** | borde discontinuo `--line-dash`, texto `--pearl-2`, icono de candado, `disabled` + `aria-describedby` con el motivo |
| **Chip de rareza** | 28 px, radio 999, borde 1 px del color de rareza, punto 8 px + etiqueta |
| **Badge ×N** | mono 12, fondo `--ink-1`, borde `--line-2`, radio 999, esquina superior derecha de la tarjeta |
| **Tarjeta de pieza (bandeja)** | fondo `--ink-3`, borde `--line-2`, radio 16; miniatura 3D ~96×78 + medida en mono («2×4») + color («azul»). Estados: normal · **en la mano** (borde 1,5 px discontinuo `--fit`, fondo `--fit` al 6 %, miniatura al 40 %, texto «en la mano» en `--fit`) · **puesta** (fondo transparente, borde discontinuo, miniatura al 35 %, check en perla, `disabled`) |
| **Bolsa (miniatura)** | rectángulo con línea de cierre discontinua arriba, círculo perla con el número (Unbounded 800). Tengo: relleno perla al 10 %. Falta: solo borde discontinuo `--line-dash`, número en `--pearl-4`, texto «Te falta» |
| **Pips de bolsas** | 4 casillas iguales; tengo = perla con número oscuro; nueva = además anillo doble; falta = discontinua |
| **Barra de pasos** | N segmentos iguales (grid), 4–6 px, separación 3 px. Hecho `--pearl`, actual = relleno parcial perla sobre `#4A505D`, pendiente `--line-2` |
| **Balda** | listón de 14 px `linear-gradient(180deg,#30343F,#1C1F27)` + sombra `0 10px 18px rgba(0,0,0,.5)`; los sets se apoyan encima |
| **Silueta de hueco (set que falta)** | el modelo pintado en tinta (`#1A1D24` arriba, `#14161C` lados, borde `#2E323C`) + chip mono «2/4» con las bolsas que llevas |
| **Tab bar (móvil)** | 84 px (56 + zona segura), 5 pestañas: Inicio, Sobres, Vitrina, Inventario, Muro. Activa en perla, resto `--pearl-3`; `aria-current="page"` |

---

## 3. Pantallas (archivo de diseño → qué es)

### Montarlo yo — la más importante

| Archivo | Estado |
|---|---|
| `Main.dc.html` | Paso en curso (sin pieza en la mano) |
| `Montar-arrastrar.dc.html` | Pieza en la mano |
| `Montar-girar.dc.html` | Pieza sobre su hueco: girar |
| `Montar-encaja.dc.html` | Acierto |
| `Montar-fallo.dc.html` | Fallo + ayuda «¿Dónde va?» activa |
| `Montar-fin.dc.html` | Celebración «¡Montado!» |
| `Ver-montaje.dc.html` | Modo Ver montaje (se monta solo) |
| `Montar-ordenador.dc.html` | Ordenador (estado: girar) |

**Estructura móvil (390×844):**
1. Cabecera 60 px: salir · «Camión radar» + «Montarlo yo · Paso 5 de 14» · cronómetro (`role="timer"`, mono) · más opciones.
2. Barra de pasos + «15 de 61 piezas» · «Récord 4:32».
3. **Escenario 3D** (`<canvas>`, `flex: 1`, `touch-action: none`). Encima, solo en las esquinas: recolocar cámara (arriba izquierda), «¿Dónde va?» (arriba derecha), chip «Se guarda solo con cada pieza» (abajo izquierda). **Nada tapa el centro del modelo.**
4. **Bandeja fija** de 300 px (radio superior 24, fondo `--ink-2`): asa, «Piezas del paso 5» + «0 de 4 puestas», botón «Ver montaje», rejilla de 3 tarjetas de pieza y pista inferior («Arrastra una pieza hasta su silueta»). Siempre visible y por debajo del escenario.

**Ordenador (1440):** escenario a la izquierda (`flex: 999 1 560px`), panel lateral de 380–420 px con: paso y progreso, bandeja de piezas (rejilla de 3), atajos y anterior/siguiente. Selector «Montarlo yo / Ver montaje» en la cabecera. Cronómetro y «Se guarda solo» también en la cabecera.

**Comportamiento:**
- Siluetas del paso: contorno discontinuo perla al 62 % con relleno al 5 %. Al **coger** una pieza, las siluetas donde va esa pieza pasan a `--fit` (contorno 1,6 px discontinuo + relleno `--fit-fill`).
- **En la mano:** la pieza se ve en 3D siguiendo al dedo a la altura de su hueco, con sombra, y **sale girada**. Etiqueta perla «En la mano · 1×6».
- **Sobre su hueco:** se queda flotando encima. Aparece abajo en el escenario el **panel de giro** (80 px, radio 22, fondo `rgba(22,25,32,.95)`):
  - ⟲ y ⟳ de 52 px (girar 15°) · en ordenador con teclas **Q / E** dentro del botón.
  - En el centro, una **rueda** que se arrastra a los lados: marcas cada 15° (cada 16 px), más largas cada 45°; marca fija perla en el centro; la marca del **sentido correcto en `--fit`** con una franja de ±14° alrededor. Arriba, la lectura («−30°») y un icono cenital: rectángulo discontinuo amarillo (sentido) y rectángulo perla girado (pieza). Se entiende sin texto: llevar lo amarillo al centro.
  - Accesible: `<input type="range" min="-180" max="180" step="15">` con `aria-label` encima de la rueda.
  - Margen de acierto **±14°**. Piezas simétricas: valen en cualquiera de sus sentidos.
- **Acierto:** encaja con rebote + vibración (`navigator.vibrate`); la pieza recién puesta con contorno `--fit` un instante; aviso perla «¡Encaja! +1» con icono de vibración (`role="status"`). La tarjeta pasa a «puesta» o baja su ×N.
- **Fallo:** si la sueltas lejos tiembla (líneas de vibración) y vuelve a la bandeja por un arco discontinuo; aviso «Ahí no va · vuelve a la bandeja».
- **¿Dónde va?:** botón conmutado (`aria-pressed`, fondo perla al activarse); ilumina la silueta en `--fit` con una etiqueta «Aquí va» y una flecha. Se apaga al poner la pieza. Atajo H.
- Al completar un paso, **pasa solo al siguiente**.
- **Se guarda solo con cada pieza.** Puedes salir a medias.
- Atajos de ordenador: Q/E girar 15°, H ayuda, Esc devuelve la pieza a la bandeja, arrastrar el fondo gira la cámara.
- **Celebración:** modelo completo girando, sello circular «MONTADO · CAMIÓN RADAR» con check y tiempo, «¡Montado!» (Unbounded 40/800), «61 piezas en 4:32» (mono 18), tarjetas «Récord nuevo 4:32» (borde perla) y «Récord anterior 5:10», «Va directo a tu estantería de Espacio», botones «Compartir en el muro» (primario), «Ver en la estantería», «Montarlo otra vez». Récord por set.
- **Ver montaje:** sin cronómetro; la pieza del paso cae desde arriba con estela; abajo: «Paso 9 de 14 · Torre del radar · 2 piezas», botón «Montarlo yo», barra de pasos arrastrable (`input range` 1–14), velocidad «1×», anterior / reproducir-pausa (72 px, perla) / siguiente, cámara automática conmutada y «En este paso» con miniaturas ×N.

### Revelado del sobre

| Archivo | Estado |
|---|---|
| `Revelado-cerrada.dc.html` | Bolsa cerrada: plástico translúcido (relleno perla al 7 %, borde al 38 %), cierres dentados arriba y abajo, reflejos diagonales, piezas borrosas dentro, etiqueta impresa perla con el número grande, «Camión radar», «Bolsa 2 de 4», «BLOQUES · ESPACIO» y la rareza del set. Brillo exterior del color de la rareza. Línea de rasgado discontinua con muescas. «Desliza por la línea para rasgarla» / «O toca la bolsa dos veces». Cabecera «Sobre de Espacio · 1 de 3 objetos» + «Abrir todo» |
| `Revelado-piezas.dc.html` | Rasgada: tira de cierre saliendo girada, piezas cayendo; «Bolsa 2 de 4 · Camión radar» + chip de rareza; «+14 piezas a tu colección»; rejilla de 4 columnas de piezas con ×N; progreso del set con pips (la nueva marcada «nueva») y «Te faltan 2 bolsas para montarlo»; «Siguiente» |
| `Revelado-minifigura.dc.html` | Minifigura como carta especial 290×420: borde 2 px del color de su rareza, halo del mismo color, brillo holo diagonal, figura 3D girable, nombre, «4 de 12 del tema · Nueva». «Ponerla en la vitrina» / «Terminar el sobre» |
| `Revelado-ordenador.dc.html` | Bolsa abierta y carta de minifigura lado a lado |

### Ficha del set

| Archivo | Estado |
|---|---|
| `Ficha-bloqueada.dc.html` | 3D quieto (selector Imagen / 3D), chip de rareza, título, «Espacio · año · rara por tamaño», piezas/pasos/bolsas, «Tus bolsas 2/4» con las que faltan, aviso de dónde salen y barra inferior fija con **Montar bloqueado: candado + «Te faltan 2 bolsas»** y Ver montaje bloqueado |
| `Ficha-a-medias.dc.html` | 4/4 bolsas; 3D a medio montar con las siluetas del paso; tarjeta «Tienes este set a medias · 15 de 61 · Paso 5 de 14 · guardado hace 2 h» + «Empezar de cero»; barra fija «Seguir montando» + Ver montaje |
| `Ficha-ordenador.dc.html` | Lista para montar: «Ya puedes montarlo» + Montar / Ver montaje |

### Portada (`Portada.dc.html`)
Tarjeta destacada con borde perla «Tienes este set a medias · Camión radar · 15 de 61 · Seguir montando» con miniatura 3D a medias; tarjeta «Sobre de Espacio» + «Abrir sobre»; «Tus temas» (3/8 montados…); tab bar.

### Vitrina / estantería

| Archivo | Estado |
|---|---|
| `Vitrina-movil.dc.html` | Baldas por tema que se deslizan en horizontal (`touch-action: pan-x`): montado (3D + rareza), **a medias** (3D parcial + barra + «15/61 · Seguir»), **falta** (silueta + «1/3 bolsas»); balda fina de minifiguras (las que faltan, en silueta) |
| `Vitrina-detalle.dc.html` | Ver en grande: 3D girable y con zoom (+ / − / recolocar), «Arrastra para girar · pellizca para acercar», hoja inferior con rareza, piezas, récord, fecha, «Montar otra vez» / «Compartir» |
| `Vitrina-ordenador.dc.html` | Vitrina grande con cristal, baldas por tema en rejilla `auto-fill minmax(170px,1fr)`, panel lateral con el seleccionado en grande |

### Inventario (`Inventario-movil.dc.html`, `Inventario-ordenador.dc.html`)
Selector Bolsas / Minifiguras con recuento; filtros por **tema** y **rareza** (chips con punto en móvil; casillas en un lateral en ordenador, con recuentos); orden «Más cerca de montar»; rejilla de tarjetas de bolsa: miniatura, set, «Bolsa N de M · tema», rareza, «Set 2/4» + barra, ×N si está repetida.

### Estados (`Estados.dc.html`)
Cargando, vacío y error para Revelado, Montarlo yo, Vitrina, Inventario y Ficha. Regla: qué pasa, qué **no** se ha perdido y una sola acción. Esqueletos con pulso suave. Errores con `role="alert"` y cargas con `role="status"`. Textos clave:
- «No se pudo abrir el sobre. No has perdido nada: el sobre sigue sin abrir en tu cuenta.»
- «Cargando piezas 3D · 38 de 61 · Tu progreso ya está a salvo»
- «Tu navegador no puede mostrar el 3D. Activa la aceleración por hardware o prueba con otro navegador. Lo que llevas montado sigue guardado.»
- «Tu vitrina está vacía. Junta todas las bolsas de un set, móntalo y aparecerá aquí.»
- «Ninguna bolsa con estos filtros» + «Quitar filtros»
- «No se pudo cargar el modelo 3D» + «Ver imagen» / «Reintentar»

---

## 4. Reglas que no se pueden saltar

- El 3D vive en un `<canvas>`; los controles van encima (en las esquinas o en el borde inferior del escenario) o debajo, **sin tapar el modelo**.
- El escenario lleva `touch-action: none` para que girar o arrastrar no choque con el scroll de la página.
- Texto ≥4,5:1, botones ≥44 px, foco visible, `aria-label` en los botones de solo icono, controles reales (`button`, `a`, `input`, `label`).
- El color se reserva a las rarezas; la única excepción funcional es `--fit` dentro de Montar.
- Nada de estados de color solo por tono: hecho/falta se distinguen también por relleno o borde discontinuo.
- Funciona en el móvil: pensado primero a 390 px.

## 5. Datos de ejemplo (sustituir por los reales)

Camión radar: 61 piezas, 14 pasos, 4 bolsas, rara, récord 4:32 (antes 5:10), a medias en 15/61 · paso 5. Otros nombres de set (Cohete de carga, Caza estelar, Lanzadera, Estación de radar, Torre de vigía, Puerta del castillo, Carro de asedio, Barco de vigía), años, recuentos por tema y minifiguras (Astronauta de la base, holo, 4 de 12) son **inventados** para el diseño.

## 6. Pendiente de decidir

- Separar más `--fit` del dorado de híper si se confunden.
- Animaciones concretas: caída de piezas, rebote al encajar, rasgado de la bolsa y aparición del sello (el diseño marca el estado final; falta curva y duración).
- Contenido del «Compartir en el muro» (tarjeta con el modelo, el tiempo y el récord).
