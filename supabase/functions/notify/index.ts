// Edge Function: avisos push (Deno).
//
// POST { kind: 'test' }                   → aviso de prueba a tus propios dispositivos (JWT)
// POST { kind: 'trade', tradeId }         → avisa a la otra parte de un cambio (JWT de una de las partes)
// POST { kind: 'market', listingId }       → avisa al vendedor de que se ha vendido (JWT del comprador)
// POST { kind: 'duel', duelId }            → reto recibido o resultado del duelo (JWT de una de las partes)
// POST { kind: 'streak' }                 → recordatorio de racha a quien lo necesite
//                                           (cabecera x-cron-secret = secreto CRON_SECRET; lo llama pg_cron)
// POST { kind: 'graded' }                 → «ya está tasada» a quien tenga tasaciones recién listas
//                                           (igual que streak: secreto CRON_SECRET; pg_cron cada minuto)
//
// Secretos (npx supabase secrets set …): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: o https:),
// CRON_SECRET. Sin claves VAPID la función responde 503 y la app no ofrece los avisos.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

interface Sub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Formato que entiende el service worker de Angular (ngsw): notification + acción al tocar. */
function payload(title: string, body: string, url: string): string {
  return JSON.stringify({
    notification: {
      title,
      body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      lang: 'es',
      data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url } } },
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const pub = Deno.env.get('VAPID_PUBLIC_KEY');
  const priv = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return json({ error: 'Avisos sin configurar (faltan las claves VAPID).' }, 503);
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@tcg-booster.app', pub, priv);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  /** Envía a todos los dispositivos de un usuario; borra las suscripciones caducadas. */
  async function send(userId: string, message: string): Promise<number> {
    const { data } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId);
    let sent = 0;
    for (const s of (data ?? []) as Sub[]) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, {
          TTL: 60 * 60 * 12,
        });
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        else console.error('push', status, err);
      }
    }
    return sent;
  }

  const body = await req.json().catch(() => ({}));

  // ── Tasaciones listas: pg_cron cada minuto (solo llama si hay alguna) ──
  if (body.kind === 'graded') {
    const secret = Deno.env.get('CRON_SECRET');
    if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'No autorizado.' }, 401);
    const { data, error } = await admin.rpc('graded_to_notify');
    if (error) return json({ error: error.message }, 500);
    let sent = 0;
    for (const r of (data ?? []) as { user_id: string; n: number }[]) {
      sent += await send(
        r.user_id,
        payload(
          r.n === 1 ? 'Ya está tasada' : `Ya están tasadas ${r.n} cartas`,
          r.n === 1 ? 'Ha llegado tu funda. Entra y mantén pulsado para ver la nota.' : 'Han llegado tus fundas. Entra y mantén pulsado para ver las notas.',
          '/inventario?ver=tasadas',
        ),
      );
    }
    return json({ users: data?.length ?? 0, sent });
  }

  // ── Tarea diaria: no usa JWT sino un secreto compartido con pg_cron ──
  if (body.kind === 'streak') {
    const secret = Deno.env.get('CRON_SECRET');
    if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'No autorizado.' }, 401);
    const { data, error } = await admin.rpc('streak_reminders');
    if (error) return json({ error: error.message }, 500);
    let sent = 0;
    for (const r of (data ?? []) as { user_id: string; len: number }[]) {
      sent += await send(
        r.user_id,
        payload(`Tu racha de ${r.len} ${r.len === 1 ? 'día' : 'días'}`, 'Abre un sobre antes de medianoche para no perderla.', '/'),
      );
    }
    return json({ users: data?.length ?? 0, sent });
  }

  // ── Resto: quien llama tiene que tener sesión ──
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  const { data: caller } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  if (!caller?.user) return json({ error: 'Necesitas iniciar sesión.' }, 401);
  const me = caller.user.id;

  if (body.kind === 'test') {
    const sent = await send(me, payload('Avisos activados', 'Te avisaremos de cambios y de tu racha.', '/stats'));
    return json({ sent });
  }

  if (body.kind === 'trade') {
    const id = Number(body.tradeId);
    if (!Number.isInteger(id)) return json({ error: 'Intercambio no válido.' }, 400);
    const { data: t } = await admin
      .from('trades')
      .select('id, status, from_user, to_user, from_profile:profiles!trades_from_user_fkey(username), to_profile:profiles!trades_to_user_fkey(username)')
      .eq('id', id)
      .maybeSingle();
    if (!t || (t.from_user !== me && t.to_user !== me)) return json({ error: 'Intercambio no encontrado.' }, 404);
    const fromName = (t.from_profile as { username?: string } | null)?.username ?? 'Alguien';
    const toName = (t.to_profile as { username?: string } | null)?.username ?? 'Alguien';
    const url = '/social?tab=cambios';
    let sent = 0;
    if (t.status === 'pending' && me === t.from_user) {
      sent = await send(t.to_user, payload('Nueva propuesta de cambio', `${fromName} te propone un cambio de repetidas.`, url));
    } else if (t.status === 'accepted' && me === t.to_user) {
      sent = await send(t.from_user, payload('Cambio aceptado', `${toName} ha aceptado tu cambio. Las cartas ya están en tu colección.`, url));
    } else if (t.status === 'rejected' && me === t.to_user) {
      sent = await send(t.from_user, payload('Cambio rechazado', `${toName} ha rechazado tu propuesta.`, url));
    }
    return json({ sent });
  }

  // ── Mercadillo: avisa al vendedor de que su carta se ha vendido (lo llama quien compra) ──
  if (body.kind === 'market') {
    const id = Number(body.listingId);
    if (!Number.isInteger(id)) return json({ error: 'Venta no válida.' }, 400);
    const { data: l } = await admin
      .from('market_listings')
      .select('id, status, seller, buyer, price, card, buyer_profile:profiles!market_listings_buyer_fkey(username)')
      .eq('id', id)
      .maybeSingle();
    if (!l || l.status !== 'sold' || l.buyer !== me) return json({ error: 'Venta no encontrada.' }, 404);
    const buyer = (l.buyer_profile as { username?: string } | null)?.username ?? 'Alguien';
    const name = (l.card as { name?: string } | null)?.name ?? 'tu carta';
    const sent = await send(l.seller, payload('¡Carta vendida!', `${buyer} ha comprado ${name} por ${l.price} de polvo.`, '/social?tab=mercadillo'));
    return json({ sent });
  }

  // ── Duelos: reto recibido (lo llama quien reta) o resultado (lo llama quien abre el segundo sobre) ──
  if (body.kind === 'duel') {
    const id = Number(body.duelId);
    if (!Number.isInteger(id)) return json({ error: 'Duelo no válido.' }, 400);
    const { data: d } = await admin
      .from('duels')
      .select('id, status, challenger, opponent, challenger_score, opponent_score, expansion_name, c:profiles!duels_challenger_fkey(username), o:profiles!duels_opponent_fkey(username)')
      .eq('id', id)
      .maybeSingle();
    if (!d || (d.challenger !== me && d.opponent !== me)) return json({ error: 'Duelo no encontrado.' }, 404);
    const cName = (d.c as { username?: string } | null)?.username ?? 'Alguien';
    const oName = (d.o as { username?: string } | null)?.username ?? 'Alguien';
    const url = '/social?tab=duelos';
    let sent = 0;
    if (d.status === 'pending' && me === d.challenger) {
      sent = await send(d.opponent, payload('¡Te han retado!', `${cName} te reta a un duelo de sobres de ${d.expansion_name}.`, url));
    } else if (d.status === 'done') {
      const other = me === d.challenger ? d.opponent : d.challenger;
      const otherWon = other === d.challenger ? d.challenger_score > d.opponent_score : d.opponent_score > d.challenger_score;
      const meName = me === d.challenger ? cName : oName;
      const tie = d.challenger_score === d.opponent_score;
      sent = await send(
        other,
        payload('Duelo terminado', tie ? `Empate con ${meName}.` : otherWon ? `¡Has ganado el duelo contra ${meName}!` : `${meName} te ha ganado el duelo.`, url),
      );
    }
    return json({ sent });
  }

  return json({ error: 'Acción desconocida.' }, 400);
});
