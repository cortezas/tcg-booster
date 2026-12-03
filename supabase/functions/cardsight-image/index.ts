// Edge Function: imagen de una carta de CardSight AI (Deno).
//
// GET ?id=<uuid> → la imagen de esa carta (JPEG), pedida a CardSight en el momento con la clave del servidor.
//
// Condiciones de CardSight: se puede enseñar su imagen a los usuarios de la app, con caché corta para que vaya rápido,
// pero no guardarla en un servidor propio ni montar un catálogo con ella. Por eso no se guarda nada: cada petición va a
// CardSight y la respuesta lleva caché de un día como mucho. Las imágenes no gastan llamadas del plan.
//
// Solo sirve los ids de `ids.ts` (generado por scripts/cardsight-wwe.ts), para que nadie use la clave para otra cosa.
// Va sin JWT (`--no-verify-jwt`) porque la pide un <img>.
//
// Secreto: CARDSIGHT_API_KEY (npx supabase secrets set CARDSIGHT_API_KEY=…). Sin él responde 503.

import { IDS } from './ids.ts';

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { ...HEADERS, 'Access-Control-Allow-Methods': 'GET, OPTIONS' } });
  if (req.method !== 'GET') return new Response('Método no permitido', { status: 405, headers: HEADERS });

  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!IDS.has(id)) return new Response('No encontrada', { status: 404, headers: HEADERS });

  const key = Deno.env.get('CARDSIGHT_API_KEY');
  if (!key) return new Response('Sin configurar', { status: 503, headers: HEADERS });

  const res = await fetch(`https://api.cardsight.ai/v1/images/cards/${id}`, { headers: { 'X-API-Key': key } });
  if (!res.ok || !res.body) return new Response('No encontrada', { status: res.status === 404 ? 404 : 502, headers: HEADERS });

  return new Response(res.body, {
    headers: {
      ...HEADERS,
      'Content-Type': res.headers.get('content-type') ?? 'image/jpeg',
      // Caché corta (lo que permiten sus condiciones): un día en el navegador.
      'Cache-Control': 'public, max-age=86400',
    },
  });
});
