-- Doradas en los cambios, v2 (16-12-2026): la v1 (`*_trade_golden_limit.sql`) contaba CARTAS doradas (híper) y con tope
-- 1 un cambio híper por híper (una por lado) sumaba 2 y salía «solo 1 dorada al día» sin haber cambiado ninguna.
-- Ahora: 1 CAMBIO con dorada al día por persona (dada o recibida, día de Madrid) y como mucho 1 dorada por cada lado.

create or replace function public.trades_golden_today(p_user uuid)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select count(*)::integer
    from public.trades
   where status = 'accepted'
     and (from_user = p_user or to_user = p_user)
     and resolved_at >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid')
     and public.trade_golden_qty(offer || request) > 0;
$$;

create or replace function public.trade_daily_limit()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  v_limit constant integer := 3;
  v_golden_limit constant integer := 1;
  v_golden integer := public.trade_golden_qty(new.offer || new.request);
  v_name text;
begin
  if tg_op = 'INSERT' then
    if public.trades_accepted_today(new.from_user) >= v_limit then
      raise exception 'Ya has hecho 3 cambios hoy. Mañana más (a medianoche); mientras, tienes el mercadillo.'
        using errcode = 'P0001', hint = 'daily_trade_limit';
    end if;
    if public.trade_golden_qty(new.offer) > 1 or public.trade_golden_qty(new.request) > 1 then
      raise exception 'Solo cabe 1 carta dorada (rareza híper) por cada lado del cambio.'
        using errcode = 'P0001', hint = 'golden_trade_limit';
    end if;
    if v_golden > 0 and public.trades_golden_today(new.from_user) >= v_golden_limit then
      raise exception 'Ya has hecho hoy tu cambio con carta dorada (rareza híper). Mañana más (a medianoche).'
        using errcode = 'P0001', hint = 'golden_trade_limit';
    end if;
    return new;
  end if;

  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    -- Dos aceptaciones a la vez no pueden colarse las dos: se bloquea a los dos usuarios (en orden fijo).
    perform pg_advisory_xact_lock(hashtext('trade_limit:' || least(new.from_user, new.to_user)::text));
    perform pg_advisory_xact_lock(hashtext('trade_limit:' || greatest(new.from_user, new.to_user)::text));
    if public.trades_accepted_today(new.to_user) >= v_limit then
      raise exception 'Ya has hecho 3 cambios hoy. Mañana más (a medianoche); mientras, tienes el mercadillo.'
        using errcode = 'P0001', hint = 'daily_trade_limit';
    end if;
    if v_golden > 0 and public.trades_golden_today(new.to_user) >= v_golden_limit then
      raise exception 'Ya has hecho hoy tu cambio con carta dorada (rareza híper). Acéptalo mañana.'
        using errcode = 'P0001', hint = 'golden_trade_limit';
    end if;
    select username into v_name from public.profiles where id = new.from_user;
    if public.trades_accepted_today(new.from_user) >= v_limit then
      raise exception '% ya ha hecho 3 cambios hoy. Acéptalo mañana.', coalesce(v_name, 'Tu amigo')
        using errcode = 'P0001', hint = 'partner_trade_limit';
    end if;
    if v_golden > 0 and public.trades_golden_today(new.from_user) >= v_golden_limit then
      raise exception '% ya ha hecho hoy su cambio con carta dorada. Acéptalo mañana.', coalesce(v_name, 'Tu amigo')
        using errcode = 'P0001', hint = 'partner_golden_limit';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.trades_golden_today(uuid) from public, anon, authenticated;
