# Fase 13.0 · Mapa de lo que existe y huecos de datos

Revisado el 02-12-2026 sobre la rama `claude/rediseno-v2-fase-4-social-ddc6a4` (fase 12 terminada).

## Mercadillo

| Necesita el diseño | Qué hay hoy | Estado |
| --- | --- | --- |
| Listar anuncios | `SocialExtrasService.listings()`: `market_listings` abiertos, 200 más recientes, con vendedor | ✅ (sube el límite o pagina con `fetchAllPages` si crece) |
| Datos de la carta del anuncio | `card` jsonb {name, rarity, tier, imageSmall, expansionName} + `game_id`, `expansion_id`, `reverse`, `created_at` | ✅ |
| Poner a la venta | RPC `list_card` (solo repetidas; saca 1 copia, normal antes que inversa) | ✅ |
| Comprar atómico | RPC `buy_listing` (bloquea fila, cobra, paga al vendedor, mete la carta) + push `market` | ✅ |
| «Llegas tarde» | `buy_listing` lanza `P0001` con hint `not_open` (no un 409) | ✅ como error; ❌ **quién se la llevó** |
| Retirar | RPC `cancel_listing` (la copia vuelve) | ✅ |
| **Cambiar el precio** | — | ❌ falta RPC |
| Polvo | `CollectionService.wallet().dust` | ✅ |
| Te falta / La tienes ×N | `CollectionService` (entradas locales por `cardId`) | ✅ en cliente |
| Precio sugerido | `CRAFT_COST[tier] / 2` (`card-detail.component.ts`) | ✅ |
| Coste de fabricar | `CRAFT_COST[tier]` (`core/economy/dust.ts`) | ✅ |
| Cardmarket (€) | `CardInfoService.prices(game, exp)` (ficheros por expansión, solo juegos con precios) | ✅ parcial (sin precio → se oculta la fila) |
| Tus repetidas para vender | `CollectionService` (count ≥ 2) | ✅ |
| Quién la vende ya y desde cuánto | sale de los mismos `listings()` filtrando por `cardId` | ✅ en cliente |
| **Chollo** (≤ 60 % de la mediana por rareza) | — | ⚠️ ver propuesta |
| **Vendido este mes** (Mis anuncios) | `market_listings` con `status='sold'` es legible (RLS: todo autenticado) | ✅ con una consulta nueva (`seller = yo`, `resolved_at` ≥ día 1) |
| Tiempo real | `social_realtime.sql` (sin aplicar) ya publica `market_listings` | ✅ tras el lanzamiento |

**Propuestas**
1. **Cambiar el precio**: migración nueva con `update_listing_price(p_id, p_price)` (solo el vendedor y si está `open`). Hasta
   aplicarla, «Editar» = retirar y volver a poner (o se oculta con `isMissingObject`, como el resto de funciones nuevas).
2. **Chollo**: calcularlo en el cliente con los anuncios abiertos que ya bajamos (mediana por tier, mínimo 3 anuncios en ese
   tier; si no, contra `CRAFT_COST/2`). El traspaso pide servidor, pero con ≤ 200 anuncios da lo mismo y no hace falta
   migración. Si el mercadillo crece, se pasa a una vista SQL.
3. **Llegas tarde con nombre**: en el error de `buy_listing` no viene el comprador; como la tabla es legible, tras el
   `not_open` se lee `buyer → profiles.username` del anuncio (una consulta). Sin migración.
4. **Filtros en la URL**: `?tab=mercadillo&juego=&exp=&rareza=&faltan=1&inverso=1&orden=&q=`.

## Perfil de un amigo

| Necesita el diseño | Qué hay hoy | Estado |
| --- | --- | --- |
| Perfil por nombre | `SocialService.profileByUsername` | ✅ |
| Su colección | `SocialService.collectionOf(id)` | ✅ |
| Puntos · completas · juegos | `computePoints` en `friend.page.ts` | ✅ |
| **Puesto en el ranking** | `SocialService.leaderboard()` (misma lista del ranking) | ✅ con una llamada más (no bloqueante) |
| **Nivel del pase del amigo** | El XP se calcula en el cliente con TUS aperturas (`SeasonService`); de otros no hay nada | ❌ → ocultar el badge (o RPC futuro) |
| **Medallas del amigo** | Logros calculados en el cliente desde la colección | ⚠️ se pueden contar las de colección con sus entradas; las de duelos/retos no → mostrar «N medallas» solo de colección o ocultarlo |
| Top 9 | `SocialExtrasService.binderOf(id)` | ✅ |
| Te puede dar / Le puedes dar | `compareCollections(...)` + `resolve()` (cartas con tier) | ✅ |
| Valor de cada carta (✦) | `tradeValue` / tiers (`trade-balance.ts`) | ✅ |
| Balance (tope 2×) | `tradeBalance` | ✅ |
| Proponer | `TradeService.propose(to, offer, request)` | ✅ |
| Cambio pendiente con ese amigo | `TradeService.load()` filtrando por el otro usuario y `pending` | ✅ en cliente |
| Cancelar propuesta | `TradeService.cancel(id)` | ✅ |
| Mesa persistida por amigo | Hoy `TradeDraftService` solo pasa un borrador entre pantallas | ➕ `localStorage` por `username` |
| Retar a un duelo con el amigo fijo | Hoja de `DuelsTabComponent` (amigo elegible) | ✅ hay que exponer la hoja con el amigo preseleccionado |
| Tu % por expansión (cabecera de grupo) y comparativa tú/amigo | Tus conteos (`uniqueByExpansion`) y los suyos (de `collectionOf`) | ✅ en cliente, sin endpoint |
| **Sus mejores tiradas recientes** | `social_best_pulls` / `social_top_pulls` son de todos; `pulled_cards` tiene `user_id` y RLS de lectura | ✅ con una consulta a `pulled_cards` por `user_id` (orden `opened_at`, límite 6) |

## Conclusión

- **Sin migración** se puede hacer todo salvo **cambiar el precio** de un anuncio (y el nivel del pase del amigo).
- Migración mínima propuesta para 13.2: `update_listing_price`. Iría con las demás el día del lanzamiento, **con permiso**.
- Se ocultan: nivel del pase del amigo; «N medallas» se limita a las de colección (o se oculta, a decidir).
