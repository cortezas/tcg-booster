# Próximos pasos (antiguo CLAUDE.md)

1. Ejecutar `npm run ingest:pokemon` con red para tener todas las expansiones (y revisar rarezas
   nuevas en `pokemon-rarities.ts` / pesos por era).
2. Afinar `PackConfig` por expansión con pull rates reales (SWSH Trainer Gallery, sets especiales,
   sobres sin reverse, etc.).
3. Alojar imágenes propias (Supabase Storage / Vercel Blob) y cachearlas en el SW
   (las respuestas opacas cross-origin no siempre se cachean).
4. Notificaciones de intercambios recibidos (ahora solo el contador en la pestaña Cambios).
5. Dragon Ball Fusion World: hecho (TCGCSV). Falta español y precios.
6. Actualizaciones de la PWA instalada: `shared/services/app-update.service.ts` (SwUpdate) busca versión nueva al abrir,
   al volver a la app y cada 30 min; si llega en los primeros 6 s recarga sola (salvo abriendo un sobre), si no
   muestra "Nueva versión disponible · Actualizar".
6. Despliegue en Vercel: `vercel.json` (build `npm run build` → `dist/tcg-booster/browser`, rewrite SPA a
   `index.html`, sin caché para index/ngsw, caché inmutable para los JS/CSS con hash). Los avisos push solo
   funcionan en el despliegue (HTTPS + service worker).
7. Iconos propios: hechos (monograma "TB" sobre dos cartas holo, `public/icons/*`, generados con Chrome headless).
