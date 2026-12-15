// Edge Function: avisos push (Deno).
//
// POST { kind: 'test' }                   → aviso de prueba a tus propios dispositivos (JWT)
// POST { kind: 'trade', tradeId }         → avisa a la otra parte de un cambio (JWT de una de las partes)
// POST { kind: 'market', listingId }       → avisa al vendedor de que se ha vendido (JWT del comprador)
// POST { kind: 'duel', duelId }            → reto recibido o resultado del duelo (JWT de una de las partes)
// POST { kind: 'streak' }                 → recordatorio de racha a quien lo necesite
//                                           (cabecera x-cron-secret = secreto CRON_SECRET; lo llama pg_cron)
// POST { kind: 'events' }                → «empieza la hora de hits», «Miércoles flashback» y horas x2 del admin a todos
//                                           los que tienen avisos (secreto CRON_SECRET; pg_cron cada 5 minutos)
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

// ── Eventos: copia de `src/app/core/economy/events.ts` (HITS_HOURS y HOLIDAY_HITS); si cambian allí, cambiarlos aquí. ──
const HITS_HOURS: Record<number, [number, number]> = { 6: [20, 21], 0: [13, 14] };
const HOLIDAY_HITS: Record<string, [number, number, string]> = {
  '12-24': [20, 24, 'Nochebuena'],
  '12-25': [12, 14, 'Navidad'],
  '12-31': [22, 24, 'Nochevieja'],
  '01-01': [0, 2, 'Año Nuevo'],
  '01-06': [10, 13, 'Reyes'],
};
/** Hora a la que sale el aviso del Miércoles flashback (hora de España). */
const FLASHBACK_HOUR = 10;
/** Cada cuánto llama pg_cron: un evento «empieza ahora» si arranca dentro de este hueco. */
const SLOT_MS = 5 * 60 * 1000;

/** Fecha y hora de España (los eventos van en hora local de la app). */
function madrid(now: Date): { wd: number; md: string; h: number; m: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { wd, md: `${p.month}-${p.day}`, h: Number(p.hour), m: Number(p.minute) };
}

const until = (h: number) => (h >= 24 ? 'medianoche' : `las ${h}:00`);

/** Avisos de los eventos que arrancan en este hueco de 5 minutos. */
// deno-lint-ignore no-explicit-any
async function eventsStartingNow(admin: any): Promise<string[]> {
  const now = new Date();
  const t = madrid(now);
  const out: string[] = [];
  const atStart = (h: number) => t.h === h && t.m < 5;
  const hol = HOLIDAY_HITS[t.md];
  const hits = hol ? { from: hol[0], to: hol[1], name: hol[2] } : HITS_HOURS[t.wd] ? { from: HITS_HOURS[t.wd][0], to: HITS_HOURS[t.wd][1], name: '' } : null;
  if (hits && atStart(hits.from)) {
    out.push(payload(hits.name ? `¡Hora de hits de ${hits.name}!` : '¡Empieza la hora de hits!', `Doble de probabilidad de ultra o mejor en todos los sobres hasta ${until(hits.to)}.`, '/'));
  }
  if (t.wd === 3 && atStart(FLASHBACK_HOUR)) {
    out.push(payload('Miércoles flashback', 'Hoy cada juego tiene una expansión antigua con doble de hits. ¡Búscala en la portada!', '/'));
  }
  // Horas x2 que pone el admin (`hit_boosts`): avisa al empezar cada una.
  const { data } = await admin
    .from('hit_boosts')
    .select('starts_at, ends_at')
    .gt('starts_at', new Date(now.getTime() - SLOT_MS).toISOString())
    .lte('starts_at', now.toISOString());
  for (const b of (data ?? []) as { starts_at: string; ends_at: string }[]) {
    const end = madrid(new Date(b.ends_at));
    out.push(payload('¡Horas x2 de hits!', `Doble de probabilidad de ultra o mejor en todos los sobres hasta las ${end.h}:${String(end.m).padStart(2, '0')}.`, '/'));
  }
  return out;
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

  /** Qué aviso se está mandando (para `push_log`). */
  let kind = '';

  /** Apunta cada envío en `push_log` (migración `*_push_log.sql`); si la tabla no existe, nada. */
  async function log(userId: string, endpoint: string, ok: boolean, status: number | null, error: string | null): Promise<void> {
    let host = '';
    try {
      host = new URL(endpoint).host;
    } catch {
      /* sin host */
    }
    await admin
      .from('push_log')
      .insert({ user_id: userId, kind, host, status, ok, error: error?.slice(0, 300) ?? null })
      .then(() => undefined, () => undefined);
  }

  /** Envía a todos los dispositivos de un usuario; borra las suscripciones caducadas. */
  async function send(userId: string, message: string): Promise<number> {
    const { data, error } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId);
    if (error) {
      // Antes se tragaba este error y no salía ningún aviso (service_role sin permisos, 11-12-2026).
      console.error('push_subscriptions', error.message);
      await log(userId, '', false, null, `lectura: ${error.message}`);
      return 0;
    }
    let sent = 0;
    for (const s of (data ?? []) as Sub[]) {
      try {
        const res = await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, {
          TTL: 60 * 60 * 12,
          urgency: 'high',
        });
        sent++;
        await log(userId, s.endpoint, true, (res as { statusCode?: number })?.statusCode ?? null, null);
      } catch (err) {
        const e = err as { statusCode?: number; body?: string; message?: string };
        const status = e.statusCode ?? null;
        await log(userId, s.endpoint, false, status, e.body || e.message || String(err));
        if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        else console.error('push', status, err);
      }
    }
    if (!(data ?? []).length) await log(userId, '', false, null, 'sin suscripción');
    return sent;
  }

  const body = await req.json().catch(() => ({}));
  kind = String(body.kind ?? '');

  // ── Eventos (pg_cron cada 5 min): avisa a todos en el arranque de cada evento ──
  if (body.kind === 'events') {
    const secret = Deno.env.get('CRON_SECRET');
    if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ error: 'No autorizado.' }, 401);
    const msgs = await eventsStartingNow(admin);
    if (!msgs.length) return json({ events: 0, sent: 0 });
    const { data } = await admin.from('push_subscriptions').select('user_id');
    const users = [...new Set(((data ?? []) as { user_id: string }[]).map((r) => r.user_id))];
    let sent = 0;
    for (const m of msgs) for (const u of users) sent += await send(u, m);
    return json({ events: msgs.length, users: users.length, sent });
  }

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
    const sent = await send(me, payload('Avisos activados', 'Te avisaremos de cambios, duelos, ventas, horas de hits y de tu racha.', '/stats'));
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
