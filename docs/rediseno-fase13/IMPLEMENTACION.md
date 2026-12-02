# TCG Booster · Fase 13: Mercadillo y Perfil de un amigo

> Traspaso para la conversación que implementa. Lienzo con los prototipos: https://claude.ai/artifact/XAU53dPGxwQqkfLbCurgoa (páginas «Mercadillo» y «Perfil de amigo»).
> Mismas reglas que la fase 12 (interfaz neutra, color solo para rarezas, Angular + SCSS sin librerías, 390 y 1440, reducir movimiento, ≥ 44 px, textos en español de España). Reutiliza las piezas de la fase 12; las nuevas están marcadas abajo.

## Prompt para arrancar

```
Vamos con la fase 13 del rediseño de TCG Booster: Mercadillo y Perfil de un amigo.
Lee entero `docs/rediseno-fase13/IMPLEMENTACION.md` y los prototipos de `docs/rediseno-fase13/referencia/`.
Empieza por la fase 13.0 (mapa de lo que existe y huecos de datos) y para. Después, fase a fase:
implementa, compila, prueba a 390 y 1440, commit `rediseno: fase 13.N – <nombre>`, resumen corto y espera mi OK.
```

## Plan

**13.0 · Mapa (sin código).** Servicios de anuncios (crear, retirar, cambiar precio, comprar atómico, push), polvo, repetidas, «te falta / la tienes ×N» por carta, precio sugerido, precio Cardmarket, perfil de amigo, listas «te puede dar / le puedes dar», cambios pendientes con ese amigo. Datos que quizá falten: cambiar el precio de un anuncio, «chollo» (mediana por rareza), «vendidas este mes», «llegas tarde» con quién se la llevó, comparativa de % por expansión entre dos usuarios, mejores tiradas recientes de un amigo. Propón endpoint mínimo u oculta el bloque.

**13.1 · Piezas nuevas.** `listing-card` + `flag` (Te falta / La tienes ×N / Tu anuncio / Chollo), `price-button` (comprar / te faltan N / editar), `dust-box`, `market-shelf`, `pick-card` con selección, `group-header` plegable, `mesa-row`, `trade-mesa` vertical, `trade-tray` móvil, animación `fly` (carta a Inventario). Ver `tcg-prototipo.css`, sección «fase 13».

**13.2 · Mercadillo.** Cabecera, estante destacado, filtros y orden (URL con query params), escaparate, confirmación de compra, «¡Comprada!», «Llegas tarde» (respuesta 409 del backend), Mis anuncios, Vender una repetida, estados.

**13.3 · Perfil de un amigo.** Cabecera y aviso de cambio pendiente, pestañas, modo cambio con mesa fija (ordenador) / bandeja + hoja (móvil), mesa persistida en local por amigo, envío reutilizando el servicio de proponer cambio, Su colección, estados.

**13.4 · Repaso.** Foco y teclado (seleccionar cartas con Espacio, `aria-pressed`), reducir movimiento, rendimiento con 300+ cartas (grupos plegados + virtualización si hace falta), capturas 390/1440 contra el lienzo.

## Especificación


### Social → Mercadillo

De lista plana a escaparate: las cartas se ven como cartas, lo que te falta salta a la vista y comprar es un toque con confirmación corta. En el prototipo: pulsa el precio de Mew ex, «Mis anuncios», «Vender una repetida» o filtra por «Solo las que me faltan».

**Estructura**

- **Cabecera**: eyebrow Social, título, `dust-box` (polvo en JetBrains Mono 20 px, `--dust`, borde dust 25 %), «Mis anuncios» (ghost + `cnt`) y «Vender una repetida» (perla). Móvil: título + polvo en una fila, los dos botones al 50 %.
- **Estante destacado** (`market-shelf`): segmento Te faltan y están a la venta · Chollos · Recién puestas, con contador; fila horizontal de cartas de 118 px (98 en móvil) con avatar del vendedor y precio. Se oculta la pestaña que esté vacía.
- **Barra de filtros**: buscador por nombre (280 px), desplegables Juego / Expansión / Rareza, chips «Solo las que me faltan» y «Holo inverso», orden a la derecha (Recientes · Precio ↑ · Precio ↓ · Rareza · Chollos). En móvil: buscador + botón «Filtros (n)» que abre una hoja, y chips rápidos debajo.
- **Escaparate**: rejilla de 6 columnas (gap 26/18) en ordenador y 2 en móvil.

**Componente `listing-card`**

- Carta (`card` de la fase 12, con holo y holo inverso) + `flag` arriba a la izquierda: **Te falta** (perla, lo más visible), **La tienes ×N** (oscuro, texto dim) o **Tu anuncio** (borde perla). `Chollo` arriba a la derecha en `--dust` sobre oscuro.
- Debajo: nombre (13,5 semibold, 1 línea), `rarity-pill` + expansión, vendedor (avatar 20 px) · hace cuánto.
- `price-button` a todo el ancho, 40 px (44 en móvil): perla con icono de polvo si te llega; ghost «Te faltan 350» si no; «1.400 · Editar» si es tuyo.
- Chollo = precio en polvo ≤ 60 % de la mediana de su rareza en el mercadillo, o del precio en € convertido. Calcular en servidor.

**Comprar**

- Confirmación: diálogo 720 (escenario con color de rareza + datos) o hoja en móvil. Filas: Precio · Tu polvo · Te quedan · Cardmarket (referencia). Botón «Comprar por ✦ 1.200»; si no llega, «Te faltan 350 de polvo» + enlace a convertir repetidas. «Ver ficha» reutiliza la ficha de carta con esta barra abajo.
- **¡Comprada!** (1,7 s): la carta salta y vuela a Inventario (`fly`, 950 ms, escala 0,14), sello «¡Comprada!» a los 0,5 s; después el anuncio sale de la rejilla, baja el polvo y toast.
- **Llegas tarde**: carta apagada (`gone`), «nora se la ha llevado… No se te ha cobrado nada» y enlace a otras copias a la venta.

**Mis anuncios y vender**

- Mis anuncios: resumen (nº, suma, vendido este mes), filas con miniatura, precio editable (campo con polvo, 16 px) y «Retirar» (`btn-d`). La copia vuelve a la colección.
- Vender: izquierda, tus repetidas (buscador, chips «Más valiosas / juego / Ultra o mejor», rejilla 4 col con `×N` y selección perla `pick.sel`); derecha, precio: sugerido (½ de fabricarla), coste de fabricar, Cardmarket, quién la vende ya y desde cuánto, campo grande y atajos Rápido −20 % / Sugerido / +20 %.

**Estados**

- Cargando: skeleton del estante + cartas. Vacío: «Nadie vende nada ahora mismo · Pon tú la primera». Sin resultados: «Nada con estos filtros» + «Quitar filtros». Error con Reintentar. Sin polvo: los botones de precio lo dicen.

**Reutiliza de la fase 12**

- `card` + holo, `card-spread` (vacío), `rarity-pill`, `cnt`, chips, segmentado, desplegables, hojas/diálogos con foco atrapado, `skeleton`, `toast`, sello de «¡Trato hecho!» (aquí «¡Comprada!»), escenario de la ficha.
- Tokens: precio en polvo siempre `--dust` + icono; € de referencia `--price`; todo lo demás neutro.

### Perfil de un amigo

El perfil gira alrededor de proponer un cambio: dos listas filtrables agrupadas por expansión y una mesa que se va llenando y siempre está a la vista. En el prototipo toca cartas de «Te puede dar» y «Le puedes dar» y mira cómo cambian la mesa y el balance.

**Estructura**

- **Cabecera compacta**: volver, avatar 72 px con anillo del pase (oro), nombre Unbounded 30, badges «Nivel 28 del pase» (oro) y «31 medallas», línea de puntos · completas · juegos · puesto, y acciones **Retar a un duelo** (ghost, abre la hoja de Duelos ya existente con el amigo fijo) y **Proponer cambio** (perla, lleva a la pestaña Cambiar). Móvil: avatar 56 y dos botones al 50 %.
- **Aviso de cambio pendiente** (`tile hl`): «nora te ha propuesto un cambio: 3 cartas por tu Mew ex» → Responder (va a Cambios). Si la propuesta es tuya: «Esperando su respuesta».
- **Pestañas**: Cambiar (por defecto) · Su colección. Subrayado perla 2 px.

**Modo cambio**

- Ordenador: rejilla `1fr | 360px`, la mesa `position: sticky; top: 16px`. Móvil: lista a pantalla completa + `trade-tray` flotante sobre las pestañas que abre la mesa como hoja.
- Barra: segmento **Te puede dar 37 / Le puedes dar 12**, buscador por nombre, desplegables Expansión y Rareza, orden (Rareza · Valor · Nombre).
- **Agrupado por expansión** (`group-header` 44 px: chevron, nombre, nº, juego y tu % en esa expansión), plegable; muestra 6 cartas (una fila) y «Ver N más». Nunca una rejilla infinita: con muchas expansiones, las de abajo plegadas.
- `pick-card`: carta + `×N` (copias del otro) + nombre + rareza + valor. Seleccionada: anillo perla 3 px con halo y `selmark` ✓.

**Componente `trade-mesa`**

- Es la misma mesa de Cambios en vertical: Recibes (filas `mesa-row` 48 px con miniatura, nombre, rareza, valor y quitar ×) → `trade-balance` → Das → botón.
- Vacía: huecos discontinuos «Elige en Te puede dar» / «Elige en Le puedes dar». Regalo (solo das) permitido: «Es un regalo: también se puede».
- Pasado 2×: marcador `--danger`, texto `--danger-text` «Pides más del doble de lo que das» y botón deshabilitado «Equilibra el cambio para enviarlo».
- Enviada: la mesa pasa a «Esperando a nora» con los dos abanicos y «Cancelar propuesta»; también aparece en Cambios → Esperando a tus amigos.
- Móvil: `trade-tray` 60 px (mini abanico, «Recibes 2 · Das 1», balance de 6 px, «Ver mesa») y hoja con la mesa completa.

**Su colección**

- Vitrina Top 9 en una fila (3 × 3 en móvil), las fundidas en oro, huecos rayados.
- Expansiones comparadas: dos barras finas por fila, tú en `--text`, nora en `--text-faint`, con «tú 80 % · nora 45 %» en mono. Sin colores nuevos.
- Sus mejores tiradas recientes: carta + rareza + cuándo.

**Estados**

- Cargando: skeleton de cabecera, cartas y mesa. «No existe «nroa»» con enlace a tus amigos. «nora no tiene repetidas que te falten» → botón a «Le puedes dar». Error con Reintentar (la mesa se conserva en local).

**Reutiliza de la fase 12**

- `card-spread`, `trade-balance` (mismo cálculo: pedido / dado, tope 2×), mesa de intercambio, hoja «Retar a un amigo», `meter`, anillo del avatar, `rarity-pill`, segmentado, desplegables, skeletons, toasts.
- Valores en polvo ✦ en mono `--text-dim` (no son precios: no van en `--price`).
