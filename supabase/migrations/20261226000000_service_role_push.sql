-- La Edge Function `notify` usa la service key (rol service_role), pero este proyecto no da privilegios por defecto
-- y service_role no podía leer ninguna tabla: no encontraba las suscripciones y nunca mandaba un aviso (sin error).
-- Solo lo que necesita notify.
grant select, delete on public.push_subscriptions to service_role;
grant insert on public.push_log to service_role;
grant select on public.trades, public.market_listings, public.duels, public.profiles, public.hit_boosts to service_role;
