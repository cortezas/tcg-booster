-- TCG Booster — intercambios de repetidas entre amigos.
-- Propuesta → aceptar / rechazar (destinatario) o cancelar (quien propone).
-- Solo se cambian REPETIDAS: quien da una carta conserva siempre al menos 1 copia.
-- Todo pasa por funciones security definer y atómicas; la tabla no admite escrituras directas.

create table public.trades (
  id          bigint generated always as identity primary key,
  from_user   uuid not null references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  status      text not null default 'pending'
              check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  -- [{card_id, qty, name, rarity, tier, image_small}] — los datos de carta son solo para mostrar.
  offer       jsonb not null default '[]',   -- lo que da from_user
  request     jsonb not null default '[]',   -- lo que pide a to_user
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  check (from_user <> to_user)
);

create index trades_to_idx on public.trades (to_user, status, created_at desc);
create index trades_from_idx on public.trades (from_user, status, created_at desc);

alter table public.trades enable row level security;

create policy "trades: ver los propios"
  on public.trades for select to authenticated
  using (auth.uid() in (from_user, to_user));

grant select on public.trades to authenticated;

-- Normaliza una lista de cartas: una fila por carta, qty > 0.
create function public.trade_lines(p jsonb)
returns table (card_id text, qty integer)
language sql
immutable
set search_path = ''
as $$
  select x.card_id, sum(x.qty)::int
  from jsonb_to_recordset(coalesce(p, '[]'::jsonb)) as x(card_id text, qty int)
  where x.card_id is not null and x.qty > 0
  group by x.card_id;
$$;

-- ¿Tiene `p_user` al menos qty+1 copias de cada carta? (bloquea las filas si p_lock)
create function public.trade_has_duplicates(p_user uuid, p_items jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select not exists (
    select 1
    from public.trade_lines(p_items) l
    left join public.collections c on c.user_id = p_user and c.card_id = l.card_id
    where coalesce(c.count, 0) < l.qty + 1
  );
$$;

create function public.propose_trade(p_to uuid, p_offer jsonb, p_request jsonb)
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
  if not public.trade_has_duplicates(v_uid, p_offer) then
    raise exception 'Solo puedes ofrecer cartas repetidas' using errcode = 'P0001', hint = 'not_duplicates';
  end if;
  if not public.trade_has_duplicates(p_to, p_request) then
    raise exception 'Solo puedes pedir cartas que tenga repetidas' using errcode = 'P0001', hint = 'not_duplicates';
  end if;

  insert into public.trades (from_user, to_user, offer, request)
  values (v_uid, p_to, coalesce(p_offer, '[]'), coalesce(p_request, '[]'))
  returning * into t;
  return t;
end;
$$;

-- Mueve `qty` copias de cada carta de p_from a p_to. Copia game_id/expansion_id de la fila del que da.
create function public.trade_move(p_from uuid, p_to uuid, p_items jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l record;
  src public.collections;
begin
  for l in select * from public.trade_lines(p_items) loop
    select * into src from public.collections
      where user_id = p_from and card_id = l.card_id for update;
    if src is null or src.count < l.qty + 1 then
      raise exception 'Ya no tiene repetida %', l.card_id using errcode = 'P0001', hint = 'stale';
    end if;
    update public.collections set count = count - l.qty
      where user_id = p_from and card_id = l.card_id;
    insert into public.collections as c (user_id, card_id, game_id, expansion_id, count)
    values (p_to, l.card_id, src.game_id, src.expansion_id, l.qty)
    on conflict (user_id, card_id) do update set count = c.count + excluded.count;
  end loop;
end;
$$;

revoke execute on function public.trade_move(uuid, uuid, jsonb) from public, anon, authenticated;

create function public.respond_trade(p_trade_id bigint, p_accept boolean)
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
  end if;

  update public.trades
     set status = case when p_accept then 'accepted' else 'rejected' end, resolved_at = now()
   where id = p_trade_id
  returning * into t;
  return t;
end;
$$;

create function public.cancel_trade(p_trade_id bigint)
returns public.trades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  t public.trades;
begin
  update public.trades
     set status = 'cancelled', resolved_at = now()
   where id = p_trade_id and from_user = v_uid and status = 'pending'
  returning * into t;
  if t is null then
    raise exception 'No se puede cancelar este intercambio' using errcode = 'P0001', hint = 'not_pending';
  end if;
  return t;
end;
$$;

revoke execute on function public.propose_trade(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.respond_trade(bigint, boolean) from public, anon;
revoke execute on function public.cancel_trade(bigint) from public, anon;
grant execute on function public.propose_trade(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.respond_trade(bigint, boolean) to authenticated;
grant execute on function public.cancel_trade(bigint) to authenticated;
grant execute on function public.trade_lines(jsonb) to authenticated;
grant execute on function public.trade_has_duplicates(uuid, jsonb) to authenticated;
