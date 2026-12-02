# CLAUDE.md

Guía para trabajar en **TCG Booster**: PWA Angular 20 para abrir sobres virtuales de TCG y coleccionar cartas.

**Sesión nueva / otra cuenta de Claude:** lee primero `docs/traspaso.md` (reglas de trabajo y estado) y `docs/pendientes.md`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm start` | `ng serve` (http://localhost:4200) |
| `npm run build` | Build de producción. **Debe pasar antes de cada commit.** |
| `npm run test:ci` | Tests en Chrome headless (usa `CHROME_BIN` o `/opt/pw-browsers/chromium`) |
| `npx tsc -p scripts/tsconfig.json` | Type-check de los scripts de Node |

Ingestas, precios y simulaciones de cada juego: `docs/arquitectura/juegos.md` → Comandos de datos.

## Stack y convenciones

- Angular 20: componentes standalone, `ChangeDetectionStrategy.OnPush`, signals (`signal`, `computed`, `input`, `output`, `resource`), control flow nuevo (`@if`, `@for`, `@switch`). Sin NgModules.
- Parámetros de ruta como `input()` (`withComponentInputBinding`). Todas las páginas con lazy loading.
- SCSS, mobile-first, tema oscuro. Dirección visual **"Bóveda nocturna"**: UI neutra (tinta + perla) y el color
  reservado a las rarezas. Tokens en `src/styles.scss` (`--bg*`, `--text*`, `--accent` perla, `--accent-2` foco,
  `--complete`, `--tier-*`, `--tier-special-fill`/`--tier-hyper-fill`, `--font-*`, `--dur-*`).
  Desplegables: nunca `<select>` nativo; usa `<app-dropdown>` (`shared/components/dropdown`: `options` {value,label}, `value`,
  `label` accesible, `(changed)`; lista fija con teclado, se cierra al tocar fuera o hacer scroll).
  Cualquier elemento con `data-tier` recibe `--tier` (color) y `--tier-fill` (relleno): úsalos en vez de repetir
  un selector por rareza. Clases globales: `.btn(--primary|--ghost|--danger)`, `.chip(.active, __dot)`,
  `.chip-row`, `.badge(--new|--complete|--active)`, `.eyebrow`, `.display`, `.num`, `.skeleton`, `.empty-state`.
- Fuentes autoalojadas con `@fontsource` (Unbounded títulos, Inter texto, JetBrains Mono números), declaradas en
  `angular.json > styles`. Sin peticiones a Google Fonts (la PWA funciona offline).
- Admin = `app_metadata.role === 'admin'` (solo escribible con la service key; `AuthService.isAdmin`, `adminGuard`,
  `is_admin()` en SQL). Todo lo que necesite la service key va en una Edge Function (`supabase/functions/*`, Deno),
  nunca en el cliente. Cambios de esquema: nueva migración en `supabase/migrations` + `npx supabase db push --remote`.
  Toda tabla nueva lleva RLS **y** `grant … to authenticated` en su migración (el proyecto no da privilegios por defecto).
  Proyecto: `xxxpsyadtaanalfksosb`; `environment.ts` ya apunta a él (`collectionBackend: 'supabase'`).
- Rarezas visibles en español con el pipe `rarityLabel` (tablas `*_RARITY_LABELS_ES` de cada juego); `Card.rarity`
  sigue en inglés. Series/tipos de sobre con `seriesLabel`. Nombres de carta en español solo donde hay fuente
  (Pokémon desde BW, Magic ~80 %); One Piece, Dragon Ball, Digimon y Yu-Gi-Oh! van en inglés (sin fuente abierta).
- Diseño de referencia (pantallas + sistema): https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK
- TypeScript estricto (+ `strictTemplates`). JSON importable (`resolveJsonModule`).
- Textos de la UI en español.
- Sin zoom accidental en iPhone: `touch-action: manipulation` global (sin doble toque), campos de texto ≥16 px, y
  `ZoomGuardService` en la app instalada (bloquea el pellizco salvo en "Ampliar" y deshace un zoom atascado).
- Accesibilidad: texto ≥4,5:1 sobre cualquier `--bg*` (`--text-faint` es el mínimo, ya ajustado); botones de carta con
  `aria-label` (nombre, rareza, copias, holo inverso) y la `<img>` con `alt=""`; nunca `outline: none` sin un
  `:focus-visible`/`:focus-within` alternativo. Imágenes de rejilla con `loading="lazy" decoding="async"`.
- Dexie para IndexedDB. `@supabase/supabase-js` solo vía `import()` dinámico.


## Arquitectura

```
```
src/app/
  core/
    models/            Game, Expansion, Card, PackConfig, CollectionEntry, PackOpening, RarityTier
    data/
      game-data-adapter.ts   Interfaz común por juego (expansiones, cartas, rareza→tier, pack configs)
      catalog.service.ts     Elige adaptador por gameId y cachea
      games.ts               Lista de juegos (enabled: false = "Próximamente")
      showcase.ts            Cartas destacadas por juego para la portada (tríos; sin entrada = candado)
      adapters/pokemon|one-piece|dragon-ball-fw
    pack/
      rng.ts                 RNG con semilla (mulberry32) + weightedPick
      pack-opener.ts         Lógica PURA de apertura (testeada) + revealOrder; createPackOpener precalcula por expansión
      completion-sim.ts      Simulación de "sobres hasta completar" (total, por tier, mitad, % repetidas)
      pack-config.resolver.ts expansión > era > default
      configs/*.pack-configs.json
      pack.service.ts        Fachada Angular
    collection/
      collection.repository.ts         Interfaz (clase abstracta = token DI)
      indexeddb-collection.repository.ts  Dexie (por defecto)
      supabase-collection.repository.ts   Supabase (prepare() sube la colección local en el primer login)
      local-import.ts                  Importación local → cuenta (una vez por dispositivo, idempotente)
      collection.providers.ts          provideCollection(environment) elige implementación
      collection.service.ts            Estado en signals; registerPack() calcula "¡NUEVA!"
    config/app-config.ts     APP_CONFIG (backend de colección, Supabase)
    components/card-back     Dorso por juego (detalle en docs/arquitectura/juegos.md → Dorsos)
                             nuevo hay que reiniciar `ng serve` (no detecta archivos nuevos en public/).
    components/card-fan      Abanico de 3 cartas reales (holo + halo por tier); `size="sm"` para "Próximamente"
    components/progress-bar
    services/tilt.service.ts Giroscopio (pide permiso en iOS desde un gesto)
  features/
    games/ expansions/ collection/ pack-opening/ stats/
scripts/
  ingest-pokemon.ts, generate-sample-data.ts
  ingest/ (IngestSource, runner reanudable, RateLimitedClient, sources/*)
supabase/migrations/       Esquema + RLS + add_cards, is_admin, import_local_collection
supabase/functions/        Edge Functions (admin-users: alta/contraseña/borrado de usuarios)
```
```

### Modo demo (`core/config/demo-mode.ts`)

`/?demo=1` (o "Probar sin cuenta" en el login) activa una colección local en otra base de IndexedDB
(`tcg-booster-demo`), sin login ni Supabase (`SupabaseClientProvider.enabled` = false, sin Social). Se recuerda en
sessionStorage (solo esa ventana); la barra "Modo demo · Salir" o `?demo=0` lo quita. Úsalo para probar aperturas
de sobres sin tocar ninguna cuenta real (el sobre se guarda al primer gesto de rasgar).

## Dónde está el detalle (léelo solo si tocas esa zona)

| Archivo | Qué cuenta |
| --- | --- |
| `docs/arquitectura/pantallas.md` | Navegación, Perfil, Portada, Colección, Inventario, Buscador, rediseño fase 12 (ficha, Cambios, Duelos) |
| `docs/arquitectura/sobres.md` | PackConfig y probabilidades, hit garantizado, cajas, eventos, numeradas, apertura y revelado, imágenes sin conexión |
| `docs/arquitectura/economia.md` | Límite diario, polvo, logros, puntos, pase de temporada, tienda, doradas |
| `docs/arquitectura/social.md` | Social (muro, ranking, cambios, duelos, mercadillo), rendimiento, tiempo real, push, keep-alive |
| `docs/arquitectura/juegos.md` | Datos y fuentes de cada juego, dorsos, holo inverso, doble cara, comandos de ingesta |
| `docs/arquitectura/proximos-pasos.md` | Pendientes antiguos de la arquitectura |
| `docs/rediseno/IMPLEMENTACION.md` | Plan del rediseño fase 12 |
| `docs/supabase.md` | Supabase, login y avisos push |

Al cambiar algo notable, apúntalo en el archivo de su zona (no aquí), salvo que sea una regla para todo el proyecto.

## Trampas conocidas

- PostgREST devuelve máx. 1000 filas: pagina siempre (`fetchAllPages`).
- Nunca meter `social_best_pulls` ni nada lento en el `Promise.all` del ranking: un fallo lo tumba entero.
- Migraciones: piden permiso cada vez; hay migraciones sin aplicar en producción (ver `docs/traspaso.md`).
- `resource.value()` LANZA si está en error: usa `hasValue()` antes.
- Clases globales que chocan: `.res` (resultado del duelo), `.progress-ring`.
- No poner `filter` en elementos con `transform-style: preserve-3d` (rompe el giro de las cartas).
- Hojas/diálogos con `<app-dropdown>` dentro: centrarlos con `inset: 0; margin: auto; height: fit-content`, nunca con
  `transform` (un ancestro con transform descoloca la lista fija del desplegable).
- Un sobre se guarda al primer gesto de rasgar: prueba aperturas solo en modo demo.

## Tests

- `core/pack/pack-opener.spec.ts`: determinismo, tamaños, distribución estadística con semilla
  (20.000 sobres, tolerancia 4,5σ), fallback, reverse, orden de revelado.
- `core/collection/collection.service.spec.ts`: IndexedDB real con BD aleatoria, lógica de "¡NUEVA!".
- `core/pack/completion-sim.spec.ts`: simulación determinista y detección de cartas inalcanzables.
- `core/collection/local-import.spec.ts`: importación local → cuenta (una vez, reintento sin duplicar).
- `core/auth/auth.guard.spec.ts`: `adminGuard`.

- Lógica pura con tests junto a su archivo (`*.spec.ts`): buscador, inventario, Social, retos, rarity-fx…
