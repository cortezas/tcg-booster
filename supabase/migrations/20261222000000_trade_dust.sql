-- Polvo en los cambios (10-12-2026): «mi carta + 2.000 de polvo por la tuya».
-- Cada cambio puede llevar polvo en UNA dirección (lo da quien propone o lo pide), siempre con al menos una carta
-- (nada de pasar polvo a pelo entre cuentas). El polvo no se reserva al proponer: se comprueba al proponer (el de quien
-- propone) y se mueve al aceptar, en la misma transacción que las cartas; si ya no hay bastante, el cambio falla entero.

alter table public.trades
  add column if not exists offer_dust integer not null default 0,
  add column if not exists request_dust integer not null default 0;

alter table public.trades drop constraint if exists trades_dust_check;
alter table public.trades add constraint trades_dust_check
  check (offer_dust between 0 and 5000000 and request_dust between 0 and 5000000 and (offer_dust = 0 or request_dust = 0));

-- La firma cambia (2 argumentos más, con valor por defecto): se borra la vieja para que PostgREST no dude entre las dos.
-- Las llamadas antiguas con 3 argumentos siguen funcionando con la nueva.
drop function if exists public.propose_trade(uuid, jsonb, jsonb);

create function public.propose_trade(
  p_to uuid,
  p_offer jsonb,
  p_request jsonb,
  p_offer_dust integer default 0,
  p_request_dust integer default 0
)
returns public.trades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_offer_dust integer := coalesce(p_offer_dust, 0);
  v_request_dust integer := coalesce(p_request_dust, 0);
  w public.wallets;
  t public.trades;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_to is null or p_to = v_uid or not exists (select 1 from public.profiles where id = p_to) then
    raise exception 'Destinatario no válido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.trade_lines(p_offer))
     and not exists (select 1 from public.trade_lines(p_request)) then
    raise exception 'El intercambio está vacío' using errcode = '22023';
  end if;
  if (select count(*) from public.trade_lines(p_offer)) + (select count(*) from public.trade_lines(p_request)) > 40 then
    raise exception 'Demasiadas cartas en un intercambio (máx. 40)' using errcode = '22023';
  end if;
  if v_offer_dust < 0 or v_request_dust < 0 or v_offer_dust > 5000000 or v_request_dust > 5000000 then
    raise exception 'Cantidad de polvo no válida' using errcode = '22023', hint = 'bad_dust';
  end if;
  if v_offer_dust > 0 and v_request_dust > 0 then
    raise exception 'El polvo va en una sola dirección' using errcode = '22023', hint = 'bad_dust';
  end if;
  if not public.trade_has_duplicates(v_uid, p_offer) then
    raise exception 'Solo puedes ofrecer cartas repetidas' using errcode = 'P0001', hint = 'not_duplicates';
  end if;
  if not public.trade_has_duplicates(p_to, p_request) then
    raise exception 'Solo puedes pedir cartas que tenga repetidas' using errcode = 'P0001', hint = 'not_duplicates';
  end if;
  if v_offer_dust > 0 then
    perform public.my_wallet();
    select * into w from public.wallets where user_id = v_uid;
    if w.dust < v_offer_dust then
      raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
    end if;
  end if;

  insert into public.trades (from_user, to_user, offer, request, offer_dust, request_dust)
  values (v_uid, p_to, coalesce(p_offer, '[]'), coalesce(p_request, '[]'), v_offer_dust, v_request_dust)
  returning * into t;
  return t;
end;
$$;

-- Pasa polvo de un usuario a otro (bloquea la cartera del que paga). Solo la usa respond_trade.
create or replace function public.trade_move_dust(p_from uuid, p_to uuid, p_amount integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.wallets;
begin
  if coalesce(p_amount, 0) <= 0 then
    return;
  end if;
  insert into public.wallets (user_id) values (p_from) on conflict do nothing;
  insert into public.wallets (user_id) values (p_to) on conflict do nothing;
  select * into w from public.wallets where user_id = p_from for update;
  if w.dust < p_amount then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  update public.wallets set dust = dust - p_amount, updated_at = now() where user_id = p_from;
  update public.wallets set dust = dust + p_amount, updated_at = now() where user_id = p_to;
end;
$$;

revoke execute on function public.trade_move_dust(uuid, uuid, integer) from public, anon, authenticated;

create or replace function public.respond_trade(p_trade_id bigint, p_accept boolean)
returns public.trades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  t public.trades;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into t from public.trades where id = p_trade_id for update;
  if t is null or t.to_user <> v_uid then
    raise exception 'Intercambio no encontrado' using errcode = 'P0002';
  end if;
  if t.status <> 'pending' then
    raise exception 'Este intercambio ya no está pendiente' using errcode = 'P0001', hint = 'not_pending';
  end if;

  if p_accept then
    -- Orden fijo de bloqueo (por usuario) para no interbloquear con otro intercambio cruzado.
    if t.from_user < t.to_user then
      perform public.trade_move(t.from_user, t.to_user, t.offer);
      perform public.trade_move(t.to_user, t.from_user, t.request);
    else
      perform public.trade_move(t.to_user, t.from_user, t.request);
      perform public.trade_move(t.from_user, t.to_user, t.offer);
    end if;
    -- El polvo, después de las cartas (va en una sola dirección: un único bloqueo de cartera que paga).
    perform public.trade_move_dust(t.from_user, t.to_user, t.offer_dust);
    perform public.trade_move_dust(t.to_user, t.from_user, t.request_dust);
  end if;

  update public.trades
     set status = case when p_accept then 'accepted' else 'rejected' end, resolved_at = now()
   where id = p_trade_id
  returning * into t;
  return t;
end;
$$;

revoke execute on function public.propose_trade(uuid, jsonb, jsonb, integer, integer) from public, anon;
grant execute on function public.propose_trade(uuid, jsonb, jsonb, integer, integer) to authenticated;
revoke execute on function public.respond_trade(bigint, boolean) from public, anon;
grant execute on function public.respond_trade(bigint, boolean) to authenticated;
