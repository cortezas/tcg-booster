-- Doradas en los cambios (11-12-2026, a petición del usuario): como mucho 1 carta DORADA (rareza híper, la del brillo
-- dorado) al día por persona en cambios aceptados, contando las que da y las que recibe (día de Madrid). Se suma al
-- límite de 3 cambios (`*_trade_daily_limit.sql`): se rehace el mismo trigger con las dos comprobaciones.
-- La rareza de cada línea es la que guarda el cambio (`tier`, siempre presente: 0 de 95 sin ella en 7 días).

create or replace function public.trade_golden_qty(p_items jsonb)
returns integer
language sql
immutable
set search_path to ''
as $$
  select coalesce(sum(greatest(coalesce((x->>'qty')::int, 1), 0)), 0)::integer
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) x
   where x->>'tier' = 'hyper';
$$;

create or replace function public.trades_golden_today(p_user uuid)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(sum(public.trade_golden_qty(offer || request)), 0)::integer
    from public.trades
   where status = 'accepted'
     and (from_user = p_user or to_user = p_user)
     and resolved_at >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid');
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
    if v_golden > v_golden_limit then
      raise exception 'Solo se puede cambiar 1 carta dorada al día: deja una sola en el cambio.'
        using errcode = 'P0001', hint = 'golden_trade_limit';
    end if;
    if v_golden > 0 and public.trades_golden_today(new.from_user) + v_golden > v_golden_limit then
      raise exception 'Ya has cambiado una carta dorada hoy. Mañana más (a medianoche).'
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
    if v_golden > 0 and public.trades_golden_today(new.to_user) + v_golden > v_golden_limit then
      raise exception 'Ya has cambiado una carta dorada hoy. Acéptalo mañana.'
        using errcode = 'P0001', hint = 'golden_trade_limit';
    end if;
    select username into v_name from public.profiles where id = new.from_user;
    if public.trades_accepted_today(new.from_user) >= v_limit then
      raise exception '% ya ha hecho 3 cambios hoy. Acéptalo mañana.', coalesce(v_name, 'Tu amigo')
        using errcode = 'P0001', hint = 'partner_trade_limit';
    end if;
    if v_golden > 0 and public.trades_golden_today(new.from_user) + v_golden > v_golden_limit then
      raise exception '% ya ha cambiado una carta dorada hoy. Acéptalo mañana.', coalesce(v_name, 'Tu amigo')
        using errcode = 'P0001', hint = 'partner_golden_limit';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.trades_golden_today(uuid) from public, anon, authenticated;
revoke all on function public.trade_golden_qty(jsonb) from public, anon, authenticated;
