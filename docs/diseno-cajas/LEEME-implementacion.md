# TCG Booster · Cajas de armas — entrega de diseño

Lienzo original: https://claude.ai/artifact/EBKrfPCBkrmmTc9RQxEpgm

Cada pantalla es un archivo `.dc.html` en `project/`: HTML + estilos en línea + una clase JS (`renderVals()` devuelve los datos que pinta la plantilla; `{{x}}` son huecos, `<sc-for>` es un bucle, `<sc-if>` un condicional, `<dc-import name="X">` monta el componente `X.dc.html`). Tómalos como referencia visual y de comportamiento, no como código para copiar tal cual.

## Qué pantalla es cada archivo

| Pantalla | Archivos | Dónde va en el repo |
|---|---|---|
| Página de una caja (3 estados: nueva, a medias, completa; evento ×2) | `Main` (móvil), `CajaEscritorio` + variantes `*Nueva`, `*Completa` | junto a `features/collection` |
| Ruleta de apertura + revelado por rareza | `RuletaMovil` (componente único, `modo` móvil/escritorio), `RuletaEscritorio`, `RuletaProbador` | `features/pack-opening` |
| Inventario con armas (vistas Objetos / Por expansión) | `InvArmasMovil`, `InvArmasEscritorio` (+ `*Exp`) | `features/inventory` |
| Inspección 2.5D | `Inspeccion` (`modo`, `objeto`), `InspeccionCuchillo`, `InspeccionEscritorio` | `shared/components` (vecino de `holo-card`) |
| Resumen tras abrir 10 | `ResumenDiez` (`modo`), `ResumenDiezEscritorio` | `features/pack-opening` |
| Componentes | `CajaArt` (arte de caja), `SkinCard` (tarjeta del contenido), `ArmaTile` (arma en rejilla, 63:88 como una carta) | `shared/components` |
| Tokens nuevos | `TokensCaja` | `src/styles.scss` |

`FundidaCard` (la carta) es el componente que ya existe en el sistema; aquí solo se usa para mezclar cartas y armas en la rejilla.

## Datos y reglas

- Rarezas: Grado militar `#5B9BFF` 79,92 % · Restringido `#A77BFF` 15,98 % · Clasificado `#F06FC8` 3,20 % · Encubierto `#FF5D5D` 0,64 % · ★ Excepcional `#F2C14E` 0,26 %. StatTrak™ `#FF9F43`, 10 %.
- Evento ×2 (interpretado como: si sale Grado militar se tira otra vez una vez): 63,87 / 28,75 / 5,76 / 1,15 / 0,47 %.
- Desgaste (float): RF 0,00–0,07 · CN 0,07–0,15 · AD 0,15–0,38 · BD 0,38–0,45 · DP 0,45–1,00.
- Polvo por rareza (provisional): 10 / 40 / 120 / 400 / 2.500. Coste caja 250.
- Nombres de skins, cajas, fechas y cifras son de relleno.

## Notas de implementación

- **Ruleta**: 60 objetos, ganador en el índice 52. La tira se mueve con UNA transición CSS de `transform` (6,3 s, `cubic-bezier(.05,.75,.12,1)`); el 45 % de las veces se para en el borde y avanza 0,7 s más. Los tics se precalculan invirtiendo la curva bezier (función `sampler` en `RuletaMovil`) y se programan con `setTimeout`: ahí va el audio. Secuencia de fases: idle → opening (1,3 s) → spin → land (0,95 s) → pause (solo ★, 1,7 s) → reveal. «Saltar» y `prefers-reduced-motion` van directos a reveal.
- **Inspección**: solo necesita la `<img>` de la skin (PNG/SVG con fondo transparente). Transform: `translate(pan) scale(zoom) translateZ(-R) rotateY(ry) rotateX(rx) translateZ(R)` con R = 35 % del ancho (giro en arco). Grosor = 3 copias oscuras con `translateZ(-2/-4,5/-7px)`. Brillo y barrido usan `mask-image` con la misma imagen. Pointer Events (1 dedo gira; 2 pellizcan; con zoom >1 arrastrar desplaza), rueda, doble clic y teclado (flechas, +/-, 0). Límites: ry ±70°, rx ±28°, zoom 1–3,5.
- **Accesibilidad**: botones reales, `aria-label` en iconos, contraste ≥4,5:1, todo respeta reducir movimiento.

## assets/

`ak-tormenta-aurea.svg` y `karambit-aurora.svg`: imágenes de ejemplo para la inspección.
