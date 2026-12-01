-- TCG Booster — Tienda de sobres (se pagan con polvo) y cartas doradas (fusionar 10 copias de una carta buena).

-- ───────────── Tienda ─────────────
-- Precios en polvo. OJO: duplicados en src/app/core/economy/shop.ts (SHOP_PACKS): cambia los dos.
create function public.shop_price(p_kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'jumbo' then 2500 when 'boost' then 4000 when 'hit' then 10000
    when 'mega' then 15000 when 'gold' then 30000 when 'legend' then 60000
    else null end;
$$;

-- Inventario: cada fila es un sobre comprado; `used_at` se rellena al abrirlo.
create table public.shop_packs (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  kind      text not null,
  price     integer not null,
  bought_at timestamptz not null default now(),
  used_at   timestamptz
);

create index shop_packs_user_unused_idx on public.shop_packs (user_id, kind) where used_at is null;

alter table public.shop_packs enable row level security;

create policy "shop_packs: lectura del propio"
  on public.shop_packs for select to authenticated using (user_id = auth.uid());

grant select on public.shop_packs to authenticated;

-- Compra un sobre: descuenta el polvo y lo guarda en el inventario. Atómica (bloquea el monedero).
create function public.shop_buy(p_kind text)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cost integer := public.shop_price(p_kind);
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if v_cost is null then
    raise exception 'Sobre no válido' using errcode = '22023';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < v_cost then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  insert into public.shop_packs (user_id, kind, price) values (v_uid, p_kind, v_cost);
  update public.wallets set dust = dust - v_cost, updated_at = now() where user_id = v_uid returning * into w;
  return w;
end;
$$;

-- Gasta un sobre del inventario (al empezar a abrirlo). Devuelve cuántos quedan de ese tipo.
create function public.shop_use(p_kind text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id bigint;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select id into v_id from public.shop_packs
   where user_id = v_uid and kind = p_kind and used_at is null
   order by bought_at
   limit 1
   for update skip locked;
  if v_id is null then
    raise exception 'No te quedan' using errcode = 'P0001', hint = 'none_left';
  end if;
  update public.shop_packs set used_at = now() where id = v_id;
  return (select count(*) from public.shop_packs where user_id = v_uid and kind = p_kind and used_at is null);
end;
$$;

-- ───────────── Cartas doradas ─────────────
-- Fusionar 10 copias de una carta (ultra o mejor) → su versión dorada. Se gastan 9 (normales primero) y la que queda
-- pasa a dorada: la carta sigue en la colección. Una dorada por carta.
create table public.golden_cards (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  card_id      text not null,
  game_id      text not null,
  expansion_id text not null,
  created_at   timestamptz not null default now(),
  primary key (user_id, card_id)
);

alter table public.golden_cards enable row level security;

-- Como la colección: los amigos pueden verlas.
create policy "golden_cards: lectura para autenticados"
  on public.golden_cards for select to authenticated using (true);

grant select on public.golden_cards to authenticated;

create function public.fuse_golden(p_card_id text, p_game_id text, p_expansion_id text)
returns public.collections
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c public.collections;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into c from public.collections where user_id = v_uid and card_id = p_card_id for update;
  if c.user_id is null or c.count < 10 then
    raise exception 'Hacen falta 10 copias' using errcode = 'P0001', hint = 'not_enough';
  end if;
  if exists (select 1 from public.golden_cards where user_id = v_uid and card_id = p_card_id) then
    raise exception 'Ya es dorada' using errcode = 'P0001', hint = 'already';
  end if;
  insert into public.golden_cards (user_id, card_id, game_id, expansion_id)
  values (v_uid, p_card_id, c.game_id, c.expansion_id);
  -- Se gastan primero las normales: las inversas solo se pierden si no quedan normales.
  update public.collections
     set count = c.count - 9, reverse_count = least(c.reverse_count, c.count - 9)
   where user_id = v_uid and card_id = p_card_id
  returning * into c;
  return c;
end;
$$;

revoke execute on function public.shop_buy(text) from public, anon;
revoke execute on function public.shop_use(text) from public, anon;
revoke execute on function public.fuse_golden(text, text, text) from public, anon;
grant execute on function public.shop_price(text) to authenticated;
grant execute on function public.shop_buy(text) to authenticated;
grant execute on function public.shop_use(text) to authenticated;
grant execute on function public.fuse_golden(text, text, text) to authenticated;
