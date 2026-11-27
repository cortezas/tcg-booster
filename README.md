# TCG Booster

PWA para abrir sobres virtuales de juegos de cartas coleccionables (TCG) y coleccionar cartas entre amigos.
Empieza con **Pokémon TCG**; **One Piece** y **Dragon Ball Fusion World** están preparados para añadirse.

> Proyecto privado y sin ánimo de lucro. Las imágenes y nombres de cartas pertenecen a sus propietarios.

## Funcionalidades

- Lista de juegos → expansiones (logo y % completado)
- Sobres ilimitados de cualquier expansión, con probabilidades configurables por era (`PackConfig` en JSON)
- Animación de apertura: rasgas el sobre deslizando el dedo y revelas las cartas una a una;
  las raras llegan al final, boca abajo y con más dramatismo cuanto más raras
- Efecto holográfico propio en CSS según rareza, con inclinación por puntero o giroscopio
- Badge **¡NUEVA!** en las cartas que no tenías
- Colección por expansión (color / silueta), contador X/Y y filtros por rareza
- Estadísticas: sobres abiertos, mejores cartas, etc.
- Funciona offline (PWA) y guarda todo en el dispositivo (IndexedDB)

## Requisitos

- Node 20.19+ / 22.12+ (probado con Node 22)
- npm

## Comandos

```bash
npm install
npm start                 # servidor de desarrollo → http://localhost:4200
npm run build             # build de producción en dist/tcg-booster (incluye service worker)
npm test                  # tests (Karma + Chrome, modo watch)
npm run test:ci           # tests una vez en Chrome headless
npm run ingest:pokemon    # descarga todas las expansiones de pokemontcg.io
npm run data:sample       # regenera los datos de ejemplo (sin red)
```

Para probar la PWA en el móvil: `npm run build` y sirve `dist/tcg-booster/browser` por HTTPS
(o despliega en Vercel). El service worker solo se activa en el build de producción.

## Datos

El repo incluye **datos de ejemplo** de 3 expansiones (Base, Jungle y 151) para que la app funcione sin red.
Para tener todas las expansiones:

```bash
cp .env.example .env      # opcional: añade POKEMONTCG_API_KEY para ir más rápido
npm run ingest:pokemon    # reanudable: si se corta, vuelve a lanzarlo
npm run ingest:pokemon -- --only=sv1,sv2   # solo algunas
npm run ingest:pokemon -- --force          # volver a descargar
```

Genera `src/assets/data/pokemon/sets.json` y `src/assets/data/pokemon/cards/<setId>.json`.

## Despliegue en Vercel

- Framework: Angular · Build command: `npm run build` · Output: `dist/tcg-booster/browser`
- Añade un rewrite de SPA (`/(.*)` → `/index.html`) en `vercel.json` cuando se despliegue.

## Supabase (preparado, no conectado)

- Migraciones en `supabase/migrations` (tablas `profiles`, `collections`, `pack_openings` con RLS).
- `SupabaseCollectionRepository` implementa la misma interfaz que el repositorio local.
- Para activarlo: aplica la migración, rellena `src/environments/environment.ts` y pon `collectionBackend: 'supabase'`.
  Falta la pantalla de login (ver próximos pasos en `CLAUDE.md`).
