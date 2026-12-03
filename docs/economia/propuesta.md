# Economía del polvo: estado y propuesta (03-12-2026)

Datos: producción (solo lectura, 10 jugadores, 28-11 → 03-12) y `npx tsx scripts/audit-economy.ts`
(1.084 expansiones de 33 juegos; detalle en `auditoria.md`, el `.json` se regenera con el script).

## 1. Cómo se usa hoy

| | |
|---|---|
| Sobres abiertos | ~39.000 (unos 7.800 al día entre todos) |
| Repetidas convertidas en polvo | 311.000 copias (8 de 10 jugadores lo hacen) |
| Polvo guardado | 818.000 en total · mediana 60.000 · máximo 328.000 |
| Cartas compradas con polvo | **234** (7 jugadores) |
| Mercadillo | 132 anuncios, **16 vendidos** (~144.000 de polvo); 39 retirados |
| Cambios | 6 propuestos, 5 aceptados |

Conclusión: el polvo **se acumula y apenas se gasta**. Se convierte mucho, se compra poco (las cartas buenas cuestan
60.000-100.000 y casi nadie llega) y el mercadillo mueve poco. Dos jugadores tienen 0-650 de polvo porque nunca
convierten (no saben o no les compensa).

## 2. El problema de los precios

Hoy el precio depende solo del color (tier): toda dorada cuesta 100.000 y da 300 al convertirla. Pero lo difícil que
es sacar una carta concreta cambia muchísimo entre expansiones:

| Tier | Precio hoy | Sobres para UNA carta concreta: p10 · mediana · p90 · máx |
|---|---:|---|
| Ultra (rosa) | 4.000 | 41 · 130 · 636 · 19.426 |
| Ilustración (naranja) | 8.000 | 82 · 458 · 3.371 · 57.113 |
| Especial (blanca) | 60.000 | 108 · 1.554 · 17.127 · 392.215 |
| Hiper (dorada) | 100.000 | 284 · 603 · 29.192 · 829.587 |

Ejemplo: la God Rare de Dragon Ball Masters (*History of Z*) sale 1 de cada 23.059 sobres y vale lo mismo que una
dorada de Dragon Ball Fusion World que sale 1 de cada 1.502. Y una repetida de la God Rare da 300 de polvo.

## 3. ¿Tocar probabilidades o precios? → **Precios**

Las probabilidades salen de las tasas reales de cada juego (`docs/arquitectura/sobres.md`): igualarlas haría que
todas las expansiones se sintieran iguales y quitaría la gracia de las difíciles. Mejor dejarlas y que **el valor
siga a la dificultad**:

- **Valor V** de una carta = cada cuántos sobres sale esa carta concreta en su expansión (lo calcula el script).
- **Fabricar** = 1,5 × el polvo que ganarías abriendo los V sobres que tardarías de media en sacarla, con mínimo por
  color (una dorada nunca baja de 40.000). Primero fue el 60 %, pero con 500-900 sobres al día por jugador una dorada
  difícil costaba un día de polvo y las colecciones se acabarían enseguida (03-12-2026).
- **Convertir una repetida**: cada expansión da **el mismo polvo por sobre** (55 de media si conviertes todo) y se
  reparte según la dificultad: copia = 55 × V / cartas de la expansión. Con «V / 4» (primera versión) el polvo por
  sobre crecía con el tamaño de la expansión (Star Wars Homeworlds 185, One Piece Heroines 23): todo el mundo haría
  polvo en las grandes y abandonaría las demás. Ahora ninguna compensa más que otra para el polvo; sacar repetida una
  carta difícil sigue siendo un premio (la God Rare da ~6.700).
- El mercadillo sugiere la mitad de fabricar, como ahora.

| Ejemplo | Sale 1 de cada | Fabricar hoy → propuesta | Convertir hoy → propuesta |
|---|---:|---:|---:|
| DB Masters · God Rare | 23.059 | 100.000 → **760.000** | 300 → **6.746** |
| DB Masters · Secret Rare | 5.135 | 60.000 → 140.000 | 200 → 1.284 |
| DB Fusion World · Super Alternate Art | 1.502 | 100.000 → 37.000 | 300 → 376 |
| Pokémon Surging Sparks · Special Illustration | 580 | 60.000 → 22.000 | 200 → 145 |
| One Piece Romance Dawn · Secret Alternate Art | 750 | 100.000 → 17.000 | 300 → 188 |
| Magic Bloomburrow · Mythic Variant | 2.285 | 60.000 → 140.000 | 200 → 571 |
| Pokémon Surging Sparks · Double Rare | 108 | 4.000 → 4.100 | 50 → 27 |

Efecto: las doradas «fáciles» bajan (se compran más: el polvo se usa) y las de verdad difíciles suben (siguen siendo
un logro). El polvo por sobre queda igual que ahora de media (55) y ya no depende de la expansión. Las cifras de la tabla son
de la primera versión; las vigentes, en `src/assets/data/card-values.json`.

## 4. Colores (tiers) por expansión

Recalcular el color de cada expansión según la dificultad sale mal: una «Hyper Rare» de Pokémon acabaría blanca y una
«Manga Rare» de One Piece naranja, y los nombres de rareza dejarían de significar lo mismo. Propuesta: **corregir el
mapa de rarezas de cada juego** donde hay 3+ rarezas altas amontonadas en el mismo color o ninguna blanca/dorada
(147 expansiones, casi todas por unas pocas reglas):

- Union Arena: `SR*`/`SR**`/`SR***`/`AP*` todas rosas → escalonarlas hasta blanca y dorada.
- Yu-Gi-Oh! antiguo: `Ultimate Rare` → blanca.
- Pokémon HGSS/Celebrations: `LEGEND`, `Rare Prime`, `Rare Holo VMAX`… → naranja/blanca.
- Resto de la lista en `auditoria.md` → "Expansiones con avisos".

## 5. Lo que va después (con esto decidido)

1. Tabla `card_values` (por expansión y rareza: fabricar y convertir), generada por el script; el cliente y las
   funciones SQL (`craft_cost`, `dust_value`, `dust_duplicates`, sugerido del mercadillo) leen de ahí. Migración con
   permiso.
2. Precios de la tienda en «sobres de polvo» (p. ej. premium = 30 sobres de polvo de su expansión) y Pase Élite.
3. Pase nuevo (nivel 100, 2 semanas) con premios de polvo acordes.
