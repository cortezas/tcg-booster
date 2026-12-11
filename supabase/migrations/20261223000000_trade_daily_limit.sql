-- Límite de cambios (11-12-2026): como mucho 3 cambios ACEPTADOS al día por persona (día de Madrid), contando los que
-- propone y los que acepta. Para que se use el mercadillo. Triggers sobre `trades` (como `trades_no_lego`): no hace
-- falta rehacer propose_trade / respond_trade y cortan cualquier camino. Si salta al aceptar, el cambio entero se
-- deshace (las cartas y el polvo se mueven en la misma transacción) y la propuesta sigue pendiente.

create or replace function public.trades_accepted_today(p_user uuid)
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
     and resolved_at >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid');
$$;

create or replace function public.trade_daily_limit()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  v_limit constant integer := 3;
  v_name text;
begin
  if tg_op = 'INSERT' then
    if public.trades_accepted_today(new.from_user) >= v_limit then
      raise exception 'Ya has hecho 3 cambios hoy. Mañana más (a medianoche); mientras, tienes el mercadillo.'
        using errcode = 'P0001', hint = 'daily_trade_limit';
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
    if public.trades_accepted_today(new.from_user) >= v_limit then
      select username into v_name from public.profiles where id = new.from_user;
      raise exception '% ya ha hecho 3 cambios hoy. Acéptalo mañana.', coalesce(v_name, 'Tu amigo')
        using errcode = 'P0001', hint = 'partner_trade_limit';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trades_daily_limit on public.trades;
create trigger trades_daily_limit before insert or update of status on public.trades
  for each row execute function public.trade_daily_limit();

create index if not exists trades_accepted_from_idx on public.trades (from_user, resolved_at) where status = 'accepted';
create index if not exists trades_accepted_to_idx on public.trades (to_user, resolved_at) where status = 'accepted';

revoke all on function public.trade_daily_limit() from public, anon, authenticated;
revoke all on function public.trades_accepted_today(uuid) from public, anon, authenticated;
