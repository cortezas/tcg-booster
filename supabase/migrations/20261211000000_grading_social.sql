-- TCG Booster — tasación, fase 3: dónde se ve la nota.
--   · Vitrina: `graded_showcase(usuario)` da las fundas YA REVELADAS de cualquiera (la nota sigue oculta hasta revelar).
--   · Muro: `graded_feed()` da los 9 y 10 revelados recientes de todos (como las fundidas).
--   · Mercadillo: una funda revelada se puede vender (`list_graded`); comprar y retirar mueven la funda.
--   · Aviso push «ya está tasada»: `graded_to_notify()` (solo service_role) marca y devuelve las tasaciones normales
--     que acaban de quedar listas; la llama la Edge Function `notify` (kind 'graded') desde pg_cron cada minuto.

alter table public.graded_cards add column if not exists listing_id bigint;
alter table public.graded_cards add column if not exists notified_at timestamptz;
grant select (listing_id, notified_at) on public.graded_cards to authenticated;

alter table public.market_listings add column if not exists graded_id bigint references public.graded_cards (id) on delete set null;

create index if not exists graded_cards_feed_idx on public.graded_cards (revealed_at desc) where grade >= 9;
create index if not exists graded_cards_notify_idx on public.graded_cards (ready_at) where notified_at is null and revealed_at is null;

-- La misma de la fase 2 + listing_id (funda en el mercadillo).
create or replace function public.grading_json(g public.graded_cards)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id, 'card_id', g.card_id, 'game_id', g.game_id, 'expansion_id', g.expansion_id, 'rarity', g.rarity,
    'cert', g.cert, 'express', g.express, 'price', g.price, 'created_at', g.created_at, 'ready_at', g.ready_at,
    'revealed_at', g.revealed_at, 'listing_id', g.listing_id,
    'grade', case when g.ready_at <= now() then g.grade end,
    'subgrades', case when g.ready_at <= now() then g.subgrades end
  );
$$;

-- Fundas reveladas de un usuario (vitrina de su perfil). Sin las que están en el mercadillo.
create or replace function public.graded_showcase(p_user uuid)
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id, 'card_id', g.card_id, 'game_id', g.game_id, 'expansion_id', g.expansion_id, 'rarity', g.rarity,
    'cert', g.cert, 'grade', g.grade, 'subgrades', g.subgrades, 'revealed_at', g.revealed_at,
    'created_at', g.created_at, 'ready_at', g.ready_at, 'express', g.express, 'price', 0
  )
  from public.graded_cards g
  where g.user_id = p_user and g.revealed_at is not null and g.listing_id is null
  order by g.grade desc, g.revealed_at desc
  limit 500;
$$;

-- Muro: 9 y 10 revelados recientes de todos.
create or replace function public.graded_feed(p_limit integer default 20)
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id, 'card_id', g.card_id, 'game_id', g.game_id, 'expansion_id', g.expansion_id, 'rarity', g.rarity,
    'cert', g.cert, 'grade', g.grade, 'revealed_at', g.revealed_at,
    'user', jsonb_build_object('id', p.id, 'username', p.username)
  )
  from public.graded_cards g
  join public.profiles p on p.id = g.user_id
  where g.grade >= 9 and g.revealed_at is not null
  order by g.revealed_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- Poner una funda revelada a la venta. La nota y el certificado los pone el servidor en `card`.
create or replace function public.list_graded(p_id bigint, p_price integer, p_card jsonb)
returns public.market_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  g public.graded_cards;
  l public.market_listings;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_price is null or p_price < 1 or p_price > 5000000 then
    raise exception 'Precio no válido' using errcode = '22023';
  end if;
  select * into g from public.graded_cards where id = p_id and user_id = v_uid for update;
  if not found or g.revealed_at is null then
    raise exception 'Esa funda no se puede vender' using errcode = 'P0001', hint = 'not_graded';
  end if;
  if g.listing_id is not null then
    raise exception 'Ya está a la venta' using errcode = 'P0001', hint = 'already_listed';
  end if;
  insert into public.market_listings (seller, card_id, game_id, expansion_id, reverse, price, card, graded_id)
  values (
    v_uid, g.card_id, g.game_id, g.expansion_id, false, p_price,
    coalesce(p_card, '{}'::jsonb) || jsonb_build_object('grade', g.grade, 'cert', g.cert::text),
    g.id
  )
  returning * into l;
  update public.graded_cards set listing_id = l.id where id = g.id;
  return l;
end;
$$;

-- Comprar: igual que antes; si es una funda, pasa al comprador (con su nota y su certificado).
create or replace function public.buy_listing(p_id bigint)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  l public.market_listings;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into l from public.market_listings where id = p_id for update;
  if not found or l.status <> 'open' then
    raise exception 'Ya no está a la venta' using errcode = 'P0001', hint = 'not_open';
  end if;
  if l.seller = v_uid then
    raise exception 'Es tu propia carta' using errcode = 'P0001', hint = 'own_listing';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < l.price then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  update public.wallets set dust = dust - l.price, updated_at = now() where user_id = v_uid returning * into w;
  insert into public.wallets (user_id) values (l.seller) on conflict do nothing;
  update public.wallets set dust = dust + l.price, updated_at = now() where user_id = l.seller;
  if l.graded_id is not null then
    update public.graded_cards set user_id = v_uid, listing_id = null where id = l.graded_id and listing_id = l.id;
    if not found then
      raise exception 'Ya no está a la venta' using errcode = 'P0001', hint = 'not_open';
    end if;
  else
    insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count)
    values (v_uid, l.card_id, l.game_id, l.expansion_id, 1, case when l.reverse then 1 else 0 end)
    on conflict (user_id, card_id) do update
      set count = c.count + 1, reverse_count = c.reverse_count + excluded.reverse_count;
  end if;
  update public.market_listings set status = 'sold', buyer = v_uid, resolved_at = now() where id = p_id;
  return w;
end;
$$;

-- Retirar: la carta vuelve a la colección; la funda, a tus tasadas.
create or replace function public.cancel_listing(p_id bigint)
returns public.market_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  l public.market_listings;
begin
  select * into l from public.market_listings where id = p_id for update;
  if not found or l.seller <> v_uid or l.status <> 'open' then
    raise exception 'No se puede retirar' using errcode = 'P0001', hint = 'not_open';
  end if;
  if l.graded_id is not null then
    update public.graded_cards set listing_id = null where id = l.graded_id and listing_id = l.id;
  else
    insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count)
    values (v_uid, l.card_id, l.game_id, l.expansion_id, 1, case when l.reverse then 1 else 0 end)
    on conflict (user_id, card_id) do update
      set count = c.count + 1, reverse_count = c.reverse_count + excluded.reverse_count;
  end if;
  update public.market_listings set status = 'cancelled', resolved_at = now() where id = p_id returning * into l;
  return l;
end;
$$;

-- Aviso push: tasaciones normales que ya están listas y sin avisar (las exprés no: estás delante).
create or replace function public.graded_to_notify()
returns table (user_id uuid, n integer)
language sql
volatile
security definer
set search_path = ''
as $$
  with due as (
    update public.graded_cards g
       set notified_at = now()
     where g.notified_at is null and g.revealed_at is null and not g.express and g.ready_at <= now()
    returning g.user_id
  )
  select due.user_id, count(*)::int from due group by due.user_id;
$$;

-- Las exprés y las que ya se revelaron no deben avisar nunca.
update public.graded_cards set notified_at = coalesce(revealed_at, ready_at) where notified_at is null and (express or revealed_at is not null);

revoke execute on function public.graded_showcase(uuid) from public, anon;
revoke execute on function public.graded_feed(integer) from public, anon;
revoke execute on function public.list_graded(bigint, integer, jsonb) from public, anon;
revoke execute on function public.graded_to_notify() from public, anon, authenticated;
grant execute on function public.graded_showcase(uuid) to authenticated;
grant execute on function public.graded_feed(integer) to authenticated;
grant execute on function public.list_graded(bigint, integer, jsonb) to authenticated;
grant execute on function public.graded_to_notify() to service_role;

-- Tarea de cada minuto (solo si hay pg_cron y ya existe la de la racha, que lleva el secreto de la Edge Function):
-- copia su llamada cambiando el tipo de aviso y solo llama si hay alguna tasación por avisar.
do $do$
declare
  v_cmd text;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $q$select command from cron.job where jobname = 'tcg-racha'$q$ into v_cmd;
    if v_cmd is not null then
      v_cmd := replace(v_cmd, '{"kind":"streak"}', '{"kind":"graded"}');
      v_cmd := regexp_replace(v_cmd, ';\s*$', '');
      v_cmd := v_cmd || E'\n  where exists (select 1 from public.graded_cards where notified_at is null and revealed_at is null and not express and ready_at <= now());';
      execute format($q$select cron.schedule('tcg-tasadas', '* * * * *', %L)$q$, v_cmd);
    end if;
  end if;
end;
$do$;
